import type { App } from 'vue'
import { createI18n } from 'vue-i18n'
import enUS from '../../locales/en_US.json'
import zhCN from '../../locales/zh_CN.json'

/**
 * 语言标识统一为 BCP 47（zh-CN / en-US）；
 * 兼容历史持久化值 zhCN / enUS，避免升级后界面语言丢失。
 */
export function normalizeLang(value?: string | null): App.lang {
  return value === 'en-US' || value === 'enUS' ? 'en-US' : 'zh-CN'
}

export function getInitialLang(): App.lang {
  const browserLanguages = navigator.languages?.length ? navigator.languages : [navigator.language]
  for (const language of browserLanguages) {
    const normalized = language.toLowerCase()
    if (normalized.startsWith('zh'))
      return 'zh-CN'
    if (normalized.startsWith('en'))
      return 'en-US'
  }
  return 'en-US'
}

export const i18n = createI18n({
  legacy: false,
  locale: getInitialLang(), // 默认显示语言
  fallbackLocale: 'zh-CN',
  messages: {
    'zh-CN': zhCN,
    'en-US': enUS,
  },
  // 缺失国际化键警告
  // missingWarn: false,

  // 缺失回退内容警告
  fallbackWarn: false,
})

export function install(app: App) {
  app.use(i18n)
}
