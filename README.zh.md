# lingo-admin-pc

**lingo-admin 的 PC 管理端。** 基于 Vue 3 / Vite / Naive UI，把数据权限、工具授权与 Agent 权限收敛到同一棵角色授权树：菜单、按钮、行级数据范围、工具白名单与岗位 Agent 一次配置，前后端共用同一条授权链。

[![License](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![Status](https://img.shields.io/badge/status-pre--release-orange)](ROADMAP.md)
[![Vue](https://img.shields.io/badge/Vue-3-42b883?logo=vue.js&logoColor=white)](https://vuejs.org/)

公开代码仓：[后端](https://gitee.com/lingo_mash/lingo-admin-backend) · 本仓（PC） · [移动端](https://gitee.com/lingo_mash/lingo-admin-app)。

[English](README.md) | [中文](README.zh.md)

> 如果这个项目对你有帮助，欢迎点一个 Star，让更多团队发现它。

## 这个仓库是什么

- lingo-admin 的 PC 管理端，不是通用后台模板；菜单、路由、按钮与行级数据范围由后端授权决定。
- 与 `lingo-admin-backend` 配套使用：后端提供 RBAC、工具网关、知识库与 LLM 运行时，本仓只负责界面与请求封装。
- 内置 lingo-admin 专属页面：角色授权树、知识库管理、Agents 对话浮窗、首次登录改密与 SM2 报文加密。

## 截屏

| 登录 | 角色授权树 |
| --- | --- |
| ![登录](assets/screenshots/login.png) | ![角色授权](assets/screenshots/role-authorization.png) |

![工具注册表](assets/screenshots/tools.png)

## 快速开始

需要 Node 20+ 与 pnpm 10+：

```bash
pnpm install
pnpm dev
```

打开 <http://localhost:9980>。默认后端地址为 `http://127.0.0.1:8080/api/v1`，在 [`service.config.ts`](service.config.ts) 中修改。

后端启动步骤见 [lingo-admin-backend](https://gitee.com/lingo_mash/lingo-admin-backend)：初始化 PostgreSQL、导入 `sql/lingomesh_init.sql`、执行 `lingo-admin-migrate`，再启动后端。初始管理员 `admin` 的口令来自后端 `INITIAL_ADMIN_PASSWORD`；未设置时后端会在首次启动日志中随机生成并打印一次。首次登录会强制改密。

## 与后端配对

- **报文加密**：后端 `[crypto].enabled=true` 时，本仓根目录的 `.env` 需要 `VITE_CRYPTO_ENABLED=Y` 与 `VITE_CRYPTO_PUBLIC_KEY`，公钥必须与后端 `SM2_PRIVATE_KEY` 配对。密钥对由后端 `cargo run --bin sm2-keygen` 生成。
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

## 上游与许可

本项目派生自 [nova-admin](https://github.com/chansee97/nova-admin)（MIT License，Copyright 2022 Rock chen），保留原始许可与声明，详见 [LICENSE](LICENSE) 与 [NOTICE](NOTICE)。本仓的修改与新增同样以 MIT License 提供。
