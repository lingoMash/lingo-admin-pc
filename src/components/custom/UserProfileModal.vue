<script setup lang="ts">
import UserAvatarUploader from './UserAvatarUploader.vue'
import UserPasswordForm from './UserPasswordForm.vue'
import { useAuthStore } from '@/store'
import { $t } from '@/utils/i18n'

const authStore = useAuthStore()

const visible = ref(false)
const roles = computed(() => authStore.userInfo?.role ?? [])
const displayName = computed(() =>
  authStore.userInfo?.nickname || authStore.userInfo?.userName || $t('userCenter.notSet'),
)

/** 打开个人中心弹窗 */
function open() {
  visible.value = true
}

/** 关闭个人中心弹窗 */
function close() {
  visible.value = false
}

defineExpose({ open, close })
</script>

<template>
  <n-modal
    v-model:show="visible"
    preset="card"
    :title="$t('app.userCenter')"
    class="w-880px"
    :segmented="{
      content: true,
    }"
  >
    <div class="grid grid-cols-1 gap-5 md:grid-cols-[280px_1fr]">
      <!-- 左侧：身份信息 -->
      <n-card :bordered="false" embedded class="h-full">
        <n-flex vertical align="center" :size="14">
          <UserAvatarUploader :size="96" />
          <div class="text-center">
            <div class="text-base font-medium">
              {{ displayName }}
            </div>
            <div class="mt-1 text-xs op-60">
              {{ $t('userCenter.avatarTip') }}
            </div>
          </div>

          <n-divider class="my-1!" />

          <div class="w-full space-y-2 text-sm">
            <div class="flex items-center justify-between gap-3">
              <span class="shrink-0 op-60">{{ $t('userCenter.userName') }}</span>
              <span class="truncate text-right">{{ authStore.userInfo?.userName || $t('userCenter.notSet') }}</span>
            </div>
            <div class="flex items-center justify-between gap-3">
              <span class="shrink-0 op-60">{{ $t('userCenter.nickname') }}</span>
              <span class="truncate text-right">{{ authStore.userInfo?.nickname || $t('userCenter.notSet') }}</span>
            </div>
            <div class="flex items-center justify-between gap-3">
              <span class="shrink-0 op-60">{{ $t('userCenter.dept') }}</span>
              <span class="truncate text-right">{{ authStore.userInfo?.deptName || $t('userCenter.notSet') }}</span>
            </div>
            <div class="flex items-center justify-between gap-3">
              <span class="shrink-0 op-60">{{ $t('userCenter.post') }}</span>
              <span class="truncate text-right">{{ authStore.userInfo?.postName || $t('userCenter.notSet') }}</span>
            </div>
          </div>

          <n-flex v-if="roles.length" :size="6" justify="center" class="w-full">
            <n-tag v-for="role in roles" :key="role" size="small" type="info">
              {{ role }}
            </n-tag>
          </n-flex>
        </n-flex>
      </n-card>

      <!-- 右侧：修改密码 -->
      <div class="min-w-0">
        <div class="mb-3 text-base font-medium">
          {{ $t('userCenter.passwordTitle') }}
        </div>
        <UserPasswordForm label-placement="top" />
      </div>
    </div>
  </n-modal>
</template>
