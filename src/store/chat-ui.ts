/** 全局对话窗口：知识库通过 agent 工具在开放式对话中查询，不再维护独立窗口或强制范围 */
export interface ChatOpenRequest {
  /** 打开对话时预填的提示词，例如“请查询知识库目录……” */
  prompt?: string
}

interface ChatUiState {
  open: boolean
  prompt: string | null
  /** 每次从外部请求打开时递增，用于展开并聚焦对话面板 */
  requestId: number
}

export const useChatUiStore = defineStore('chat-ui', {
  state: (): ChatUiState => ({
    open: false,
    prompt: null,
    requestId: 0,
  }),
  actions: {
    openWithPrompt(request: ChatOpenRequest = {}) {
      this.prompt = request.prompt?.trim() || null
      this.requestId += 1
      this.open = true
    },
    /** 取走一次性提示词，避免下次打开对话时重复预填 */
    consumePrompt() {
      const prompt = this.prompt
      this.prompt = null
      return prompt
    },
    close() {
      this.open = false
    },
  },
})
