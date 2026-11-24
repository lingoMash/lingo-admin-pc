<script setup lang="ts">
import AvatarCropModal from './AvatarCropModal.vue'
import { uploadAvatar } from '@/service'
import { useAuthStore } from '@/store'
import { $t } from '@/utils/i18n'

const props = withDefaults(defineProps<{
  /** 头像尺寸（像素） */
  size?: number
}>(), {
  size: 112,
})

const authStore = useAuthStore()
const cropModalRef = ref<InstanceType<typeof AvatarCropModal>>()
const fileInputRef = ref<HTMLInputElement>()
const uploading = ref(false)

/** 头像仅接受栅格图片：SVG 等可执行内容由服务端拒绝 */
const AVATAR_MIME_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/bmp']

const avatarSrc = computed(() => authStore.userInfo?.avatarUrl || authStore.userInfo?.avatar || undefined)
const sizeStyle = computed(() => ({
  width: `${props.size}px`,
  height: `${props.size}px`,
}))

function pickFile() {
  if (uploading.value)
    return
  fileInputRef.value?.click()
}

function onFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  // 清空选择，保证再次选择同一文件也能触发 change
  input.value = ''
  if (!file)
    return
  if (!AVATAR_MIME_TYPES.includes(file.type)) {
    window.$message.warning($t('userCenter.avatarTypeInvalid'))
    return
  }
  cropModalRef.value?.open(file)
}

async function handleConfirm(blob: Blob) {
  uploading.value = true
  try {
    const formData = new FormData()
    formData.append('file', new File([blob], 'avatar.png', { type: 'image/png' }))
    const res = await uploadAvatar(formData)
    if (!res.isSuccess)
      return
    await authStore.refreshProfile()
    window.$message.success($t('userCenter.avatarUpdated'))
  }
  finally {
    uploading.value = false
  }
}
</script>

<template>
  <div>
    <div
      class="group relative inline-flex cursor-pointer overflow-hidden rounded-full"
      :style="sizeStyle"
      @click="pickFile"
    >
      <n-avatar round :size="props.size" :src="avatarSrc" class="block">
        <template #fallback>
          <div class="wh-full flex-center">
            <icon-park-outline-user />
          </div>
        </template>
      </n-avatar>

      <div class="absolute inset-0 flex-center bg-black/35 text-white opacity-0 transition group-hover:opacity-100">
        <icon-park-outline-upload class="text-xl" />
      </div>

      <div v-if="uploading" class="absolute inset-0 flex-center bg-black/45">
        <n-spin :size="22" />
      </div>
    </div>

    <input
      ref="fileInputRef"
      type="file"
      accept="image/png,image/jpeg,image/gif,image/webp,image/bmp"
      class="hidden"
      @change="onFileChange"
    >
    <AvatarCropModal ref="cropModalRef" @confirm="handleConfirm" />
  </div>
</template>
