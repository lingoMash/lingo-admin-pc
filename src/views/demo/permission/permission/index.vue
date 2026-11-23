<script setup lang="ts">
import { usePermission } from '@/hooks'
import { useAuthStore } from '@/store'

const authStore = useAuthStore()
const { hasTool } = usePermission()

const tools = ['user.create', 'user.update', 'user.delete', 'menu.create', 'menu.delete']
</script>

<template>
  <n-card title="工具授权示例">
    <n-h1>当前角色：{{ authStore.userInfo?.role }}</n-h1>
    <n-p>
      按钮与工具绑定：可调用工具清单来自角色授权，未授权的工具对应的按钮不会渲染。
    </n-p>

    <n-h2>v-tool 指令用法</n-h2>
    <n-space>
      <n-button v-for="tool in tools" :key="tool" v-tool="tool" type="primary">
        {{ tool }}
      </n-button>
    </n-space>

    <n-h2>hasTool 函数用法</n-h2>
    <n-space>
      <n-button v-if="hasTool('user.create')">
        新增用户（user.create）
      </n-button>
      <n-button v-if="hasTool('menu.create')">
        新增菜单（menu.create）
      </n-button>
    </n-space>
  </n-card>
</template>
