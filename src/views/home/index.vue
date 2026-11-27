<script setup lang="ts">
import UserProfileModal from '@/components/custom/UserProfileModal.vue'
import { useDict, usePermission } from '@/hooks'
import { useAuthStore, useRouteStore, useTabStore } from '@/store'
import { $t } from '@/utils/i18n'
import dayjs from 'dayjs'

const router = useRouter()
const authStore = useAuthStore()
const routeStore = useRouteStore()
const tabStore = useTabStore()
const { label } = useDict()
const { hasTool } = usePermission()

const profileModalRef = ref<InstanceType<typeof UserProfileModal>>()

const userInfo = computed(() => authStore.userInfo)
const displayName = computed(() => userInfo.value?.nickname || userInfo.value?.userName || '-')
const roleText = computed(() => {
  const roles = userInfo.value?.role ?? []
  return roles.length ? roles.join(' / ') : $t('home.notSet')
})
const statusText = computed(() => label('common_status', userInfo.value?.status ?? 0, $t('home.notSet')))
const canChat = computed(() => hasTool('llm.chat'))

const today = dayjs().format('YYYY-MM-DD')

const greeting = computed(() => {
  const hour = new Date().getHours()
  if (hour < 6)
    return $t('home.greetingNight')
  if (hour < 12)
    return $t('home.greetingMorning')
  if (hour < 18)
    return $t('home.greetingAfternoon')
  return $t('home.greetingEvening')
})

/** 当前账号可访问的页面：按菜单授权下发，目录与隐藏页不进入快捷入口 */
const accessiblePages = computed(() =>
  routeStore.rowRoutes.filter(route =>
    route.path !== '/home'
    && !!route.componentPath
    && !route.hide
    && !route.href,
  ),
)

const stats = computed(() => [
  {
    key: 'pages',
    label: $t('home.statPages'),
    value: accessiblePages.value.length,
    icon: 'icon-park-outline:application-menu',
    color: 'var(--primary-color)',
  },
  {
    key: 'tools',
    label: $t('home.statTools'),
    value: userInfo.value?.tools?.length ?? 0,
    icon: 'icon-park-outline:tool',
    color: 'var(--info-color)',
  },
  {
    key: 'roles',
    label: $t('home.statRoles'),
    value: userInfo.value?.role?.length ?? 0,
    icon: 'icon-park-outline:permissions',
    color: 'var(--success-color)',
  },
  {
    key: 'status',
    label: $t('home.statStatus'),
    value: statusText.value,
    icon: 'icon-park-outline:shield',
    color: 'var(--warning-color)',
  },
])

/** 最近访问：取会话标签页中的动态页签，排除首页本身 */
const recentTabs = computed(() =>
  tabStore.tabs
    .filter(tab => tab.path !== '/home')
    .slice(-6)
    .reverse(),
)

function routeTitle(route: AppRoute.RowRoute) {
  return $t(`route.${route.name}`, route.title)
}
</script>

<template>
  <div class="home">
    <n-card class="hero-card" :bordered="false">
      <div class="hero">
        <n-flex align="center" :size="20" :wrap="false" class="min-w-0">
          <n-avatar round :size="64" :src="userInfo?.avatarUrl || userInfo?.avatar">
            <template #fallback>
              <n-icon :size="30">
                <icon-park-outline-user />
              </n-icon>
            </template>
          </n-avatar>
          <div class="min-w-0">
            <div class="text-sm op-60">
              {{ today }}
            </div>
            <div class="mt-1 text-xl font-semibold sm:text-2xl">
              {{ greeting }}，{{ displayName }}
            </div>
            <div class="mt-2 text-sm op-60">
              {{ $t('home.heroTip') }}
            </div>
            <n-flex class="mt-3" :size="8">
              <n-tag v-if="userInfo?.deptName" size="small" :bordered="false">
                {{ userInfo.deptName }}
              </n-tag>
              <n-tag v-if="userInfo?.postName" size="small" :bordered="false" type="info">
                {{ userInfo.postName }}
              </n-tag>
              <n-tag v-for="role in userInfo?.role ?? []" :key="role" size="small" :bordered="false" type="success">
                {{ role }}
              </n-tag>
              <n-tag v-if="canChat" size="small" :bordered="false" type="warning">
                {{ $t('home.chatEnabled') }}
              </n-tag>
            </n-flex>
          </div>
        </n-flex>
        <n-button type="primary" secondary @click="profileModalRef?.open()">
          {{ $t('home.editProfile') }}
        </n-button>
      </div>
    </n-card>

    <n-grid :cols="4" :x-gap="16" :y-gap="16" item-responsive responsive="screen">
      <n-gi v-for="stat in stats" :key="stat.key" span="2 m:1">
        <n-card class="h-full">
          <n-flex align="center" :size="14">
            <n-icon-wrapper :size="44" :border-radius="999" :color="stat.color">
              <nova-icon :size="24" :icon="stat.icon" />
            </n-icon-wrapper>
            <div class="min-w-0">
              <div class="text-xs op-60">
                {{ stat.label }}
              </div>
              <div class="mt-1 truncate text-xl font-semibold">
                <n-number-animation v-if="typeof stat.value === 'number'" :from="0" :to="stat.value" show-separator />
                <template v-else>
                  {{ stat.value }}
                </template>
              </div>
            </div>
          </n-flex>
        </n-card>
      </n-gi>
    </n-grid>

    <n-grid :cols="3" :x-gap="16" :y-gap="16" item-responsive responsive="screen">
      <n-gi span="3 m:2">
        <n-space vertical :size="16">
          <n-card :title="$t('home.quickAccess')">
            <n-grid
              v-if="accessiblePages.length"
              cols="1 s:2 l:3"
              :x-gap="12"
              :y-gap="12"
              item-responsive
              responsive="screen"
            >
              <n-gi v-for="entry in accessiblePages" :key="entry.path">
                <button type="button" class="quick-entry" @click="router.push(entry.path)">
                  <n-icon-wrapper :size="34" :border-radius="10" color="var(--primary-color-suppl)">
                    <nova-icon :size="18" :icon="entry.icon || 'icon-park-outline:application-one'" />
                  </n-icon-wrapper>
                  <span class="min-w-0 flex-1 truncate text-left">{{ routeTitle(entry) }}</span>
                  <n-icon :size="14" class="op-30">
                    <icon-park-outline-right />
                  </n-icon>
                </button>
              </n-gi>
            </n-grid>
            <n-empty v-else :description="$t('home.quickAccessEmpty')" />
          </n-card>

          <n-card :title="$t('home.recentVisits')">
            <n-list v-if="recentTabs.length" hoverable>
              <n-list-item v-for="tab in recentTabs" :key="tab.fullPath">
                <n-flex align="center" justify="space-between" :wrap="false">
                  <n-button text @click="router.push(tab.fullPath)">
                    {{ $t(`route.${String(tab.name)}`, tab.meta.title) }}
                  </n-button>
                  <span class="truncate text-xs op-40">{{ tab.path }}</span>
                </n-flex>
              </n-list-item>
            </n-list>
            <n-empty v-else :description="$t('home.recentVisitsEmpty')" />
          </n-card>
        </n-space>
      </n-gi>

      <n-gi span="3 m:1">
        <n-card :title="$t('home.accountInfo')" class="h-full">
          <n-descriptions label-placement="left" :column="1" size="small">
            <n-descriptions-item :label="$t('home.accountName')">
              {{ userInfo?.userName || $t('home.notSet') }}
            </n-descriptions-item>
            <n-descriptions-item :label="$t('home.dept')">
              {{ userInfo?.deptName || $t('home.notSet') }}
            </n-descriptions-item>
            <n-descriptions-item :label="$t('home.post')">
              {{ userInfo?.postName || $t('home.notSet') }}
            </n-descriptions-item>
            <n-descriptions-item :label="$t('home.roles')">
              {{ roleText }}
            </n-descriptions-item>
            <n-descriptions-item :label="$t('home.email')">
              {{ userInfo?.email || $t('home.notSet') }}
            </n-descriptions-item>
            <n-descriptions-item :label="$t('home.tel')">
              {{ userInfo?.tel || $t('home.notSet') }}
            </n-descriptions-item>
            <n-descriptions-item :label="$t('home.statStatus')">
              <n-tag size="small" :bordered="false" :type="userInfo?.status === 1 ? 'success' : 'error'">
                {{ statusText }}
              </n-tag>
            </n-descriptions-item>
          </n-descriptions>
          <n-divider class="my-3!" />
          <div class="text-xs op-50">
            {{ $t('home.chatTip') }}
          </div>
        </n-card>
      </n-gi>
    </n-grid>

    <UserProfileModal ref="profileModalRef" />
  </div>
</template>

<style scoped>
.home {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.hero-card {
  overflow: hidden;
  background:
    linear-gradient(135deg, color-mix(in srgb, var(--primary-color) 16%, transparent), transparent 60%),
    var(--card-color);
}

.hero {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: center;
  justify-content: space-between;
}

.quick-entry {
  display: flex;
  gap: 12px;
  align-items: center;
  width: 100%;
  padding: 10px 12px;
  color: var(--text-color-1);
  cursor: pointer;
  background-color: transparent;
  border: 1px solid var(--border-color);
  border-radius: 10px;
  transition: border-color 0.2s ease, box-shadow 0.2s ease, transform 0.2s ease;
}

.quick-entry:hover {
  border-color: var(--primary-color);
  box-shadow: 0 6px 16px rgb(0 0 0 / 6%);
  transform: translateY(-2px);
}
</style>
