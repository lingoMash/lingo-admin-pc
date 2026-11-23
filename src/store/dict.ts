import { fetchDictBundle } from '@/service'
import { session } from '@/utils'

/** 同一时间只允许一次全量字典加载 */
let loadingTask: Promise<void> | null = null

/**
 * 字典统一读取入口。
 * 登录后一次性拉取全部启用字典项，页面通过 getLabel / getOptions 读取，
 * 不再各自请求或硬编码枚举文案。
 */
export const useDictStore = defineStore('dict-store', {
  state: () => {
    return {
      dictMap: (session.get('dict') ?? {}) as DictMap,
      isInitDict: false,
    }
  },
  actions: {
    /** 加载全部启用字典；force=true 时强制刷新 */
    async ensureLoaded(force = false) {
      if (this.isInitDict && !force)
        return
      if (loadingTask)
        return loadingTask

      loadingTask = (async () => {
        const { data, isSuccess } = await fetchDictBundle()
        if (isSuccess && data) {
          this.dictMap = data
          this.isInitDict = true
          session.set('dict', this.dictMap)
        }
      })().finally(() => {
        loadingTask = null
      })
      return loadingTask
    },
    /** 字典变更后失效缓存，下次读取重新拉取 */
    invalidate() {
      this.isInitDict = false
      session.remove('dict')
    },
    /** 获取某字典编码下的全部启用项 */
    getItems(code: string) {
      return this.dictMap[code] ?? []
    },
    /** 字典值 -> 展示文案 */
    getLabel(code: string, value: string | number | null | undefined, fallback = '') {
      if (value === null || value === undefined || value === '')
        return fallback
      const target = String(value)
      const hit = this.getItems(code).find(item => String(item.value) === target)
      if (hit)
        return hit.label
      return fallback || target
    },
    /** 字典项 -> 下拉/单选选项；numeric=true 时值转为数字 */
    getOptions(code: string, numeric = false) {
      return this.getItems(code).map(item => ({
        label: item.label,
        value: numeric ? Number(item.value) : item.value,
      }))
    },
    /** 字典值 -> 文案映射表 */
    getEnum(code: string) {
      return Object.fromEntries(this.getItems(code).map(item => [item.value, item.label]))
    },
    /** 兼容旧用法：返回 data / enum / valueMap / labelMap 快捷方法 */
    async dict(code: string) {
      await this.ensureLoaded()
      const target = this.getItems(code)
      return {
        data: () => target,
        enum: () => Object.fromEntries(target.map(({ value, label }) => [value, label])),
        valueMap: () => Object.fromEntries(target.map(({ value, ...data }) => [value, data])),
        labelMap: () => Object.fromEntries(target.map(({ label, ...data }) => [label, data])),
      }
    },
  },
})
