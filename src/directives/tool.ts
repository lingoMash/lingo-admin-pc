import type { App, Directive } from 'vue'
import { usePermission } from '@/hooks'

/**
 * v-tool 指令：按钮与工具绑定，未授权该工具时移除元素。
 * 用法：<n-button v-tool="'user.create'">新增</n-button>
 */
export function install(app: App) {
  const { hasTool } = usePermission()

  function update(el: HTMLElement, tool?: string) {
    if (!tool)
      throw new Error('v-tool 指令需要工具名')

    if (!hasTool(tool))
      el.parentElement?.removeChild(el)
  }

  const toolDirective: Directive<HTMLElement, string> = {
    mounted(el, binding) {
      update(el, binding.value)
    },
    updated(el, binding) {
      update(el, binding.value)
    },
  }
  app.directive('tool', toolDirective)
}
