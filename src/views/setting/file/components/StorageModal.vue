<script setup lang="ts">
import type { StoragePayload } from '@/service'
import { useBoolean, useDict } from '@/hooks'
import { createStorage, updateStorage } from '@/service'
import { $t } from '@/utils/i18n'

const emit = defineEmits<{
  success: []
}>()

const { bool: modalVisible, setTrue: showModal, setFalse: hiddenModal } = useBoolean(false)
const { bool: submitLoading, setTrue: startLoading, setFalse: endLoading } = useBoolean(false)
const { label } = useDict()

interface StorageForm {
  id?: string
  name: string
  driver: 'local' | 's3'
  rootPath: string
  endpoint: string
  region: string
  bucket: string
  accessKey: string
  secretKey: string
  status: 0 | 1
  remark: string
}

const formDefault: StorageForm = {
  name: '',
  driver: 'local',
  rootPath: '',
  endpoint: '',
  region: '',
  bucket: '',
  accessKey: '',
  secretKey: '',
  status: 1,
  remark: '',
}
const formModel = ref<StorageForm>({ ...formDefault })
const secretKeySet = ref(false)

type ModalType = 'add' | 'edit'
const modalType = shallowRef<ModalType>('add')
const modalTitle = computed(() => $t(modalType.value === 'add' ? 'system.storage.addTitle' : 'system.storage.editTitle'))
const secretKeyPlaceholder = computed(() => {
  if (modalType.value === 'edit' && secretKeySet.value)
    return $t('system.storage.secretKeyKeep')
  return ''
})

const driverOptions = computed(() => [
  { label: $t('system.storage.driverLocal'), value: 'local' },
  { label: $t('system.storage.driverS3'), value: 's3' },
])

function openModal(type: ModalType = 'add', data?: Entity.StorageConnection) {
  modalType.value = type
  if (type === 'edit' && data) {
    secretKeySet.value = data.secretKeySet
    formModel.value = {
      id: data.id,
      name: data.name,
      driver: data.driver,
      rootPath: data.rootPath ?? '',
      endpoint: data.endpoint ?? '',
      region: data.region ?? '',
      bucket: data.bucket ?? '',
      accessKey: data.accessKey ?? '',
      secretKey: '',
      status: data.status,
      remark: data.remark ?? '',
    }
  }
  else {
    secretKeySet.value = false
    formModel.value = { ...formDefault }
  }
  showModal()
}

defineExpose({ openModal })

function closeModal() {
  hiddenModal()
  endLoading()
}

function validate(): string | null {
  if (!formModel.value.name.trim())
    return $t('system.storage.nameRequired')
  if (formModel.value.driver === 's3') {
    if (!formModel.value.endpoint.trim())
      return $t('system.storage.endpointRequired')
    if (!formModel.value.bucket.trim())
      return $t('system.storage.bucketRequired')
    if (!formModel.value.accessKey.trim())
      return $t('system.storage.accessKeyRequired')
    if (!formModel.value.secretKey.trim() && !(modalType.value === 'edit' && secretKeySet.value))
      return $t('system.storage.secretKeyRequired')
  }
  return null
}

async function submitModal() {
  const error = validate()
  if (error) {
    window.$message.warning(error)
    return
  }
  startLoading()
  try {
    const isS3 = formModel.value.driver === 's3'
    const payload: StoragePayload = {
      name: formModel.value.name.trim(),
      driver: formModel.value.driver,
      rootPath: isS3 ? null : (formModel.value.rootPath.trim() || null),
      endpoint: isS3 ? formModel.value.endpoint.trim() : null,
      region: isS3 ? (formModel.value.region.trim() || null) : null,
      bucket: isS3 ? formModel.value.bucket.trim() : null,
      accessKey: isS3 ? formModel.value.accessKey.trim() : null,
      secretKey: isS3 && formModel.value.secretKey.trim() ? formModel.value.secretKey.trim() : null,
      status: formModel.value.status,
      remark: formModel.value.remark.trim() || null,
    }
    const res = modalType.value === 'add'
      ? await createStorage(payload)
      : await updateStorage(formModel.value.id!, payload)

    if (res.isSuccess) {
      window.$message.success($t(modalType.value === 'add' ? 'system.storage.createSuccess' : 'system.storage.updateSuccess'))
      emit('success')
      closeModal()
    }
  }
  finally {
    endLoading()
  }
}
</script>

<template>
  <n-modal
    v-model:show="modalVisible"
    :mask-closable="false"
    preset="card"
    :title="modalTitle"
    class="w-680px"
    :segmented="{
      content: true,
      action: true,
    }"
  >
    <n-form label-placement="left" :label-width="110" :model="formModel">
      <n-grid :cols="2" :x-gap="18">
        <n-form-item-grid-item :span="1" :label="$t('system.storage.name')" path="name">
          <n-input v-model:value="formModel.name" :maxlength="64" />
        </n-form-item-grid-item>
        <n-form-item-grid-item :span="1" :label="$t('system.storage.driver')" path="driver">
          <n-select v-model:value="formModel.driver" :options="driverOptions" />
        </n-form-item-grid-item>

        <template v-if="formModel.driver === 'local'">
          <n-form-item-grid-item :span="2" :label="$t('system.storage.rootPath')" path="rootPath">
            <n-input v-model:value="formModel.rootPath" :placeholder="$t('system.storage.rootPathTip')" />
          </n-form-item-grid-item>
        </template>

        <template v-else>
          <n-form-item-grid-item :span="2" :label="$t('system.storage.endpoint')" path="endpoint">
            <n-input v-model:value="formModel.endpoint" :placeholder="$t('system.storage.endpointTip')" />
          </n-form-item-grid-item>
          <n-form-item-grid-item :span="1" :label="$t('system.storage.bucket')" path="bucket">
            <n-input v-model:value="formModel.bucket" />
          </n-form-item-grid-item>
          <n-form-item-grid-item :span="1" :label="$t('system.storage.region')" path="region">
            <n-input v-model:value="formModel.region" :placeholder="$t('system.storage.regionTip')" />
          </n-form-item-grid-item>
          <n-form-item-grid-item :span="1" :label="$t('system.storage.accessKey')" path="accessKey">
            <n-input v-model:value="formModel.accessKey" />
          </n-form-item-grid-item>
          <n-form-item-grid-item :span="1" :label="$t('system.storage.secretKey')" path="secretKey">
            <n-input
              v-model:value="formModel.secretKey"
              type="password"
              show-password-on="click"
              :placeholder="secretKeyPlaceholder"
            />
          </n-form-item-grid-item>
        </template>

        <n-form-item-grid-item :span="1" :label="$t('system.storage.status')" path="status">
          <n-switch v-model:value="formModel.status" :checked-value="1" :unchecked-value="0">
            <template #checked>
              {{ label('common_status', 1, '启用') }}
            </template>
            <template #unchecked>
              {{ label('common_status', 0, '禁用') }}
            </template>
          </n-switch>
        </n-form-item-grid-item>
        <n-form-item-grid-item :span="2" :label="$t('system.storage.remark')" path="remark">
          <n-input
            v-model:value="formModel.remark"
            type="textarea"
            :maxlength="500"
            show-count
            :autosize="{ minRows: 2, maxRows: 4 }"
          />
        </n-form-item-grid-item>
      </n-grid>
    </n-form>
    <template #action>
      <n-space justify="center">
        <n-button @click="closeModal">
          {{ $t('common.cancel') }}
        </n-button>
        <n-button type="primary" :loading="submitLoading" @click="submitModal">
          {{ $t('common.submit') }}
        </n-button>
      </n-space>
    </template>
  </n-modal>
</template>
