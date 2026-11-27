import type { RouteLocationNormalized } from 'vue-router'
import { router } from '@/router'

/** 首页静态路由路径：固定标签置顶且不可关闭 */
const HOME_PATH = '/home'

interface TabState {
  pinTabs: RouteLocationNormalized[]
  tabs: RouteLocationNormalized[]
  currentTabPath: string
}
export const useTabStore = defineStore('tab-store', {
  state: (): TabState => {
    return {
      pinTabs: [],
      tabs: [],
      currentTabPath: '',
    }
  },
  getters: {
    allTabs: state => [...state.pinTabs, ...state.tabs],
  },
  actions: {
    addTab(route: RouteLocationNormalized) {
      // 根据meta确定是否不添加，可用于错误页,登录页等
      if (route.meta.withoutTab)
        return

      // 如果标签名称已存在则不添加；首页始终抢占第一位
      if (this.hasExistTab(route.fullPath as string)) {
        this.promoteHomeTab()
        return
      }

      // 根据meta.pinTab传递到不同的分组中
      if (route.meta.pinTab) {
        if (route.path === HOME_PATH)
          this.pinTabs.unshift(route)
        else
          this.pinTabs.push(route)
      }
      else {
        this.tabs.push(route)
      }
    },
    /** 清理已下线 / 无权限 / 不存在的路由标签（如已删除的工作台） */
    pruneInvalidTabs() {
      const valid = (tab: RouteLocationNormalized) => {
        const resolved = router.resolve(tab.fullPath)
        return resolved.matched.length > 0 && resolved.name !== 'not-found'
      }
      this.pinTabs = this.pinTabs.filter(valid)
      this.tabs = this.tabs.filter(valid)
    },
    /** 保证首页固定标签存在且排第一；历史数据里的普通首页标签迁移为固定标签 */
    ensureHomeTab() {
      const resolved = router.resolve(HOME_PATH)
      if (resolved.name !== 'home')
        return

      const looseIndex = this.tabs.findIndex(tab => tab.path === HOME_PATH)
      if (looseIndex >= 0) {
        const [home] = this.tabs.splice(looseIndex, 1)
        this.pinTabs.unshift(home)
      }

      if (this.pinTabs.some(tab => tab.path === HOME_PATH))
        this.promoteHomeTab()
      else
        this.pinTabs.unshift(resolved as unknown as RouteLocationNormalized)
    },
    /** 首页固定标签置顶 */
    promoteHomeTab() {
      const index = this.pinTabs.findIndex(tab => tab.path === HOME_PATH)
      if (index > 0) {
        const [home] = this.pinTabs.splice(index, 1)
        this.pinTabs.unshift(home)
      }
    },
    async closeTab(fullPath: string) {
      const tabsLength = this.tabs.length
      // 如果动态标签大于一个,才会标签跳转
      if (this.tabs.length > 1) {
        // 获取关闭的标签索引
        const index = this.getTabIndex(fullPath)
        const isLast = index + 1 === tabsLength
        // 如果是关闭的当前页面，路由跳转到原先标签的后一个标签
        if (this.currentTabPath === fullPath && !isLast) {
          // 跳转到后一个标签
          router.push(this.tabs[index + 1].fullPath)
        }
        else if (this.currentTabPath === fullPath && isLast) {
          // 已经是最后一个了，就跳转前一个
          router.push(this.tabs[index - 1].fullPath)
        }
      }
      // 删除标签
      this.tabs = this.tabs.filter((item) => {
        return item.fullPath !== fullPath
      })
      // 删除后如果清空了，就跳转到默认首页
      if (tabsLength - 1 === 0)
        router.push('/')
    },

    closeOtherTabs(fullPath: string) {
      const index = this.getTabIndex(fullPath)
      this.tabs = this.tabs.filter((item, i) => i === index)
    },
    closeLeftTabs(fullPath: string) {
      const index = this.getTabIndex(fullPath)
      this.tabs = this.tabs.filter((item, i) => i >= index)
    },
    closeRightTabs(fullPath: string) {
      const index = this.getTabIndex(fullPath)
      this.tabs = this.tabs.filter((item, i) => i <= index)
    },
    clearAllTabs() {
      this.tabs.length = 0
      this.pinTabs.length = 0
    },
    closeAllTabs() {
      this.tabs.length = 0
      router.push('/')
    },

    hasExistTab(fullPath: string) {
      const _tabs = [...this.tabs, ...this.pinTabs]
      return _tabs.some((item) => {
        return item.fullPath === fullPath
      })
    },
    /* 设置当前激活的标签 */
    setCurrentTab(fullPath: string) {
      this.currentTabPath = fullPath
    },
    getTabIndex(fullPath: string) {
      return this.tabs.findIndex((item) => {
        return item.fullPath === fullPath
      })
    },
    modifyTab(fullPath: string, modifyFn: (route: RouteLocationNormalized) => void) {
      const index = this.getTabIndex(fullPath)
      modifyFn(this.tabs[index])
    },
  },
  persist: {
    storage: sessionStorage,
  },
})
