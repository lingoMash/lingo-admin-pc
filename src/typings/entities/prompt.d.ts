/// <reference path="../global.d.ts"/>

/** 提示词实体：系统提示词 + 用户提示词 + 自定义静态变量 */
namespace Entity {
  /** 提示词列表项：正文只给摘要 */
  interface PromptSummary {
    /** 提示词 id（雪花 id，字符串传输） */
    id: string
    /** 稳定标识，创建后不可修改 */
    code: string
    /** 展示名称 */
    name: string
    /** 描述 */
    description: string | null
    /** 系统提示词摘要 */
    systemSummary: string
    /** 用户提示词摘要 */
    userSummary: string
    /** 自定义变量数量 */
    customVariableCount: number
    /** 绑定岗位；为空表示全局提示词 */
    postId: string | null
    /** 是否配置了输出 JSON Schema */
    hasOutputSchema: boolean
    /** 工具暴露策略 */
    toolMode: 'auto' | 'none'
    /** 灰度目标版本号；为空表示没有灰度 */
    releaseVersionNo: number | null
    /** 灰度比例（1–99） */
    releasePercent: number
    /** 1 启用 / 0 停用 */
    status: 0 | 1
    /** 是否默认提示词 */
    isDefault: boolean
    /** 当前版本号 */
    versionNo: number
    /** 最近修改人 */
    updatedBy: string | null
    /** 创建时间（毫秒时间戳） */
    createdAt: number
    /** 更新时间（毫秒时间戳） */
    updatedAt: number
  }

  /** 提示词详情 */
  interface Prompt {
    /** 提示词 id（雪花 id，字符串传输） */
    id: string
    /** 稳定标识 */
    code: string
    /** 展示名称 */
    name: string
    /** 描述 */
    description: string | null
    /** 系统提示词正文 */
    systemContent: string
    /** 用户提示词正文 */
    userContent: string
    /** 自定义静态变量 */
    customVariables: Record<string, string>
    /** 最终回复的 JSON Schema；为空表示不校验 */
    outputSchema: Record<string, any> | null
    /** 工具暴露策略 */
    toolMode: 'auto' | 'none'
    /** 灰度目标版本号；为空表示没有灰度 */
    releaseVersionNo: number | null
    /** 灰度对照版本号 */
    releaseBaselineVersionNo: number | null
    /** 灰度比例（1–99） */
    releasePercent: number
    /** 1 启用 / 0 停用 */
    status: 0 | 1
    /** 是否默认提示词 */
    isDefault: boolean
    /** 当前版本号 */
    versionNo: number
    /** 创建人 */
    createdBy: string | null
    /** 最近修改人 */
    updatedBy: string | null
    /** 创建时间（毫秒时间戳） */
    createdAt: number
    /** 更新时间（毫秒时间戳） */
    updatedAt: number
  }

  /** 历史版本快照 */
  interface PromptSnapshot {
    code: string
    name: string
    description: string | null
    systemContent: string
    userContent: string
    customVariables: Record<string, string>
    /** 最终回复的 JSON Schema；旧快照可能缺失 */
    outputSchema?: Record<string, any> | null
    /** 工具暴露策略；旧快照按 auto 处理 */
    toolMode?: 'auto' | 'none'
    status: 0 | 1
    isDefault: boolean
    versionNo: number
  }

  /** 历史版本 */
  interface PromptVersion {
    /** 版本历史 id，同时是 run 的版本锚点 */
    id: string
    /** 所属提示词 */
    promptId: string
    /** 版本号 */
    versionNo: number
    /** create / update / rollback / delete */
    action: string
    /** 当时完整快照 */
    snapshot: PromptSnapshot
    /** 操作人 */
    operatorUserId: string | null
    /** 回滚备注 */
    remark: string | null
    /** 创建时间（毫秒时间戳） */
    createdAt: number
  }

  /** 评测报告 */
  interface PromptEvalReport {
    id: string
    promptId: string
    promptVersionId: string
    versionNo: number
    /** passed / failed */
    status: string
    total: number
    passed: number
    passRate: number
    baselinePassRate: number | null
    inputTokens: number
    outputTokens: number
    costMicros: number
    provider: string | null
    model: string | null
    /** 逐任务明细 */
    report: Record<string, any>
    createdBy: string | null
    createdAt: number
  }

  /** 预览变量条目 */
  interface PromptPreviewVariable {
    name: string
    label: string
    value: string
    custom: boolean
    systemAllowed: boolean
  }

  /** 渲染预览结果 */
  interface PromptPreview {
    system: string
    user: string | null
    systemTokens: number
    userTokens: number
    /** 最终回复的 JSON Schema；为空表示不校验 */
    outputSchema: Record<string, any> | null
    /** 工具暴露策略 */
    toolMode: 'auto' | 'none'
    variables: PromptPreviewVariable[]
  }

  /** 内置变量元数据 */
  interface PromptVariable {
    name: string
    label: string
    example: string
    /** user / time */
    source: string
    systemAllowed: boolean
    description: string
  }

  /** 设为默认的结果 */
  interface PromptDefaultResult {
    prompt: Prompt
    warnings: string[]
  }
}
