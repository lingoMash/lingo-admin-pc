import { describe, expect, it } from 'vitest'
import { normalizeSizeUnits } from './normalize'

describe('normalizeSizeUnits', () => {
  it('零字节使用 bytes', () => {
    expect(normalizeSizeUnits(0)).toBe('0 bytes')
  })

  it('按 1024 进制转换单位', () => {
    expect(normalizeSizeUnits(1024)).toBe('1 KB')
    expect(normalizeSizeUnits(1024 * 1024)).toBe('1 MB')
    expect(normalizeSizeUnits(1024 * 1024 * 1024)).toBe('1 GB')
  })

  it('保留两位小数', () => {
    expect(normalizeSizeUnits(1536 * 1024)).toBe('1.5 MB')
  })
})
