#!/usr/bin/env node
// 依赖许可检查：拦截 GPL / AGPL / SSPL / BUSL 等不适合公开面的许可。
// 依赖 pnpm licenses list --json 的输出，CI 在 pnpm install 之后执行。

import { execSync } from 'node:child_process'
import process from 'node:process'

const banned = /(?:^|\s)(?:A?GPL|LGPL|SSPL|BUSL|Commons-Clause)(?:[-+\s]|$)/i

let raw
try {
  raw = execSync('pnpm licenses list --json', { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
}
catch (error) {
  console.error('Failed to list licenses via pnpm. Run this after pnpm install.')
  console.error(error.message)
  process.exit(1)
}

const data = JSON.parse(raw)
const violations = []
for (const [license, packages] of Object.entries(data)) {
  if (!banned.test(license)) {
    continue
  }
  for (const pkg of packages) {
    violations.push(`${pkg.name}@${(pkg.versions ?? []).join(',')} -> ${license}`)
  }
}

if (violations.length > 0) {
  console.error('Disallowed licenses found:')
  console.error(violations.join('\n'))
  process.exit(1)
}

console.warn(`License check passed: ${Object.keys(data).length} license types.`)
