# lingo-admin-pc

**The PC admin frontend for lingo-admin.** Built with Vue 3, Vite, and Naive UI. One role authorization tree unifies data permissions, tool grants, and agent permissions: menus, buttons, row-level data scopes, tool whitelists, and role-based agents are configured once and enforced by the same backend authorization chain.

[![License](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![Status](https://img.shields.io/badge/status-pre--release-orange)](ROADMAP.md)
[![Vue](https://img.shields.io/badge/Vue-3-42b883?logo=vue.js&logoColor=white)](https://vuejs.org/)

Public repositories: [backend](https://github.com/LingoMash/lingo-admin-backend) · this repository (PC) · [mobile](https://github.com/LingoMash/lingo-admin-app).

[English](README.md) | [中文](README.zh.md)

> If this project helps you, please consider giving it a star — it helps more teams find it.

## What this repository is

- The PC admin for lingo-admin, not a generic admin template. Menus, routes, buttons, and row-level data scopes are driven by backend grants.
- Works with `lingo-admin-backend`, which provides RBAC, the tool gateway, knowledge base, and LLM runtime; this repository only owns the UI and request layer.
- Includes lingo-admin-specific pages: role authorization tree, knowledge-base management, Agents chat panel, forced first-login password change, and SM2 payload encryption.

## Screenshots

| Sign in | Role authorization tree |
| --- | --- |
| ![Sign in](assets/screenshots/login.png) | ![Role authorization](assets/screenshots/role-authorization.png) |

![Tool registry](assets/screenshots/tools.png)

## Quick start

Requires Node 20+ and pnpm 10+:

```bash
pnpm install
pnpm dev
```

Open <http://localhost:9980>. The default backend is `http://127.0.0.1:8080/api/v1`; change it in [`service.config.ts`](service.config.ts).

For backend setup, see [lingo-admin-backend](https://github.com/LingoMash/lingo-admin-backend): initialize PostgreSQL, import `sql/lingomesh_init.sql`, run `lingo-admin-migrate`, then start the backend. The initial `admin` password comes from the backend `INITIAL_ADMIN_PASSWORD`; if unset, the backend prints a random one once at first startup. The first login is forced to change the password.

## Pairing with the backend

- **Payload encryption**: when the backend sets `[crypto].enabled=true`, `.env` in this repository needs `VITE_CRYPTO_ENABLED=Y` and `VITE_CRYPTO_PUBLIC_KEY`. The public key must match the backend `SM2_PRIVATE_KEY`; generate the pair with `cargo run --bin sm2-keygen` in the backend.
- **Development**: `vite --mode dev` calls `http://127.0.0.1:8080/api/v1` directly. To use a proxy, set `VITE_HTTP_PROXY=Y` in `.env.dev`.
- **Production**: the build calls the relative path `/api/v1`, which must be proxied to the backend by Nginx or another reverse proxy. When the frontend and backend are on different origins, the backend `[cors].allowed_origins` must include the admin origin.
- **WebSocket**: it shares the REST origin; the reverse proxy must forward `Upgrade` and `Connection` and use a generous read timeout.

## Build and deploy

```bash
pnpm build          # output in dist/
pnpm lint           # eslint + vue-tsc
pnpm test           # vitest
```

The repository includes `nginx.conf` and `docker-compose.product.yml`. Adjust the domain, TLS, and backend address, then run:

```bash
docker compose -f docker-compose.product.yml up --build -d
```

## Status

- Implemented: backend-driven menus and routes, role authorization tree, button-level permissions, knowledge-base management page, Agents chat panel, Chinese/English UI, theme switching, SM2 payload encryption.
- Not yet: mobile business pages (see [lingo-admin-app](https://github.com/LingoMash/lingo-admin-app)), SSO login page.
- This repository does not contain the backend or database; it only provides the admin UI and request layer.

## Upstream and license

This project is derived from [nova-admin](https://github.com/chansee97/nova-admin) (MIT License, Copyright 2022 Rock chen). The original license and notices are retained; see [LICENSE](LICENSE) and [NOTICE](NOTICE). Modifications and additions in this repository are also provided under the MIT License.
