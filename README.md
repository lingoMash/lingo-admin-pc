# lingo-admin-pc

**lingo-admin 的 PC 管理端。** 基于 Vue 3 / Vite / Naive UI，菜单与路由由后端动态下发，界面按角色授权渲染；与后端共用同一套 RBAC、工具授权与知识空间边界。

[![License](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![Status](https://img.shields.io/badge/status-pre--release-orange)](ROADMAP.md)
[![Vue](https://img.shields.io/badge/Vue-3-42b883?logo=vue.js&logoColor=white)](https://vuejs.org/)

公开代码仓：[后端](https://gitee.com/lingo_mash/lingo-admin-backend) · 本仓（PC） · [移动端](https://gitee.com/lingo_mash/lingo-admin-app)。产品主仓为私有仓，不对外发布。

## 快速开始

需要 Node 20+ 与 pnpm 10+：

```bash
pnpm install
pnpm dev
```

打开 <http://localhost:9980>。默认后端地址为 `http://127.0.0.1:8080/api/v1`，在 [`service.config.ts`](service.config.ts) 中修改。

后端启动步骤见 [lingo-admin-backend](https://gitee.com/lingo_mash/lingo-admin-backend)：初始化 PostgreSQL、导入 `sql/lingomesh_init.sql`、执行 `lingo-admin-migrate`，再启动后端。首次登录 `admin / admin123` 会强制改密。

## 与后端配对

- **报文加密**：后端 `[crypto].enabled=true` 时，`pc/.env` 需要 `VITE_CRYPTO_ENABLED=Y` 与 `VITE_CRYPTO_PUBLIC_KEY`，公钥必须与后端 `SM2_PRIVATE_KEY` 配对。密钥对由后端 `cargo run --bin sm2-keygen` 生成。
- **开发**：`vite --mode dev` 直接请求 `http://127.0.0.1:8080/api/v1`；如需代理，可在 `.env.dev` 设置 `VITE_HTTP_PROXY=Y`。
- **生产**：构建产物请求相对路径 `/api/v1`，需要由 Nginx 或其他反向代理转发到后端；分域部署时后端 `[cors].allowed_origins` 必须包含管理端地址。
- **WebSocket**：与 REST 同源，反向代理需透传 `Upgrade` / `Connection`，并放宽读超时。

## 构建与部署

```bash
pnpm build          # 产物在 dist/
pnpm lint           # eslint + vue-tsc
pnpm test           # vitest
```

仓库自带 `nginx.conf` 与 `docker-compose.product.yml`，可按实际域名、TLS 与后端地址调整后使用：

```bash
docker compose -f docker-compose.product.yml up --build -d
```

## 当前状态

- 已实现：后端动态菜单与路由、角色授权树、按钮级权限、知识库管理页、Agents 对话浮窗、中英双语、主题切换、SM2 报文加密。
- 未实现：移动端业务页面（见 [lingo-admin-app](https://gitee.com/lingo_mash/lingo-admin-app)）、SSO 登录页。
- 本仓不包含后端与数据库；只负责管理端界面与请求封装。

## 参与贡献

- [CONTRIBUTING.md](CONTRIBUTING.md)：开发环境、提交规范与门禁。
- [SECURITY.md](SECURITY.md)：私密报告安全漏洞。
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)：社区行为准则。
- [ROADMAP.md](ROADMAP.md) · [CHANGELOG.md](CHANGELOG.md)

## 上游与许可

本项目派生自 [nova-admin](https://github.com/chansee97/nova-admin)（MIT License，Copyright 2022 Rock chen），保留原始许可与声明，详见 [LICENSE](LICENSE) 与 [NOTICE](NOTICE)。本仓的修改与新增同样以 MIT License 提供。

## English

**The PC admin frontend for lingo-admin.** Built with Vue 3, Vite, and Naive UI. Menus and routes are delivered by the backend, and the UI renders according to role grants.

Requires Node 20+ and pnpm 10+. Start the backend first, then:

```bash
pnpm install
pnpm dev   # http://localhost:9980
```

The default backend is `http://127.0.0.1:8080/api/v1`; change it in [`service.config.ts`](service.config.ts). For production, build with `pnpm build` and proxy `/api/v1` to the backend. This repository is derived from nova-admin under the MIT License; see [NOTICE](NOTICE).
