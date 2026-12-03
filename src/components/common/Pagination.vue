<script setup lang="ts">
interface Props {
  count?: number
  /** 受控页码；传入时组件以外部状态为准，便于搜索 / 重置后同步回第一页 */
  page?: number
  /** 受控每页条数 */
  pageSize?: number
}
const props = withDefaults(defineProps<Props>(), {
  count: 0,
  page: undefined,
  pageSize: undefined,
})

const emit = defineEmits<{
  change: [page: number, pageSize: number] // 具名元组语法
}>()

const page = ref(props.page ?? 1)
const pageSize = ref(props.pageSize ?? 10)
const displayOrder: Array<'pages' | 'size-picker' | 'quick-jumper'> = ['size-picker', 'pages']

// 外部状态变化时同步内部展示，未传 props 时保持原来自管理行为
watch(() => props.page, (value) => {
  if (value !== undefined && value !== page.value)
    page.value = value
})
watch(() => props.pageSize, (value) => {
  if (value !== undefined && value !== pageSize.value)
    pageSize.value = value
})

function changePage(nextPage: number) {
  page.value = nextPage
  emit('change', page.value, pageSize.value)
}

function changePageSize(nextPageSize: number) {
  pageSize.value = nextPageSize
  emit('change', page.value, pageSize.value)
}
</script>

<template>
  <n-pagination
    v-if="count > 0"
    :page="page"
    :page-size="pageSize"
    :page-sizes="[10, 20, 30, 50]"
    :item-count="count"
    :display-order="displayOrder"
    show-size-picker
    @update:page="changePage"
    @update:page-size="changePageSize"
  />
</template>

<style scoped></style>
