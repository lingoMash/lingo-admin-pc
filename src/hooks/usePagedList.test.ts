import { describe, expect, it, vi } from 'vitest'
import { usePagedList } from './usePagedList'

interface Row {
  id: number
}

type Page = Service.ResponseResult<{ total: number, list: Row[] } | null>

function result(total: number, list: Row[]): Page {
  return {
    isSuccess: true,
    errorType: null,
    code: 200,
    message: '',
    data: { total, list },
  }
}

describe('usePagedList', () => {
  it('从第一页加载并合并筛选条件', async () => {
    const fetcher = vi.fn(async () => result(2, [{ id: 1 }, { id: 2 }]))
    const paged = usePagedList<Row, { keyword: string }>({
      fetcher,
      filters: () => ({ keyword: 'admin' }),
      immediate: false,
    })

    await paged.search()

    expect(fetcher).toHaveBeenCalledWith({ keyword: 'admin', page: 1, pageSize: 10 })
    expect(paged.page.value).toBe(1)
    expect(paged.total.value).toBe(2)
    expect(paged.list.value).toEqual([{ id: 1 }, { id: 2 }])
    expect(paged.loading.value).toBe(false)
  })

  it('翻页时同步页码与每页条数', async () => {
    const fetcher = vi.fn(async () => result(0, []))
    const paged = usePagedList<Row>({ fetcher, immediate: false })

    await paged.changePage(3, 20)

    expect(fetcher).toHaveBeenCalledWith({ page: 3, pageSize: 20 })
    expect(paged.page.value).toBe(3)
    expect(paged.pageSize.value).toBe(20)
    expect(paged.total.value).toBe(0)
    expect(paged.list.value).toEqual([])
  })
})
