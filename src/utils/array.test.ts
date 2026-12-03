import { describe, expect, it } from 'vitest'
import { arrayToTree } from './array'

describe('arrayToTree', () => {
  it('按 pid 组装多级树', () => {
    const tree = arrayToTree([
      { id: 1, pid: null },
      { id: 2, pid: 1 },
      { id: 3, pid: 2 },
      { id: 4, pid: null },
    ])

    expect(tree).toHaveLength(2)
    expect(tree[0].children[0].id).toBe(2)
    expect(tree[0].children[0].children[0].id).toBe(3)
  })

  it('父级缺失时保留为根节点', () => {
    const tree = arrayToTree([{ id: 1, pid: 999 }])

    expect(tree).toHaveLength(1)
    expect(tree[0].id).toBe(1)
  })
})
