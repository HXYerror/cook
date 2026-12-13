import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';

const root = fileURLToPath(new URL('../', import.meta.url));
const docker = process.env.COOK_DOCKER || 'docker';
const registry = 'ghcr.io/hxyerror/cook';
const platform = 'linux/amd64';
const publish = process.argv[2] === '--publish';
if (process.argv.length > (publish ? 3 : 2)) throw new Error('Usage: node scripts/release-local.mjs [--publish]');

function run(file, args, { capture = false, input, env = {}, allowFailure = false } = {}) {
  const result = spawnSync(file, args, { cwd: root, encoding: 'utf8', env: { ...process.env, ...env },
    stdio: [input === undefined ? 'ignore' : 'pipe', capture ? 'pipe' : 'inherit', 'inherit'], input });
  if (!allowFailure && (result.error || result.status !== 0)) {
    throw new Error(`${file} ${args[0]} failed: ${result.error?.message || result.status}`);
  }
  return result.stdout?.trim();
}

function resolveImage(tag) {
  return run(docker, ['image', 'inspect', '--format', '{{.Id}}', tag], { capture: true });
}

function localOrigin(container) {
  const address = run(docker, ['port', container, '3000/tcp'], { capture: true });
  if (!/^127\.0\.0\.1:[0-9]+$/.test(address)) throw new Error('Unexpected published test address');
  return `http://${address}`;
}

async function waitForCook(origin) {
  for (let attempt = 0; attempt < 60; attempt++) {
    try {
      const response = await fetch(`${origin}/api/v1/live`, { signal: AbortSignal.timeout(1500) });
      if (response.ok) return;
    } catch {}
    await delay(1000);
  }
  throw new Error('Cook did not become ready');
}

run(docker, ['info', '--format', '{{.ServerVersion}}']);
const sha = run('git', ['rev-parse', 'HEAD'], { capture: true });
if (publish && run('git', ['status', '--porcelain'], { capture: true })) {
  throw new Error('Publish requires a clean working tree so the image tag identifies its source');
}

const project = `cook-local-${randomBytes(6).toString('hex')}`;
const app = `${project}-app`;
const db = `${project}-db`;
const s3 = `${project}-s3`;
const candidate = `${project}:test`;
const minioRelease = 'RELEASE.2025-09-07T16-13-09Z';
const minio = `cook-local-minio:${minioRelease}`;
const storage = { MINIO_ROOT_USER: `cook-${randomBytes(8).toString('hex')}`, MINIO_ROOT_PASSWORD: randomBytes(24).toString('hex') };
const appEnv = {
  DATABASE_URL: `postgresql://postgres@${db}:5432/cook_test`,
  JWT_SECRET: randomBytes(32).toString('hex'),
  MINIO_ENDPOINT: `http://${s3}:9000`, MINIO_BUCKET: 'cook-test',
  MINIO_ACCESS_KEY: storage.MINIO_ROOT_USER, MINIO_SECRET_KEY: storage.MINIO_ROOT_PASSWORD,
};
const envArgs = env => Object.keys(env).flatMap(name => ['--env', name]);
const containers = [];
function start(name, args, env = {}) {
  containers.push(name);
  run(docker, ['run', '--detach', '--platform', platform, '--network', project, '--name', name, ...envArgs(env), ...args], { env });
}

run(docker, ['buildx', 'build', '--load', '--platform', platform, '--tag', candidate, '.']);
const image = resolveImage(candidate);
run(docker, ['buildx', 'build', '--load', '--platform', platform, '--tag', minio, '-'], { input: `FROM golang:1.24-bookworm AS build
RUN GOBIN=/out go install github.com/minio/minio@${minioRelease}
FROM node:24-bookworm-slim
COPY --from=build /out/minio /usr/local/bin/minio
ENTRYPOINT ["minio", "server", "/data"]
` });
run(docker, ['network', 'create', project]);
try {
  start(db, ['--tmpfs', '/var/lib/postgresql/data', 'postgres:16-alpine'], { POSTGRES_HOST_AUTH_METHOD: 'trust', POSTGRES_DB: 'cook_test' });
  start(s3, ['--tmpfs', '/data', minio], storage);
  start(app, ['--publish', '127.0.0.1::3000', '--read-only', '--tmpfs', '/tmp', candidate], appEnv);
  await waitForCook(localOrigin(app));
  run(docker, ['exec', app, 'node', '-e', `
    const { S3Client, CreateBucketCommand } = require('@aws-sdk/client-s3');
    (async () => {
      const { MINIO_ENDPOINT, MINIO_BUCKET, MINIO_ACCESS_KEY, MINIO_SECRET_KEY } = process.env;
      for (let attempt = 0; attempt < 30; attempt++) {
        try { if ((await fetch(MINIO_ENDPOINT + '/minio/health/ready', { signal: AbortSignal.timeout(1000) })).ok) break; } catch {}
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
      const s3 = new S3Client({ endpoint: MINIO_ENDPOINT, region: 'us-east-1', forcePathStyle: true,
        credentials: { accessKeyId: MINIO_ACCESS_KEY, secretAccessKey: MINIO_SECRET_KEY } });
      await s3.send(new CreateBucketCommand({ Bucket: MINIO_BUCKET }));
    })().catch(error => { console.error(error.name); process.exitCode = 1; });
  `]);
  run(docker, ['restart', app]);
  const origin = localOrigin(app);
  await waitForCook(origin);
  const smokeEnv = { SMOKE_ORIGIN: origin, PLAYWRIGHT_ROOT: new URL('../command/local-test-tools/', import.meta.url).href };
  run(process.execPath, ['scripts/smoke.mjs'], { env: smokeEnv });
  run(process.execPath, ['scripts/browser-smoke.mjs'], { env: smokeEnv });
  if (publish) {
    if (run('git', ['rev-parse', 'HEAD'], { capture: true }) !== sha || run('git', ['status', '--porcelain'], { capture: true })) {
      throw new Error('Source changed during testing; not publishing');
    }
    for (const tag of [`sha-${sha}`, 'main']) {
      run(docker, ['tag', image, `${registry}:${tag}`]);
      run(docker, ['push', `${registry}:${tag}`]);
    }
  }
} finally {
  for (const container of containers.reverse()) run(docker, ['rm', '-fv', container], { allowFailure: true });
  run(docker, ['network', 'rm', project], { allowFailure: true });
}
