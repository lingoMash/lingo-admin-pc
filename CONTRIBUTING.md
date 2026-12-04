# 贡献指南

感谢参与 lingo-admin-pc。提交前请阅读[行为准则](CODE_OF_CONDUCT.md)；安全问题按[安全政策](SECURITY.md)私密报告。

## 开发环境

依赖：Node 20+、pnpm 10+，以及已启动的 [lingo-admin-backend](https://gitee.com/lingo_mash/lingo-admin-backend)。

```bash
pnpm install
pnpm dev     # http://localhost:9980
```

默认后端地址为 `http://127.0.0.1:8080/api/v1`，在 [`service.config.ts`](service.config.ts) 修改。需要报文加密时，在 `.env` 设置：

```dotenv
VITE_CRYPTO_ENABLED=Y
VITE_CRYPTO_PUBLIC_KEY=<与后端 SM2_PRIVATE_KEY 配对的公钥>
```

公钥由后端 `cargo run --bin sm2-keygen` 生成；私钥只能留在后端 `.env`，禁止提交。

## 分支与提交

- 从 `dev` 切出功能分支，PR 目标为 `dev`。
- 提交信息使用 Conventional Commits，例如 `fix(knowledge): 修正空间切换后的列表状态`。
- 所有提交必须签署 DCO：`git commit -s`。

## 提交前门禁

```bash
pnpm lint
pnpm test
pnpm build
node script/check-licenses.mjs
```

UI 改动请附截图或录屏；涉及权限显隐的改动，请同时说明后端如何独立校验，不能只依赖前端。

## PR 要求

- 一个 PR 只做一件事；描述写清背景、改动范围、验证方式与影响面。
- 不提交密钥、真实客户数据、内部地址或未公开的接口。
- 新增依赖说明用途与许可证；禁止引入 GPL / AGPL 依赖。
- 菜单 `name` 必须与后端语言包和初始化 SQL 完全一致，否则菜单无法国际化。

## 上游与许可

本仓派生自 [nova-admin](https://github.com/chansee97/nova-admin)（MIT，Copyright 2022 Rock chen）。提交即表示你同意以 [MIT](LICENSE) 分发该贡献；请保留 `LICENSE` 与 `NOTICE` 中的上游声明。
