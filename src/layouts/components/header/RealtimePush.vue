<script setup lang="ts">
import { fetchRealtimeStatus, pushRealtimeMessage } from '@/service'
import { useAuthStore } from '@/store'
import { $t } from '@/utils'

const authStore = useAuthStore()
/** 工具授权决定入口显隐：ws.push 为 super_only，仅超级管理员可见 */
const canPush = computed(() => authStore.userInfo?.tools?.includes('ws.push') ?? false)

const show = ref(false)
const sending = ref(false)
const scope = ref<'all' | 'user'>('all')
const userId = ref('')
const type = ref<Ws.Category>('system')
const subtype = ref('system.notice')
const payload = ref('')
const lastDelivered = ref<number | null>(null)
const stats = ref<{ onlineUsers: number, onlineConnections: number } | null>(null)

const typeOptions = computed(() => [
  { label: $t('realtime.typeSystem'), value: 'system' },
  { label: $t('realtime.typeChat'), value: 'chat' },
])

const subtypeOptions = computed(() => type.value === 'system'
  ? [
      { label: 'system.notice', value: 'system.notice' },
      { label: 'system.error', value: 'system.error' },
    ]
  : [
      { label: 'chat.delta', value: 'chat.delta' },
      { label: 'chat.done', value: 'chat.done' },
      { label: 'chat.error', value: 'chat.error' },
    ])

/** 子分类示例负载：发送前可手动修改，便于验证不同消息类型 */
function examplePayload(): Record<string, unknown> {
  switch (subtype.value) {
    case 'system.error':
      return { code: 'test_error', message: $t('realtime.exampleError') }
    case 'chat.delta':
      return { content: $t('realtime.exampleDelta') }
    case 'chat.done':
      return { finishReason: 'stop' }
    case 'chat.error':
      return { code: 'chat_not_enabled', message: $t('realtime.exampleChatError') }
    default:
      return {
        level: 'info',
        type: 0,
        title: $t('realtime.exampleNoticeTitle'),
        content: $t('realtime.exampleNoticeContent'),
      }
  }
}

function resetPayload() {
  payload.value = JSON.stringify(examplePayload(), null, 2)
}

async function refreshStatus() {
  const { isSuccess, data } = await fetchRealtimeStatus()
  if (isSuccess && data)
    stats.value = data
}

function open() {
  show.value = true
  resetPayload()
  void refreshStatus()
}

async function send() {
  let data: Record<string, unknown>
  try {
    const parsed: unknown = JSON.parse(payload.value)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
      throw new Error('invalid payload')
    data = parsed as Record<string, unknown>
  }
  catch {
    window.$message.error($t('realtime.invalidJson'))
    return
  }
  if (scope.value === 'user' && !userId.value.trim()) {
    window.$message.warning($t('realtime.userIdRequired'))
    return
  }

  sending.value = true
  try {
    const { isSuccess, data: result } = await pushRealtimeMessage({
      scope: scope.value,
      userId: scope.value === 'user' ? userId.value.trim() : undefined,
      type: type.value,
      subtype: subtype.value,
      data,
    })
    if (!isSuccess || !result)
      return
    stats.value = {
      onlineUsers: result.onlineUsers,
      onlineConnections: result.onlineConnections,
    }
    lastDelivered.value = result.delivered
    window.$message.success($t('realtime.sent', { count: result.delivered }))
  }
  finally {
    sending.value = false
  }
}

watch(type, (value) => {
  subtype.value = value === 'system' ? 'system.notice' : 'chat.delta'
})
watch(subtype, () => {
  resetPayload()
})
</script>

<template>
  <template v-if="canPush">
    <n-tooltip placement="bottom" trigger="hover">
      <template #trigger>
        <CommonWrapper @click="open">
          <nova-icon icon="icon-park-outline:send" :size="18" />
        </CommonWrapper>
      </template>
      <span>{{ $t('realtime.pushTitle') }}</span>
    </n-tooltip>

    <n-drawer v-model:show="show" :width="460" placement="right">
      <n-drawer-content :title="$t('realtime.pushTitle')" closable>
        <n-space class="mb-4" :size="8">
          <n-tag :bordered="false" type="info">
            {{ $t('realtime.onlineUsers') }}: {{ stats?.onlineUsers ?? '-' }}
          </n-tag>
          <n-tag :bordered="false" type="success">
            {{ $t('realtime.onlineConnections') }}: {{ stats?.onlineConnections ?? '-' }}
          </n-tag>
          <n-tag v-if="lastDelivered !== null" :bordered="false" type="warning">
            {{ $t('realtime.delivered') }}: {{ lastDelivered }}
          </n-tag>
        </n-space>

        <n-form label-placement="top" :show-feedback="false">
          <n-form-item :label="$t('realtime.scope')">
            <n-radio-group v-model:value="scope">
              <n-space>
                <n-radio value="all">
                  {{ $t('realtime.scopeAll') }}
                </n-radio>
                <n-radio value="user">
                  {{ $t('realtime.scopeUser') }}
                </n-radio>
              </n-space>
            </n-radio-group>
          </n-form-item>

          <n-form-item v-if="scope === 'user'" :label="$t('realtime.userId')">
            <n-input
              v-model:value="userId"
              :placeholder="$t('realtime.userIdPlaceholder')"
              clearable
            />
          </n-form-item>

          <n-form-item :label="$t('realtime.messageType')">
            <n-select v-model:value="type" :options="typeOptions" />
          </n-form-item>

          <n-form-item :label="$t('realtime.subtype')">
            <n-select v-model:value="subtype" :options="subtypeOptions" />
          </n-form-item>

          <n-form-item :label="$t('realtime.payload')">
            <n-input
              v-model:value="payload"
              type="textarea"
              :rows="12"
              class="font-mono"
            />
          </n-form-item>
        </n-form>

        <template #footer>
          <n-space justify="end">
            <n-button @click="resetPayload">
              {{ $t('realtime.resetExample') }}
            </n-button>
            <n-button type="primary" :loading="sending" @click="send">
              {{ $t('realtime.send') }}
            </n-button>
          </n-space>
        </template>
      </n-drawer-content>
    </n-drawer>
  </template>
</template>

<style scoped></style>
