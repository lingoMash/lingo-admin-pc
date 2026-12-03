<script setup lang="ts">
import type { MessageUnread, UserMessage } from '@/service/api/message'
import {
  fetchMessageUnread,
  fetchMyMessages,
  markAllMessagesRead,
  markMessageRead,
} from '@/service/api/message'
import { useRealtimeStore } from '@/store'
import { $t, formatDateTime } from '@/utils'
import { group } from 'radash'
import NoticeList from '../common/NoticeList.vue'

const realtime = useRealtimeStore()
/** 消息与未读数来自持久化接口，刷新后已读状态不丢失 */
const messages = ref<UserMessage[]>([])
const unread = reactive<MessageUnread>({ total: 0, notices: 0, messages: 0, todos: 0 })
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

/** 持久化消息 → 通知中心条目；未识别的分类归入“通知” */
const MassageData = computed<Entity.Message[]>(() => messages.value.map((message) => {
  const type: 0 | 1 | 2 = message.type === 1 || message.type === 2 ? message.type : 0
  return {
    id: message.id,
    type,
    title: message.title || titleByType.value[type],
    icon: iconByType[type],
    tagTitle: message.senderName ?? undefined,
    tagType: message.level,
    description: message.content,
    isRead: message.isRead,
    date: formatDateTime(message.createdAt),
  }
}))

const massageCount = computed(() => unread.total)
const groupMessage = computed(() => {
  return group(MassageData.value, i => i.type)
})

/** 刷新消息列表与未读数；实时通知到达与服务端落库后调用 */
async function load() {
  const [pageRes, unreadRes] = await Promise.all([
    fetchMyMessages({ page: 1, pageSize: 50 }),
    fetchMessageUnread(),
  ])
  if (pageRes.isSuccess && pageRes.data)
    messages.value = pageRes.data.list
  if (unreadRes.isSuccess && unreadRes.data)
    Object.assign(unread, unreadRes.data)
}

async function refreshUnread() {
  const res = await fetchMessageUnread()
  if (res.isSuccess && res.data)
    Object.assign(unread, res.data)
}

async function handleRead(id: string) {
  const target = messages.value.find(item => item.id === id)
  if (!target || target.isRead)
    return
  const res = await markMessageRead(id)
  if (!res.isSuccess)
    return
  target.isRead = true
  await refreshUnread()
}

async function handleReadAll() {
  if (!unread.total)
    return
  const res = await markAllMessagesRead()
  if (!res.isSuccess)
    return
  messages.value.forEach((item) => {
    item.isRead = true
  })
  await refreshUnread()
}

function handleShow(show: boolean) {
  if (show)
    void load()
}

onMounted(load)
// 服务端先落库再投递：实时通知到达后刷新即可读到新消息
watch(() => realtime.notices.length, () => void load())
</script>

<template>
  <n-popover
    placement="bottom"
    trigger="click"
    arrow-point-to-center
    class="!p-0"
    @update:show="handleShow"
  >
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
    <div class="flex items-center justify-between px-16px pt-12px">
      <span class="font-14px">{{ $t('app.notificationsTips') }}</span>
      <n-button text type="primary" size="small" :disabled="!unread.total" @click="handleReadAll">
        {{ $t('app.markAllRead') }}
      </n-button>
    </div>
    <n-tabs v-model:value="currentTab" type="line" animated justify-content="space-evenly" class="w-390px">
      <n-tab-pane :name="0">
        <template #tab>
          <n-space class="w-130px" justify="center">
            {{ $t('app.notifications') }}
            <n-badge type="info" :value="unread.notices" :max="99" />
          </n-space>
        </template>
        <NoticeList :list="groupMessage[0]" @read="handleRead" />
      </n-tab-pane>
      <n-tab-pane :name="1">
        <template #tab>
          <n-space class="w-130px" justify="center">
            {{ $t('app.messages') }}
            <n-badge type="warning" :value="unread.messages" :max="99" />
          </n-space>
        </template>
        <NoticeList :list="groupMessage[1]" @read="handleRead" />
      </n-tab-pane>
      <n-tab-pane :name="2">
        <template #tab>
          <n-space class="w-130px" justify="center">
            {{ $t('app.todos') }}
            <n-badge type="error" :value="unread.todos" :max="99" />
          </n-space>
        </template>
        <NoticeList :list="groupMessage[2]" @read="handleRead" />
      </n-tab-pane>
    </n-tabs>
  </n-popover>
</template>

<style scoped></style>
