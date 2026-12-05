<script setup lang="ts">
import type { FormRules } from 'naive-ui'
import HelpInfo from '@/components/common/HelpInfo.vue'
import { useBoolean, useDict } from '@/hooks'
import { createUser, fetchDepts, fetchPosts, fetchRoleList, updateUser } from '@/service'
import { $t } from '@/utils/i18n'

const emit = defineEmits<{
  open: []
  close: []
  success: []
}>()

const { bool: modalVisible, setTrue: showModal, setFalse: hiddenModal } = useBoolean(false)
const { bool: submitLoading, setTrue: startLoading, setFalse: endLoading } = useBoolean(false)
const { label, options: dictOptions } = useDict()

const genderOptions = computed(() => dictOptions('gender', true))

interface UserForm {
  id?: string
  userName: string
  password: string
  nickname: string
  gender: 0 | 1 | null
  email: string
  tel: string
  deptId: string | null
  postId: string | null
  roleIds: string[]
  status: 0 | 1
  remark: string
}

const formDefault: UserForm = {
  userName: '',
  password: '',
  nickname: '',
  gender: null,
  email: '',
  tel: '',
  deptId: null,
  postId: null,
  roleIds: [],
  status: 1,
  remark: '',
}
const formModel = ref<UserForm>({ ...formDefault })

const deptOptions = ref<any[]>([])
const postOptions = ref<{ label: string, value: string }[]>([])
const roleOptions = ref<{ label: string, value: string }[]>([])

type ModalType = 'add' | 'edit'
const modalType = shallowRef<ModalType>('add')
const modalTitle = computed(() => {
  const titleMap: Record<ModalType, string> = {
    add: 'system.user.addTitle',
    edit: 'system.user.editTitle',
  }
  return $t(titleMap[modalType.value])
})

function toDeptOptions(nodes: Entity.Dept[]): any[] {
  return nodes.map(node => ({
    id: node.id,
    label: node.name,
    children: node.children?.length ? toDeptOptions(node.children) : undefined,
  }))
}

async function loadOptions() {
  try {
    const [deptRes, postRes, roleRes] = await Promise.all([fetchDepts(), fetchPosts(), fetchRoleList()])
    if (deptRes.isSuccess)
      deptOptions.value = toDeptOptions(deptRes.data ?? [])
    if (postRes.isSuccess) {
      postOptions.value = (postRes.data ?? [])
        .filter(post => post.status === 1)
        .map(post => ({
          label: post.name,
          value: post.id,
        }))
    }
    if (roleRes.isSuccess) {
      roleOptions.value = (roleRes.data ?? [])
        .filter(role => role.status === 1)
        .map(role => ({
          label: `${role.name}（${role.code}）`,
          value: role.id,
        }))
    }
  }
  catch {
    deptOptions.value = []
    postOptions.value = []
    roleOptions.value = []
  }
}

async function openModal(type: ModalType = 'add', data?: Entity.User) {
  emit('open')
  modalType.value = type
  showModal()
  await loadOptions()
  if (type === 'edit' && data) {
    formModel.value = {
      id: data.id,
      userName: data.userName ?? '',
      password: '',
      nickname: data.nickname ?? '',
      gender: data.gender ?? null,
      email: data.email ?? '',
      tel: data.tel ?? '',
      deptId: data.deptId ?? null,
      postId: data.postId ?? null,
      roleIds: data.roles?.map(role => role.id) ?? [],
      status: data.status ?? 1,
      remark: data.remark ?? '',
    }
  }
  else {
    formModel.value = { ...formDefault }
  }
}

defineExpose({
  openModal,
})

function closeModal() {
  hiddenModal()
  endLoading()
  emit('close')
}

const rules = computed<FormRules>(() => {
  const result: FormRules = {
    userName: {
      required: true,
      message: $t('system.user.userNameRequired'),
      trigger: ['input', 'blur'],
    },
    nickname: {
      max: 32,
      message: $t('system.user.nicknameLength'),
      trigger: ['input', 'blur'],
    },
    deptId: {
      required: true,
      message: $t('system.user.deptRequired'),
      trigger: ['change', 'blur'],
    },
    postId: {
      required: true,
      message: $t('system.user.postRequired'),
      trigger: ['change', 'blur'],
    },
    roleIds: {
      type: 'array',
      required: true,
      message: $t('system.user.roleRequired'),
      trigger: ['change', 'blur'],
    },
  }
  if (modalType.value === 'add') {
    result.password = {
      required: true,
      validator(_rule, value: string) {
        if (!value)
          return new Error($t('system.user.loginPasswordRequired'))
        if (value.length < 6 || value.length > 64)
          return new Error($t('system.user.passwordLength'))
        return true
      },
      trigger: ['input', 'blur'],
    }
  }
  return result
})

const formRef = ref()
async function submitModal() {
  await formRef.value?.validate()
  startLoading()
  try {
    const res = modalType.value === 'add'
      ? await createUser({
          userName: formModel.value.userName.trim(),
          password: formModel.value.password,
          nickname: formModel.value.nickname.trim() || null,
          gender: formModel.value.gender,
          email: formModel.value.email.trim() || null,
          tel: formModel.value.tel.trim() || null,
          remark: formModel.value.remark.trim() || null,
          deptId: formModel.value.deptId!,
          postId: formModel.value.postId!,
          roleIds: formModel.value.roleIds,
          status: formModel.value.status,
        })
      : await updateUser(formModel.value.id!, {
          nickname: formModel.value.nickname.trim() || null,
          gender: formModel.value.gender,
          email: formModel.value.email.trim() || null,
          tel: formModel.value.tel.trim() || null,
          remark: formModel.value.remark.trim() || null,
          deptId: formModel.value.deptId,
          postId: formModel.value.postId,
          roleIds: formModel.value.roleIds,
          status: formModel.value.status,
        })

    if (res.isSuccess) {
      window.$message.success($t(modalType.value === 'add' ? 'system.user.createSuccess' : 'system.user.updateSuccess'))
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
    class="w-720px"
    :segmented="{
      content: true,
      action: true,
    }"
  >
    <n-form ref="formRef" :rules="rules" label-placement="left" :model="formModel" :label-width="100">
      <n-grid :cols="2" :x-gap="18">
        <n-form-item-grid-item :span="1" :label="$t('system.user.userName')" path="userName">
          <n-input v-model:value="formModel.userName" :disabled="modalType === 'edit'" />
        </n-form-item-grid-item>
        <n-form-item-grid-item v-if="modalType === 'add'" :span="1" :label="$t('system.user.password')" path="password">
          <n-input v-model:value="formModel.password" type="password" show-password-on="click" />
        </n-form-item-grid-item>
        <n-form-item-grid-item :span="1" :label="$t('system.user.nickname')" path="nickname">
          <n-input v-model:value="formModel.nickname" :maxlength="32" />
        </n-form-item-grid-item>
        <n-form-item-grid-item :span="1" :label="$t('system.user.gender')" path="gender">
          <n-radio-group v-model:value="formModel.gender">
            <n-space>
              <n-radio v-for="item in genderOptions" :key="item.value" :value="item.value">
                {{ item.label }}
              </n-radio>
            </n-space>
          </n-radio-group>
        </n-form-item-grid-item>
        <n-form-item-grid-item :span="1" :label="$t('system.user.email')" path="email">
          <n-input v-model:value="formModel.email" />
        </n-form-item-grid-item>
        <n-form-item-grid-item :span="1" :label="$t('system.user.tel')" path="tel">
          <n-input v-model:value="formModel.tel" />
        </n-form-item-grid-item>
        <n-form-item-grid-item :span="2" path="deptId">
          <template #label>
            {{ $t('system.user.dept') }}
            <HelpInfo :message="$t('system.user.deptTip')" />
          </template>
          <n-tree-select
            v-model:value="formModel.deptId"
            filterable
            :options="deptOptions"
            key-field="id"
            label-field="label"
            children-field="children"
            :placeholder="$t('common.selectPlaceholder')"
          />
        </n-form-item-grid-item>
        <n-form-item-grid-item :span="2" :label="$t('system.user.post')" path="postId">
          <n-select
            v-model:value="formModel.postId"
            filterable
            :options="postOptions"
            :placeholder="$t('system.user.postPlaceholder')"
          />
        </n-form-item-grid-item>
        <n-form-item-grid-item :span="2" :label="$t('system.user.role')" path="roleIds">
          <n-select
            v-model:value="formModel.roleIds"
            multiple
            filterable
            :options="roleOptions"
            :placeholder="$t('system.user.rolePlaceholder')"
          />
        </n-form-item-grid-item>
        <n-form-item-grid-item :span="2" :label="$t('system.user.remark')" path="remark">
          <n-input v-model:value="formModel.remark" type="textarea" />
        </n-form-item-grid-item>
        <n-form-item-grid-item :span="1" :label="$t('system.user.userStatus')" path="status">
          <n-switch v-model:value="formModel.status" :checked-value="1" :unchecked-value="0">
            <template #checked>
              {{ label('common_status', 1, '启用') }}
            </template>
            <template #unchecked>
              {{ label('common_status', 0, '禁用') }}
            </template>
          </n-switch>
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
