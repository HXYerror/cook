# 自家厨房 · COOK

家庭菜品、菜谱、点单和厨房日历。前端和 API 位于同一个容器，在同一地址访问。AI 不启用。历史设计文档不是发布配置。

- **食材库：** 在导航中的「食材库」添加、搜索、改名或删除常用食材。编辑菜品时，食材名称框可直接手填，也可下拉选择；输入时会筛选库中的选项。用量单独填写。每个账号有自己的食材库，已保存菜品记录的是食材名称，不受库中改名或删除影响。
- **做法版本：** 编辑同一道菜可新增、切换、删除备选做法，也可设为默认。每套做法有独立的食材用量与步骤，菜品详情和公开菜谱都能切换做法。制作记录依然归菜品。旧 API 的 `ingredients` 和 `steps` 仍表示默认做法。

## Unraid

镜像：`ghcr.io/hxyerror/cook:main`（建议验收和回滚时锁定发布的 `sha-<完整提交哈希>` 标签）。容器不需要源码，不启动数据库和 MinIO，也不创建 MinIO 桶；容器启动时自动迁移数据库。

1. **首次安装（Docker 界面）：** 把 [Unraid XML 模板](unraid/my-cook.xml) 复制到 Unraid 的 `/boot/config/plugins/dockerMan/templates-user/`。如果已经安装了 Cook，不要用空白模板覆盖已有的配置文件。
2. 打开 **Docker → Add Container → Template → User templates**，选 `cook`，填写 PostgreSQL、JWT 和 MinIO 配置，确认主机端口（默认 `8080`），然后点 **Apply**。默认访问地址是 `http://<Unraid IP>:8080/`。
3. 已安装时，直接编辑现有容器或更新镜像，不用重新导入模板。真实密钥只在 Unraid 填写，不要上传填过的 XML。

如果使用 Compose，可改用 `compose.unraid.yml`，在同目录复制 `.env.example` 为 `.env` 并填写实值。

| 变量 | 运行时填写 |
| --- | --- |
| `DATABASE_URL` | 外部 PostgreSQL 的地址、端口、用户、密码、库名和 schema。连接串格式：`postgresql://USER:PASSWORD@HOST:5432/DB?schema=public`。用户名和密码中有保留字符时要按 URL 编码。使用 Cook 专属的库或 schema，由这条连接的账号持有并有权建表、改表；不需要 PostgreSQL 超级管理员。 |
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

## Docker 启动与数据库升级

- **新安装：** 配好已有的 PostgreSQL 库和 MinIO 桶，启动容器即可。镜像自带 Prisma 和迁移文件，先创建表，再对外提供服务。
- **以后更新：** 保留连接串及 JWT／MinIO 配置，使用 Unraid 正常拉取新镜像并更新容器。每次启动自动应用未执行的版本化迁移，已执行的不重跑。不用进容器、不用手动执行 SQL 或 Prisma。
- **旧 Cook 库：** 支持与镜像内历史基线相符的旧版库，包括结构匹配但没有迁移记录的库。数据库暂不可达会有限重试；结构不匹配、迁移历史异常或权限不足则拒绝启动，请查看容器的 `[cook:migrations]` 日志。不会以 `db push`、重建或猜测基线来修复未知结构。
- 建议迁移前保留自动备份。旧通知仍有 payload 时，升级会先转存订单或菜谱关联 ID；新增食材、做法及密钥不改写已有食材和步骤。回滚旧镜像不等于回滚数据库。

## Agent API Key

登录网页，在「账号 → 个人资料 → Agent API Key」建密钥。每把可选只读或读写，有效期 30／90／365 天，可随时撤销；原文只展示一次，数据库只保存校验哈希。密钥放在 Agent 的密钥配置里，不放 Git、URL 或任务提示词。单次请求使用下面的请求头，不同时发送登录 JWT：

```bash
curl -H "X-API-Key: $COOK_AGENT_KEY" "$COOK_BASE_URL/api/v1/dishes"
```

`COOK_BASE_URL` 是 Unraid 对外提供的 Cook 地址。只读可查菜品、制作记录、食材、菜谱、点单和日历；读写还可新增／编辑、调整菜谱或点单内的菜品，以及上传图片。Agent 不可删除资源、管理共享、发公开链接或修改账户与密钥。现有资源权限仍然生效；Swagger `/api/docs` 标注接受 Agent 密钥的接口。

## 本地验证和发布

历史需求与当前实现的差异见 [功能对照与验收清单](功能对照.md)。

测试只在本机运行。在仓库根目录用 Node.js 24、Docker Linux 引擎和 Docker Buildx 执行：

```powershell
npm.cmd install --prefix command/local-test-tools --no-package-lock --no-save playwright-core@1.58.2
node command/local-test-tools/node_modules/playwright-core/cli.js install chromium
node scripts/release-local.mjs
```

脚本构建 Linux amd64 镜像，在独立 Docker 网络内创建临时 PostgreSQL／MinIO，并用随机测试凭据验证自动迁移、重启、API 和浏览器。仅应用映射到回环地址的随机端口；测试不使用 Unraid 配置或现有数据库。Linux 上用 `npm` 代替 `npm.cmd`；Docker 不在 `PATH` 时，可用 `COOK_DOCKER` 指定 Docker 可执行文件。

本地检查通过并确认提交不含真实密钥后，将源码推到 `main`。在 GitHub 的 **Actions → Publish Cook image → Run workflow** 中选择 `main`。工作流只构建前后端合一的 Linux amd64 镜像并自动推到 GHCR 的 `main` 和 `sha-<完整提交哈希>` 标签，不运行测试，也不会因推送代码或开 PR 自动触发。本机无需登录 GHCR。
