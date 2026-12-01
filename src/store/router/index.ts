import type { MenuOption } from 'naive-ui'
import { router } from '@/router'
import { homeRoute, knowledgeRoutes, staticRoutes } from '@/router/routes.static'
import { fetchUserRoutes } from '@/service'
import { $t } from '@/utils'
import { createMenus, createRoutes, generateCacheRoutes } from './helper'

interface RoutesStatus {
  isInitAuthRoute: boolean
  menus: MenuOption[]
  rowRoutes: AppRoute.RowRoute[]
  activeMenu: string | null
  cacheRoutes: string[]
}

/** 原型阶段：知识库使用前端固定路由，后端菜单接入后删除这段合并逻辑 */
function mergePrototypeRoutes(routes: AppRoute.RowRoute[]) {
  const names = new Set(routes.map(route => route.name))
  return [...routes, ...knowledgeRoutes.filter(route => !names.has(route.name))]
}

export const useRouteStore = defineStore('route-store', {
  state: (): RoutesStatus => {
    return {
      isInitAuthRoute: false,
      activeMenu: null,
      menus: [],
      rowRoutes: [],
      cacheRoutes: [],
    }
  },
  actions: {
    resetRouteStore() {
      this.resetRoutes()
      this.$reset()
    },
    resetRoutes() {
      if (router.hasRoute('appRoot'))
        router.removeRoute('appRoot')
    },
    // set the currently highlighted menu key
    setActiveMenu(key: string) {
      this.activeMenu = key
    },

    async initRouteInfo() {
      if (import.meta.env.VITE_ROUTE_LOAD_MODE === 'dynamic') {
        try {
          // Get user's route
          const result = await fetchUserRoutes()

          if (!result.isSuccess || !result.data) {
            throw new Error('Failed to fetch user routes')
          }

          return result.data
        }
        catch (error) {
          console.error('Failed to initialize route info:', error)
          throw error
        }
      }
      else {
        this.rowRoutes = staticRoutes
        return staticRoutes
      }
    },
    async initAuthRoute() {
      this.isInitAuthRoute = false

      try {
        // Initialize route information
        const rowRoutes = await this.initRouteInfo()
        if (!rowRoutes) {
          const error = new Error('Failed to get route information')
          window.$message.error($t(`app.getRouteError`))
          throw error
        }

        // 首页始终可用：后端菜单未下发首页时静态补齐，作为登录落地页与未知路由兜底
        const mergedRoutes = mergePrototypeRoutes(
          rowRoutes.some(route => route.name === homeRoute.name || route.path === homeRoute.path)
            ? rowRoutes
            : [homeRoute, ...rowRoutes],
        )
        this.rowRoutes = mergedRoutes

        // Generate actual route and insert
        const routes = createRoutes(mergedRoutes)
        router.addRoute(routes)

        // Generate side menu
        this.menus = createMenus(mergedRoutes)

        // Generate the route cache
        this.cacheRoutes = generateCacheRoutes(mergedRoutes)

        this.isInitAuthRoute = true
      }
      catch (error) {
        // 重置状态并重新抛出错误
        this.isInitAuthRoute = false
        throw error
      }
    },
  },
})
