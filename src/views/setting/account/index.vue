<script setup lang="tsx">
import type { DataTableColumns, TreeOption } from 'naive-ui'
import CopyText from '@/components/custom/CopyText.vue'
import { useBoolean, useDict, usePermission } from '@/hooks'
import { deleteUser, fetchDepts, fetchUserPage, updateUserStatus } from '@/service'
import { useAuthStore } from '@/store'
import { $t } from '@/utils/i18n'
import { NAvatar, NButton, NFlex, NPopconfirm, NSpace, NSwitch, NTag } from 'naive-ui'
import ResetPasswordModal from './components/ResetPasswordModal.vue'
import TableModal from './components/TableModal.vue'

const { hasTool } = usePermission()
const { label, options: dictOptions } = useDict()
const authStore = useAuthStore()
const { bool: loading, setTrue: startLoading, setFalse: endLoading } = useBoolean(false)

const depts = ref<Entity.Dept[]>([])
const selectedKeys = ref<string[]>(['all'])
const selectedDeptId = ref<string | undefined>()

const searchModel = reactive<{ userName: string, status: 0 | 1 | null }>({
  userName: '',
  status: null,
})
const statusOptions = computed(() => dictOptions('common_status', true))

const page = ref(1)
const pageSize = ref(10)
const count = ref(0)
const listData = ref<Entity.User[]>([])

const modalRef = ref<InstanceType<typeof TableModal>>()
const resetModalRef = ref<InstanceType<typeof ResetPasswordModal>>()

onMounted(() => {
  getDepts()
  getUsers()
})

function toTreeOptions(nodes: Entity.Dept[]): TreeOption[] {
  return nodes.map(node => ({
    key: node.id,
    label: node.name,
    children: node.children?.length ? toTreeOptions(node.children) : undefined,
  }))
}

const deptTreeData = computed<TreeOption[]>(() => [
  {
    key: 'all',
    label: $t('system.dept.all'),
    children: toTreeOptions(depts.value),
  },
])

async function getDepts() {
  const res = await fetchDepts()
  if (res.isSuccess)
    depts.value = res.data ?? []
}

function handleSelectDept(keys: Array<string | number>) {
  selectedKeys.value = keys.map(String)
  const key = selectedKeys.value[0]
  selectedDeptId.value = !key || key === 'all' ? undefined : key
  page.value = 1
  getUsers()
}

async function getUsers() {
  startLoading()
  try {
    const res = await fetchUserPage({
      page: page.value,
      pageSize: pageSize.value,
      userName: searchModel.userName.trim() || undefined,
      status: searchModel.status ?? undefined,
      deptId: selectedDeptId.value,
    })
    if (res.isSuccess) {
      listData.value = res.data.list ?? []
      count.value = res.data.total ?? 0
    }
  }
  finally {
    endLoading()
  }
}

function handleResetSearch() {
  searchModel.userName = ''
  searchModel.status = null
  selectedKeys.value = ['all']
  selectedDeptId.value = undefined
  page.value = 1
  getUsers()
}

function changePage(nextPage: number, size: number) {
  page.value = nextPage
  pageSize.value = size
  getUsers()
}

async function handleUpdateStatus(value: 0 | 1, row: Entity.User) {
  const previous = row.status
  row.status = value
  const res = await updateUserStatus(row.id!, value)
  if (!res.isSuccess) {
    row.status = previous
    return
  }
  window.$message.success($t('system.user.statusSuccess'))
}

async function handleDelete(row: Entity.User) {
  const res = await deleteUser(row.id!)
  if (res.isSuccess) {
    window.$message.success($t('system.user.deleteSuccess'))
    getUsers()
  }
}

const columns = computed<DataTableColumns<Entity.User>>(() => [
  {
    title: $t('system.user.avatar'),
    align: 'center',
    key: 'avatar',
    width: '76px',
    render: row => (
      <NAvatar round size={32} src={row.avatarUrl || row.avatar || undefined}>
        {{
          fallback: () => <span>{(row.nickname || row.userName || '?').slice(0, 1)}</span>,
        }}
      </NAvatar>
    ),
  },
  {
    title: $t('system.user.userName'),
    align: 'center',
    key: 'userName',
  },
  {
    title: $t('system.user.nickname'),
    align: 'center',
    key: 'nickname',
    render: row => row.nickname || '-',
  },
  {
    title: $t('system.user.dept'),
    align: 'center',
    key: 'deptName',
    render: row => row.deptName || '-',
  },
  {
    title: $t('system.user.post'),
    align: 'center',
    key: 'postName',
    render: row => row.postName || '-',
  },
  {
    title: $t('system.user.role'),
    align: 'center',
    key: 'roles',
    render: (row) => {
      if (!row.roles?.length)
        return '-'
      return (
        <NSpace justify="center" size={4}>
          {row.roles.map(role => (
            <NTag key={role.id} size="small" type="info">{role.name}</NTag>
          ))}
        </NSpace>
      )
    },
  },
  {
    title: $t('system.user.gender'),
    align: 'center',
    key: 'gender',
    render: (row) => {
      const tagType = {
        0: 'primary',
        1: 'success',
      } as const
      if (row.gender !== undefined && row.gender !== null) {
        return (
          <NTag type={tagType[row.gender]}>
            {label('gender', row.gender, String(row.gender))}
          </NTag>
        )
      }
      return '-'
    },
  },
  {
    title: $t('system.user.email'),
    align: 'center',
    key: 'email',
    render: row => row.email || '-',
  },
  {
    title: $t('system.user.tel'),
    align: 'center',
    key: 'tel',
    render: row => <CopyText value={row.tel} />,
  },
  {
    title: $t('system.user.status'),
    align: 'center',
    key: 'status',
    render: (row) => {
      return (
        <NSwitch
          value={row.status}
          checked-value={1}
          unchecked-value={0}
          disabled={!hasTool('user.update') || row.id === authStore.userInfo?.id}
          onUpdateValue={(value: 0 | 1) => handleUpdateStatus(value, row)}
        >
          {{
            checked: () => label('common_status', 1, '启用'),
            unchecked: () => label('common_status', 0, '禁用'),
          }}
        </NSwitch>
      )
    },
  },
  {
    title: $t('common.actions'),
    align: 'center',
    key: 'actions',
    width: '20em',
    render: (row) => {
      return (
        <NSpace justify="center">
          {hasTool('user.update') && (
            <NButton
              size="small"
              onClick={() => modalRef.value!.openModal('edit', row)}
            >
              {$t('common.edit')}
            </NButton>
          )}
          {hasTool('user.reset_password') && (
            <NButton
              size="small"
              type="warning"
              onClick={() => resetModalRef.value!.openModal(row)}
            >
              {$t('system.user.resetPassword')}
            </NButton>
          )}
          {hasTool('user.delete') && (
            <NPopconfirm onPositiveClick={() => handleDelete(row)}>
              {{
                default: () => $t('system.user.deleteConfirm', { name: row.nickname || row.userName }),
                trigger: () => (
                  <NButton size="small" type="error" disabled={row.id === authStore.userInfo?.id}>
                    {$t('common.delete')}
                  </NButton>
                ),
              }}
            </NPopconfirm>
          )}
        </NSpace>
      )
    },
  },
])
</script>

<template>
  <NFlex :wrap="false">
    <n-card class="w-70 shrink-0">
      <n-tree
        block-line
        default-expand-all
        :data="deptTreeData"
        :selected-keys="selectedKeys"
        @update:selected-keys="handleSelectDept"
      />
    </n-card>

    <NSpace vertical class="flex-1 min-w-0">
      <n-card>
        <n-form label-placement="left" inline :show-feedback="false">
          <NFlex>
            <n-form-item :label="$t('system.user.userName')">
              <n-input
                v-model:value="searchModel.userName"
                :placeholder="$t('common.inputPlaceholder')"
                clearable
                @keyup.enter="getUsers"
              />
            </n-form-item>
            <n-form-item :label="$t('system.user.status')">
              <n-select
                v-model:value="searchModel.status"
                :options="statusOptions"
                clearable
                class="w-150px"
                :placeholder="$t('common.selectPlaceholder')"
              />
            </n-form-item>
            <NFlex class="ml-auto">
              <NButton type="primary" @click="getUsers">
                <template #icon>
                  <icon-park-outline-search />
                </template>
                {{ $t('common.search') }}
              </NButton>
              <NButton strong secondary @click="handleResetSearch">
                <template #icon>
                  <icon-park-outline-redo />
                </template>
                {{ $t('common.reset') }}
              </NButton>
            </NFlex>
          </NFlex>
        </n-form>
      </n-card>

      <n-card class="flex-1">
        <template #header>
          <NButton v-if="hasTool('user.create')" type="primary" @click="modalRef!.openModal('add')">
            <template #icon>
              <icon-park-outline-add-one />
            </template>
            {{ $t('system.user.create') }}
          </NButton>
        </template>
        <NSpace vertical>
          <n-data-table
            :columns="columns"
            :data="listData"
            :loading="loading"
            :scroll-x="1480"
            size="small"
          />
          <Pagination :count="count" @change="changePage" />
        </NSpace>

        <TableModal ref="modalRef" @success="getUsers" />
        <ResetPasswordModal ref="resetModalRef" @success="getUsers" />
      </n-card>
    </NSpace>
  </NFlex>
</template>
