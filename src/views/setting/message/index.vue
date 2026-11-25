<script setup lang="ts">
import type { FormInst, FormRules, SelectOption } from 'naive-ui'
import type { MessageLevel, MessageNoticeType, MessageTarget } from '@/service'
import { useBoolean, usePermission } from '@/hooks'
import { fetchMessageStatus, fetchMessageTargets, pushMessage } from '@/service'
import { $t } from '@/utils'

const { hasTool } = usePermission()
/** 工具授权决定页面可用性：菜单可见但未授权时给出明确提示 */
const canPush = computed(() => hasTool('message.push'))

interface PushForm {
  scope: 'all' | 'users'
  userIds: string[]
  type: MessageNoticeType
  level: MessageLevel
  title: string
  content: string
}

const formRef = ref<FormInst | null>(null)
const formModel = reactive<PushForm>({
  scope: 'all',
  userIds: [],
  type: 0,
  level: 'info',
  title: '',
  content: '',
})

const { bool: sending, setTrue: startSending, setFalse: endSending } = useBoolean(false)
const { bool: loadingTargets, setTrue: startLoadingTargets, setFalse: endLoadingTargets } = useBoolean(false)
const stats = ref<{ onlineUsers: number, onlineConnections: number } | null>(null)
const lastDelivered = ref<number | null>(null)

const targets = ref<MessageTarget[]>([])
/** 已加载过的用户标签：远程搜索切换后，已选用户仍能显示名称而非 id */
const targetLabels = reactive<Record<string, string>>({})

function targetLabel(target: MessageTarget) {
  return target.nickname ? `${target.userName}（${target.nickname}）` : target.userName
}

const userOptions = computed<SelectOption[]>(() => {
  const options = targets.value.map(target => ({ label: targetLabel(target), value: target.id }))
  const seen = new Set(options.map(option => option.value))
  for (const id of formModel.userIds) {
    if (!seen.has(id) && targetLabels[id])
      options.unshift({ label: targetLabels[id], value: id })
  }
  return options
})

const typeOptions = computed(() => [
  { label: $t('message.noticeTypeNotice'), value: 0 },
  { label: $t('message.noticeTypeMessage'), value: 1 },
  { label: $t('message.noticeTypeTodo'), value: 2 },
])

const levelOptions = computed(() => [
  { label: $t('message.levelInfo'), value: 'info' },
  { label: $t('message.levelSuccess'), value: 'success' },
  { label: $t('message.levelWarning'), value: 'warning' },
  { label: $t('message.levelError'), value: 'error' },
])

const rules: FormRules = {
  userIds: {
    trigger: ['change'],
    validator: () => formModel.scope === 'all' || formModel.userIds.length > 0,
    message: $t('message.targetsRequired'),
  },
  title: {
    required: true,
    trigger: ['input', 'blur'],
    message: $t('message.titleRequired'),
  },
  content: {
    required: true,
    trigger: ['input', 'blur'],
    message: $t('message.contentRequired'),
  },
}

let searchTimer: ReturnType<typeof setTimeout> | undefined

async function loadTargets(keyword = '') {
  startLoadingTargets()
  try {
    const { isSuccess, data } = await fetchMessageTargets({
      page: 1,
      pageSize: 50,
      keyword: keyword.trim() || undefined,
    })
    if (!isSuccess || !data)
      return
    targets.value = data.list
    for (const target of data.list)
      targetLabels[target.id] = targetLabel(target)
  }
  finally {
    endLoadingTargets()
  }
}

function handleSearch(keyword: string) {
  if (searchTimer)
    clearTimeout(searchTimer)
  searchTimer = setTimeout(() => void loadTargets(keyword), 300)
}

async function loadStatus() {
  const { isSuccess, data } = await fetchMessageStatus()
  if (isSuccess && data)
    stats.value = data
}

async function send() {
  try {
    await formRef.value?.validate()
  }
  catch {
    return
  }

  startSending()
  try {
    const { isSuccess, data } = await pushMessage({
      scope: formModel.scope,
      userIds: formModel.scope === 'users' ? formModel.userIds : undefined,
      type: formModel.type,
      level: formModel.level,
      title: formModel.title.trim(),
      content: formModel.content.trim(),
    })
    if (!isSuccess || !data)
      return
    lastDelivered.value = data.delivered
    stats.value = {
      onlineUsers: data.onlineUsers,
      onlineConnections: data.onlineConnections,
    }
    window.$message.success($t('message.sendSuccess', { count: data.delivered }))
    formModel.title = ''
    formModel.content = ''
  }
  finally {
    endSending()
  }
}

onMounted(() => {
  if (!canPush.value)
    return
  void loadStatus()
  void loadTargets()
})
</script>

<template>
  <n-card :title="$t('message.title')">
    <template #header-extra>
      <n-space :size="8">
        <n-tag :bordered="false" type="info">
          {{ $t('message.onlineUsers') }}: {{ stats?.onlineUsers ?? '-' }}
        </n-tag>
        <n-tag :bordered="false" type="success">
          {{ $t('message.onlineConnections') }}: {{ stats?.onlineConnections ?? '-' }}
        </n-tag>
        <n-tag v-if="lastDelivered !== null" :bordered="false" type="warning">
          {{ $t('message.delivered') }}: {{ lastDelivered }}
        </n-tag>
      </n-space>
    </template>

    <n-empty v-if="!canPush" :description="$t('message.forbidden')" class="py-10" />

    <template v-else>
      <n-alert type="info" :bordered="false" class="mb-4">
        {{ $t('message.description') }}
      </n-alert>

      <n-form
        ref="formRef"
        :model="formModel"
        :rules="rules"
        label-placement="top"
        class="push-form"
      >
        <n-form-item :label="$t('message.scope')" path="scope">
          <n-radio-group v-model:value="formModel.scope">
            <n-space>
              <n-radio value="all">
                {{ $t('message.scopeAll') }}
              </n-radio>
              <n-radio value="users">
                {{ $t('message.scopeUsers') }}
              </n-radio>
            </n-space>
          </n-radio-group>
        </n-form-item>

        <n-form-item v-if="formModel.scope === 'users'" :label="$t('message.targets')" path="userIds">
          <n-select
            v-model:value="formModel.userIds"
            multiple
            filterable
            remote
            clearable
            max-tag-count="responsive"
            :options="userOptions"
            :loading="loadingTargets"
            :placeholder="$t('message.targetsPlaceholder')"
            @search="handleSearch"
          />
        </n-form-item>

        <n-grid :cols="2" :x-gap="16">
          <n-form-item-grid-item :span="1" :label="$t('message.noticeType')" path="type">
            <n-select v-model:value="formModel.type" :options="typeOptions" />
          </n-form-item-grid-item>
          <n-form-item-grid-item :span="1" :label="$t('message.level')" path="level">
            <n-select v-model:value="formModel.level" :options="levelOptions" />
          </n-form-item-grid-item>
        </n-grid>

        <n-form-item :label="$t('message.titleField')" path="title">
          <n-input
            v-model:value="formModel.title"
            :maxlength="64"
            show-count
            :placeholder="$t('message.titlePlaceholder')"
          />
        </n-form-item>

        <n-form-item :label="$t('message.content')" path="content">
          <n-input
            v-model:value="formModel.content"
            type="textarea"
            :maxlength="2000"
            show-count
            :autosize="{ minRows: 6, maxRows: 12 }"
            :placeholder="$t('message.contentPlaceholder')"
          />
        </n-form-item>
      </n-form>
    </template>

    <template v-if="canPush" #footer>
      <n-space justify="end">
        <n-button type="primary" :loading="sending" @click="send">
          {{ $t('message.send') }}
        </n-button>
      </n-space>
    </template>
  </n-card>
</template>

<style scoped>
.push-form {
  max-width: 720px;
}
</style>
