<script setup lang="ts">
import { useRealtimeStore } from '@/store'
import { $t, formatDateTime } from '@/utils'
import { group } from 'radash'
import NoticeList from '../common/NoticeList.vue'

const realtime = useRealtimeStore()
/** 已读状态只存在本地：通知本身来自实时通道，刷新后重新计数 */
const readIds = ref(new Set<string>())
const currentTab = ref(0)

const iconByType: Record<number, string> = {
  0: 'icon-park-outline:tips-one',
  1: 'icon-park-outline:comment-one',
  2: 'icon-park-outline:check-one',
}

const titleByType = computed<Record<number, string>>(() => ({
  0: $t('app.notifications'),
  1: $t('app.messages'),
  2: $t('app.todos'),
}))

/** system.notice → 通知中心条目；未识别的分类归入“通知” */
const MassageData = computed<Entity.Message[]>(() => realtime.notices.map((notice) => {
  const data = notice.data
  const type: 0 | 1 | 2 = data.type === 1 || data.type === 2 ? data.type : 0
  return {
    id: notice.id,
    type,
    title: data.title || titleByType.value[type],
    icon: data.icon || iconByType[type],
    tagTitle: data.tagTitle,
    tagType: data.tagType ?? data.level,
    description: data.content,
    isRead: readIds.value.has(notice.id),
    date: formatDateTime(notice.ts),
  }
}))

function handleRead(id: string) {
  readIds.value.add(id)
}

const massageCount = computed(() => {
  return MassageData.value.filter(i => !i.isRead).length
})
const groupMessage = computed(() => {
  return group(MassageData.value, i => i.type)
})
</script>

<template>
  <n-popover placement="bottom" trigger="click" arrow-point-to-center class="!p-0">
    <template #trigger>
      <n-tooltip placement="bottom" trigger="hover">
        <template #trigger>
          <CommonWrapper>
            <n-badge :value="massageCount" :max="99" style="color: unset">
              <icon-park-outline-remind />
            </n-badge>
          </CommonWrapper>
        </template>
        <span>{{ $t('app.notificationsTips') }}</span>
      </n-tooltip>
    </template>
    <n-tabs v-model:value="currentTab" type="line" animated justify-content="space-evenly" class="w-390px">
      <n-tab-pane :name="0">
        <template #tab>
          <n-space class="w-130px" justify="center">
            {{ $t('app.notifications') }}
            <n-badge type="info" :value="groupMessage[0]?.filter(i => !i.isRead).length" :max="99" />
          </n-space>
        </template>
        <NoticeList :list="groupMessage[0]" @read="handleRead" />
      </n-tab-pane>
      <n-tab-pane :name="1">
        <template #tab>
          <n-space class="w-130px" justify="center">
            {{ $t('app.messages') }}
            <n-badge type="warning" :value="groupMessage[1]?.filter(i => !i.isRead).length" :max="99" />
          </n-space>
        </template>
        <NoticeList :list="groupMessage[1]" @read="handleRead" />
      </n-tab-pane>
      <n-tab-pane :name="2">
        <template #tab>
          <n-space class="w-130px" justify="center">
            {{ $t('app.todos') }}
            <n-badge type="error" :value="groupMessage[2]?.filter(i => !i.isRead).length" :max="99" />
          </n-space>
        </template>
        <NoticeList :list="groupMessage[2]" @read="handleRead" />
      </n-tab-pane>
    </n-tabs>
  </n-popover>
</template>

<style scoped></style>
