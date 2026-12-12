import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { setTimeout as sleep } from 'node:timers/promises';
import { PrismaClient } from '@prisma/client';

const schema = 'prisma/schema.prisma';
const migrations = 'prisma/migrations';
const baselines = 'prisma/baselines';
const log = message => console.log('[cook:migrations] ' + message);
const sha256 = value => createHash('sha256').update(value).digest('hex');
class MigrationError extends Error {}

function cli(args) {
  return new Promise((resolve, reject) => {
    const env = { ...process.env, NO_COLOR: '1' };
    delete env.PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK;
    const child = spawn(process.execPath, ['node_modules/prisma/build/index.js', 'migrate', ...args], {
      env, stdio: ['ignore', 'pipe', 'pipe'], signal: AbortSignal.timeout(600_000),
    });
    let output = '';
    child.stdout.on('data', chunk => { output += chunk; });
    child.stderr.on('data', chunk => { output += chunk; });
    child.on('error', () => reject(new MigrationError('Prisma command could not complete')));
    child.on('close', code => resolve({ code, diagnostic: output.match(/\bP[0-9]{4}\b/)?.[0] }));
  });
}

function requireSuccess(result, description) {
  if (result.code !== 0) throw new MigrationError(description + (result.diagnostic ? ': ' + result.diagnostic : ''));
}

async function matches(datamodel) {
  const result = await cli(['diff', '--from-schema-datasource', schema, '--to-schema-datamodel', datamodel, '--exit-code']);
  if (result.code === 2) return false;
  requireSuccess(result, 'Could not inspect database schema');
  return true;
}

async function migrate(tx, targetSchema) {
  const names = (await readdir(migrations, { withFileTypes: true })).filter(item => item.isDirectory()).map(item => item.name).sort();
  if (!names.length) throw new MigrationError('The image does not contain any migrations');
  const snapshots = new Set((await readdir(baselines)).filter(file => file.endsWith('.prisma')).map(file => file.slice(0, -7)));
  const [{ history }] = await tx.$queryRawUnsafe('SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = $1 AND table_name = \'_prisma_migrations\') AS history', targetSchema);
  const rows = history ? await tx.$queryRawUnsafe(
    'SELECT migration_name, checksum, finished_at FROM "' + targetSchema.replaceAll('"', '""') + '"."_prisma_migrations" WHERE rolled_back_at IS NULL',
  ) : [];
  if (rows.some(row => !row.finished_at)) throw new MigrationError('An earlier migration failed; no further changes applied');
  const applied = new Set(rows.map(row => row.migration_name));
  if (applied.size !== rows.length || rows.length > names.length || names.slice(0, rows.length).some(name => !applied.has(name))) {
    throw new MigrationError('Migration history does not match this image; check the image version');
  }
  for (const row of rows) {
    const sql = (await readFile(migrations + '/' + row.migration_name + '/migration.sql', 'utf8')).replaceAll('\r\n', '\n');
    if (![sha256(sql), sha256(sql.replaceAll('\n', '\r\n'))].includes(row.checksum)) {
      throw new MigrationError('Unexpected checksum for migration ' + row.migration_name);
    }
  }

  const [{ occupied }] = await tx.$queryRawUnsafe(
    "SELECT EXISTS (SELECT 1 FROM pg_catalog.pg_class AS object JOIN pg_catalog.pg_namespace AS namespace ON namespace.oid = object.relnamespace WHERE namespace.nspname = $1 AND object.relkind IN ('r', 'p', 'f', 'v', 'm', 'S') AND object.relname <> '_prisma_migrations') OR EXISTS (SELECT 1 FROM pg_catalog.pg_type AS object JOIN pg_catalog.pg_namespace AS namespace ON namespace.oid = object.typnamespace WHERE namespace.nspname = $1 AND object.typtype IN ('e', 'd')) AS occupied",
    targetSchema,
  );
  if (!occupied && rows.length) throw new MigrationError('Migration history exists but the Cook schema is missing');
  if (occupied && rows.length < names.length) {
    let baseline = -1;
    const lastApplied = rows.length - 1;
    for (let index = Math.max(lastApplied, 0); index < names.length; index++) {
      const name = names[index];
      if ((snapshots.has(name) && await matches(baselines + '/' + name + '.prisma')) ||
          (snapshots.has(name + '.legacy') && await matches(baselines + '/' + name + '.legacy.prisma'))) {
        baseline = index;
        break;
      }
    }
    if (baseline < 0 && (lastApplied < 0 || snapshots.has(names[lastApplied]))) {
      throw new MigrationError('Unrecognized Cook database schema; no changes applied');
    }
    if (baseline > lastApplied) {
      log('Recognized database schema: ' + names[baseline]);
      for (const name of names.slice(rows.length, baseline + 1)) {
        requireSuccess(await cli(['resolve', '--schema', schema, '--applied', name]), 'Could not record legacy migration ' + name);
      }
    }
  }

  requireSuccess(await cli(['deploy', '--schema', schema]), 'Prisma migrate deploy failed');
  if (!await matches(schema)) throw new MigrationError('Database schema does not match this image');
  log('Database schema is ready');
}

async function startup() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new MigrationError('DATABASE_URL is required');
  let url;
  try { url = new URL(databaseUrl); } catch { throw new MigrationError('DATABASE_URL must be a PostgreSQL connection string'); }
  if (!['postgres:', 'postgresql:'].includes(url.protocol)) throw new MigrationError('DATABASE_URL must be a PostgreSQL connection string');
  const targetSchema = url.searchParams.get('schema') || 'public';
  const prisma = new PrismaClient({ datasourceUrl: databaseUrl });
  try {
    for (let attempt = 1; ; attempt++) {
      try { await prisma.$connect(); break; } catch (error) {
        if (attempt === 12 || !['P1001', 'P1002', 'P1017'].includes(error.errorCode)) {
          const code = /^P\d{4}$/.test(error.errorCode ?? '') ? ' (' + error.errorCode + ')' : '';
          throw new MigrationError('Unable to connect to PostgreSQL' + code);
        }
        log('PostgreSQL unavailable; retrying ' + attempt + '/12');
        await sleep(2500);
      }
    }
    await prisma.$transaction(async tx => {
      await tx.$queryRawUnsafe("SELECT pg_advisory_xact_lock(hashtext('cook-startup-v1'), hashtext($1))::text", targetSchema);
      await migrate(tx, targetSchema);
    }, { timeout: 900_000 });
  } finally {
    await prisma.$disconnect();
  }
}

startup().catch(error => {
  console.error('[cook:migrations] ' + (error instanceof MigrationError ? error.message : 'PostgreSQL migration check failed') + '; Cook was not started');
  process.exitCode = 1;
});
