<script setup lang="ts">
import Cropper from 'cropperjs'
import 'cropperjs/dist/cropper.css'
import { $t } from '@/utils/i18n'

const emit = defineEmits<{
  /** 裁剪完成，返回正方形 PNG */
  confirm: [blob: Blob]
}>()

const visible = ref(false)
const imageUrl = ref('')
const imageRef = ref<HTMLImageElement>()
const zoom = ref(100)
const ready = ref(false)
/** 裁剪框边长，用于叠加圆形预览遮罩 */
const cropSize = ref(240)
let cropper: Cropper | null = null

/** 打开裁剪弹窗 */
async function open(file: File) {
  cleanup()
  visible.value = true
  await nextTick()
  imageUrl.value = URL.createObjectURL(file)
}

function close() {
  visible.value = false
}

function init() {
  const image = imageRef.value
  if (!image)
    return
  cropper?.destroy()
  cropper = new Cropper(image, {
    aspectRatio: 1,
    viewMode: 1,
    dragMode: 'move',
    autoCropArea: 1,
    background: false,
    guides: false,
    center: true,
    highlight: false,
    cropBoxMovable: false,
    cropBoxResizable: false,
    toggleDragModeOnDblclick: false,
    ready() {
      syncZoom()
    },
  })
}

/** 用当前显示比例初始化缩放滑块与圆形遮罩尺寸 */
function syncZoom() {
  if (!cropper)
    return
  const data = cropper.getImageData()
  if (!data.naturalWidth)
    return
  zoom.value = Math.min(Math.max(Math.round((data.width / data.naturalWidth) * 100), 50), 300)
  const box = cropper.getCropBoxData()
  if (box.width)
    cropSize.value = Math.round(box.width)
  ready.value = true
}

function applyZoom(value: number) {
  zoom.value = value
  cropper?.zoomTo(value / 100)
}

function reset() {
  cropper?.reset()
  requestAnimationFrame(syncZoom)
}

function confirm() {
  if (!cropper)
    return
  const canvas = cropper.getCroppedCanvas({
    width: 512,
    height: 512,
    imageSmoothingQuality: 'high',
  })
  if (!canvas) {
    window.$message.error($t('userCenter.cropFailed'))
    return
  }
  canvas.toBlob((blob) => {
    if (!blob) {
      window.$message.error($t('userCenter.cropFailed'))
      return
    }
    emit('confirm', blob)
    close()
  }, 'image/png')
}

function cleanup() {
  cropper?.destroy()
  cropper = null
  ready.value = false
  zoom.value = 100
  if (imageUrl.value) {
    URL.revokeObjectURL(imageUrl.value)
    imageUrl.value = ''
  }
}

onBeforeUnmount(cleanup)

defineExpose({ open })
</script>

<template>
  <n-modal
    v-model:show="visible"
    preset="card"
    :title="$t('userCenter.cropTitle')"
    class="w-480px"
    :mask-closable="false"
    @after-leave="cleanup"
  >
    <div class="flex-center">
      <div class="relative h-360px w-360px overflow-hidden rounded-lg bg-black/5">
        <img
          v-if="imageUrl"
          ref="imageRef"
          :src="imageUrl"
          alt=""
          class="block max-w-full"
          @load="init"
        >
        <!-- 圆形裁剪预览：遮住圆外区域，与最终圆形头像一致 -->
        <div v-if="ready" class="pointer-events-none absolute inset-0 z-10 flex-center">
          <div
            class="rounded-full border-2 border-white/90"
            :style="{
              width: `${cropSize}px`,
              height: `${cropSize}px`,
              boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.45)',
            }"
          />
        </div>
      </div>
    </div>

    <div class="mt-4 flex items-center gap-3">
      <span class="shrink-0 text-sm op-60">{{ $t('userCenter.cropZoom') }}</span>
      <n-slider
        :value="zoom"
        :min="50"
        :max="300"
        :step="5"
        :disabled="!ready"
        @update:value="applyZoom"
      />
      <n-button quaternary size="small" :disabled="!ready" @click="reset">
        {{ $t('userCenter.cropReset') }}
      </n-button>
    </div>
    <div class="mt-2 text-xs op-60">
      {{ $t('userCenter.cropTip') }}
    </div>

    <template #action>
      <n-space justify="center">
        <n-button @click="close">
          {{ $t('common.cancel') }}
        </n-button>
        <n-button type="primary" :disabled="!ready" @click="confirm">
          {{ $t('common.confirm') }}
        </n-button>
      </n-space>
    </template>
  </n-modal>
</template>
