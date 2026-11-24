<script setup lang="ts">
import type { UploadCustomRequestOptions } from 'naive-ui'
import { uploadFile } from '@/service'
import { $t } from '@/utils/i18n'

interface Props {
  /** 是否允许一次选择多个文件（批量上传） */
  multiple?: boolean
  /** 允许的文件类型，透传 NUpload */
  accept?: string
  /** 目标存储连接 id，留空使用默认连接 */
  storageId?: string | null
  /** 单文件上限（MB），仅用于前端预检；后端按全局设置强制校验 */
  maxSizeMb?: number | null
  /** 是否展示文件列表 */
  showFileList?: boolean
  /** 是否禁用 */
  disabled?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  multiple: true,
  storageId: null,
  maxSizeMb: null,
  showFileList: true,
  disabled: false,
})

const emit = defineEmits<{
  /** 单个文件上传成功，返回文件元数据（含文件 id） */
  success: [file: Entity.FileItem]
  /** 一批上传全部结束，返回本批成功的文件 */
  finished: [files: Entity.FileItem[]]
}>()

/** 已上传成功的文件 id 列表 */
const model = defineModel<string[]>('modelValue', { default: () => [] })

let pending = 0
let batch: Entity.FileItem[] = []

function settle() {
  pending = Math.max(pending - 1, 0)
  if (pending === 0 && batch.length > 0) {
    emit('finished', batch)
    batch = []
  }
}

async function handleUpload({ file, onFinish, onError }: UploadCustomRequestOptions) {
  const raw = file.file
  if (!raw)
    return
  if (props.maxSizeMb && raw.size > props.maxSizeMb * 1024 * 1024) {
    window.$message.warning($t('system.file.maxSizeExceeded', { name: raw.name, size: props.maxSizeMb }))
    onError()
    return
  }

  pending += 1
  const formData = new FormData()
  formData.append('file', raw)
  if (props.storageId)
    formData.append('storageId', props.storageId)

  const res = await uploadFile(formData)
  if (res.isSuccess && res.data) {
    model.value = Array.from(new Set([...model.value, res.data.id]))
    batch.push(res.data)
    emit('success', res.data)
    onFinish()
  }
  else {
    onError()
  }
  settle()
}
</script>

<template>
  <n-upload
    :multiple="multiple"
    :accept="accept"
    :show-file-list="showFileList"
    :disabled="disabled"
    :custom-request="handleUpload"
  >
    <slot>
      <n-button type="primary" :disabled="disabled">
        <template #icon>
          <icon-park-outline-upload />
        </template>
        {{ $t('system.file.upload') }}
      </n-button>
    </slot>
  </n-upload>
</template>
