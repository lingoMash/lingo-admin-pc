import { WsClient } from './client'

export * from './client'
export * from './messages'
export * from './protocol'

/** 全局唯一实时通道：页面用 `on` / `onAny` 订阅，业务用 `send` / `sendChatMessage` 上行 */
export const wsClient = new WsClient({ basePath: __URL_MAP__.url.path })
