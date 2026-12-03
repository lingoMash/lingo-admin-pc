import { useBoolean } from './useBoolean'

/** 分页查询公共入参 */
export interface PagedQuery {
  page: number
  pageSize: number
}

/** 分页接口公共返回结构 */
export interface PagedResult<T> {
  total: number
  list: T[]
}

/** 分页列表组合式函数入参 */
export interface UsePagedListOptions<T, F extends object> {
  /** 分页查询方法，接收筛选条件与分页参数合并后的入参 */
  fetcher: (query: F & PagedQuery) => PromiseLike<Service.ResponseResult<PagedResult<T> | null>>
  /** 额外筛选条件；每次请求时求值，便于直接读取响应式搜索表单 */
  filters?: () => F
  /** 初始每页条数，默认 10 */
  pageSize?: number
  /** 是否在挂载时自动加载，默认 true */
  immediate?: boolean
}

/**
 * 分页列表组合式函数
 *
 * 收敛列表页重复的「加载态 + 页码 + 总数 + 筛选 + 翻页」样板代码。
 * 筛选条件由调用方维护，通过 `filters` 以函数形式读取，避免在组合式函数内复制表单状态。
 */
export function usePagedList<T, F extends object = Record<string, never>>(
  options: UsePagedListOptions<T, F>,
) {
  const { bool: loading, setTrue: startLoading, setFalse: endLoading } = useBoolean(false)

  const page = ref(1)
  const pageSize = ref(options.pageSize ?? 10)
  const total = ref(0)
  // 业务行通常已被 ref / reactive 包裹，浅层引用即可，避免深层解包改变类型
  const list = shallowRef<T[]>([])

  /** 按当前筛选与页码加载数据 */
  async function load() {
    startLoading()
    try {
      const filters = options.filters?.() ?? ({} as F)
      const res = await options.fetcher({
        ...filters,
        page: page.value,
        pageSize: pageSize.value,
      })
      if (res.isSuccess) {
        list.value = res.data?.list ?? []
        total.value = res.data?.total ?? 0
      }
    }
    finally {
      endLoading()
    }
  }

  /** 从第一页重新查询（搜索 / 重置后调用） */
  function search() {
    page.value = 1
    return load()
  }

  /** 翻页或切换每页条数 */
  function changePage(nextPage: number, size: number) {
    page.value = nextPage
    pageSize.value = size
    return load()
  }

  if (options.immediate !== false)
    onMounted(load)

  return {
    /** 加载态 */
    loading,
    /** 当前页码 */
    page,
    /** 每页条数 */
    pageSize,
    /** 总条数 */
    total,
    /** 当前页数据 */
    list,
    /** 按当前条件重新加载 */
    reload: load,
    /** 回到第一页重新加载 */
    search,
    /** 翻页 / 修改每页条数 */
    changePage,
  }
}
