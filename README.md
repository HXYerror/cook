# 自家厨房 · COOK

家庭菜品、菜谱、点单和厨房日历。前端和 API 位于同一个容器，在同一地址访问。AI 不启用。历史设计文档不是发布配置。

## Unraid

镜像：`ghcr.io/hxyerror/cook:main`（建议验收和回滚时锁定已通过 Actions 的 `sha-<完整提交哈希>` 标签）。默认容器端口 `3000/tcp`。用 Unraid 的 Docker 界面或 `compose.unraid.yml` 拉取已发布镜像，映射一个未占用的局域网端口。若 GHCR 包为私有，先用具有读取权限的 GitHub 凭据登录 GHCR；凭据留在 Unraid。容器不需要源码，不启动数据库和 MinIO，也不创建桶或自动迁移数据库。

| 变量 | 运行时填写 |
| --- | --- |
| `DATABASE_URL` | 外部 PostgreSQL 的地址、端口、用户、密码、库名和 schema。连接串格式：`postgresql://USER:PASSWORD@HOST:5432/DB?schema=public`。用户名和密码中有保留字符时要按 URL 编码。 |
| `JWT_SECRET` | 至少 32 字符的高熵随机值。更新镜像时保留同一个值。 |
| `JWT_EXPIRES_IN` | 可选，默认 `7d`；接受正整数秒或带 `s`、`m`、`h`、`d` 的时长。 |
| `MINIO_ENDPOINT` | Unraid 容器能访问的 S3 API 地址（含协议与端口），不是控制台地址。 |
| `MINIO_BUCKET` | 已建好的私有桶。 |
| `MINIO_ACCESS_KEY` / `MINIO_SECRET_KEY` | 限制在该桶内读写对象的应用凭据，不使用管理员账号。 |
| `MINIO_REGION` | 默认 `us-east-1`，填写目标桶的 Region。 |
| `NODE_EXTRA_CA_CERTS` | 可选，自签 CA 时挂载 CA 文件并填容器内绝对路径；不要关闭 TLS 校验。 |
| `LEGACY_UPLOAD_DIR` | 可选，旧 `storage` 目录的容器挂载地址，只读，内有 `images/<用户>/<文件>`。 |
| `LOG_LEVEL` | 默认 `log`，日志输出到容器标准输出。 |

默认不把数据库、MinIO 管理端口映射给浏览器。应用使用 MinIO 私有桶；应用提供不可猜测的图片 URL，知道 URL 的人可读图，公开菜谱依赖此机制。旧图也以旧 URL 兼容；不将整个历史图片目录打包。对局域网以外开放时在 Unraid 反代层提供 HTTPS，并评估是否开放注册。`/api/v1/live` 只做存活和数据库连通检查，不能代替 MinIO 读写与表结构验收。

## 数据库准备

- **新库：** 先在外部 PostgreSQL 创建空库，再用具有 DDL 权限的维护身份在 `backend` 执行 `npm ci`、`npx prisma migrate deploy`；镜像用独立运行身份连接。
- **已存在的库：** 先备份，检查当前 schema、`_prisma_migrations` 和订单／通知表，以克隆库验证，再人工决定基线和迁移步骤。不要在现有库盲跑初始化、`db push` 或 reset。新增迁移会在旧通知仍有 payload 时转存关联 ID，然后移除该旧列。

## 验证

GitHub Actions 用临时 PostgreSQL 和 MinIO 验证迁移、容器启动、业务 API 及浏览器布局，通过后发布一个 Linux Docker 镜像。`scripts/smoke.mjs` 和 `scripts/browser-smoke.mjs` 都会写测试数据，只对隔离测试实例运行。真实密钥不进入 Git、构建上下文或镜像。
