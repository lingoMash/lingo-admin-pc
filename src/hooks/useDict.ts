import { useDictStore } from '@/store'

/**
 * 组件内统一字典读取入口：挂载时自动加载全量字典，
 * 业务页面只通过 label / options / items 读取，不再硬编码枚举文案。
 */
export function useDict() {
  const store = useDictStore()

  onMounted(async () => {
    try {
      await store.ensureLoaded()
    }
    catch {
      // 字典服务异常时页面按回退文案渲染
    }
  })

  return {
    ensureLoaded: (force = false) => store.ensureLoaded(force),
    invalidate: () => store.invalidate(),
    items: (code: string) => store.getItems(code),
    label: (code: string, value: string | number | null | undefined, fallback = '') =>
      store.getLabel(code, value, fallback),
    options: (code: string, numeric = false) => store.getOptions(code, numeric),
    enum: (code: string) => store.getEnum(code),
  }
}
