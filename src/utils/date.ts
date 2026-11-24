import dayjs from 'dayjs'

/** 毫秒时间戳按用户本地时区格式化；时间格式化统一收口在此处。 */
export function formatDateTime(millis?: number | null): string {
  if (!millis)
    return '-'
  return dayjs(millis).format('YYYY-MM-DD HH:mm:ss')
}
