import type { Router } from 'vue-router'
import { useAppStore, useAuthStore, useDictStore, useRouteStore, useTabStore } from '@/store'
import { local } from '@/utils'

const title = import.meta.env.VITE_APP_NAME
const LOGIN_PATH = '/login'
/** 首页路径：未配置时回落到静态注册的 /home */
const HOME_PATH = import.meta.env.VITE_HOME_PATH || '/home'

export function setupRouterGuard(router: Router) {
  const appStore = useAppStore()
  const authStore = useAuthStore()
  const routeStore = useRouteStore()
  const tabStore = useTabStore()
  const dictStore = useDictStore()

  /** 路径是否已注册在授权路由树下 */
  function isAccessible(path: string) {
    return router.resolve(path).matched.some(record => record.name === 'appRoot')
  }

  /**
   * 解析登录后的落地页：优先环境配置的首页；
   * 配置的首页不存在或当前用户无权访问时，回落到第一个可访问的页面。
   */
  function resolveHomePath() {
    const configured = HOME_PATH
    if (configured && isAccessible(configured))
      return configured

    const firstPage = routeStore.rowRoutes.find(route =>
      route.componentPath && !route.hide && !route.redirect && isAccessible(route.path),
    )
    return firstPage?.path
  }

  router.beforeEach(async (to, from, next) => {
    // 判断是否是外链，如果是直接打开网页并拦截跳转
    if (to.meta.href) {
      window.open(to.meta.href)
      next(false) // 取消当前导航
      return
    }
    // 开始 loadingBar
    appStore.showProgress && window.$loadingBar?.start()

    // 判断有无TOKEN,登录鉴权
    const isLogin = Boolean(local.get('accessToken'))

    // 处理根路由重定向
    if (to.name === 'root') {
      if (isLogin) {
        // 已登录，重定向到首页
        next({ path: HOME_PATH, replace: true })
      }
      else {
        // 未登录，重定向到登录页
        next({ path: '/login', replace: true })
      }
      return
    }

    // 如果是login路由，直接放行
    if (to.name === 'login') {
      // login页面不需要任何认证检查，直接放行
      // 继续执行后面的逻辑
    }
    // 如果路由明确设置了requiresAuth为false，直接放行
    else if (to.meta.requiresAuth === false) {
      // 明确设置为false的路由直接放行
      // 继续执行后面的逻辑
    }
    // 如果路由设置了requiresAuth为true，且用户未登录，重定向到登录页
    else if (to.meta.requiresAuth === true && !isLogin) {
      const redirect = to.name === 'not-found' ? undefined : to.fullPath
      next({ path: '/login', query: { redirect } })
      return
    }

    // 未登录访问不存在或无权的路径，直接回登录页，不展示错误页
    if (to.name === 'not-found' && !isLogin) {
      next({ path: LOGIN_PATH, replace: true })
      return
    }

    // 首次登录 / 管理员重置密码后：只允许停留在独立改密页
    const mustChangePassword = Boolean(authStore.userInfo?.mustChangePassword)
    if (isLogin && mustChangePassword && to.name !== 'force-password') {
      next({ name: 'force-password', replace: true })
      return
    }
    if (to.name === 'force-password') {
      if (!isLogin) {
        next({ path: LOGIN_PATH, replace: true })
        return
      }
      if (authStore.userInfo && !mustChangePassword) {
        next({ path: HOME_PATH, replace: true })
        return
      }
      next()
      return
    }

    // 判断路由有无进行初始化
    if (!routeStore.isInitAuthRoute && to.name !== 'login') {
      try {
        // 刷新本地用户信息与工具授权，避免授权变更后按钮仍按旧缓存渲染
        await authStore.refreshProfile()
        if (authStore.userInfo?.mustChangePassword) {
          next({ name: 'force-password', replace: true })
          return
        }
        await routeStore.initAuthRoute()
        // 动态路由加载完回到根路由
        if (to.name === 'not-found') {
        // 等待权限路由加载好了，回到之前的路由,否则404
          next({
            path: to.fullPath,
            replace: true,
            query: to.query,
            hash: to.hash,
          })
          return
        }
      }
      catch {
        // 后端不可达或路由初始化失败：清理本地登录态再回登录页，
        // 否则 login ↔ 首页会互相重定向，造成 /auth/profile 无限重试
        authStore.clearAuthStorage()
        authStore.$reset()
        routeStore.resetRouteStore()
        tabStore.clearAllTabs()

        const redirect = to.fullPath !== '/' ? to.fullPath : undefined
        next({ path: LOGIN_PATH, query: redirect ? { redirect } : undefined, replace: true })
        return
      }
    }

    // 已登录时预加载全量字典，页面统一读取字典文案（失败不阻塞导航）
    if (isLogin && to.name !== 'login') {
      try {
        await dictStore.ensureLoaded()
      }
      catch {
        // 字典服务异常时继续导航，页面按回退文案渲染
      }
    }

    // 如果用户已登录且访问login页面，重定向到首页
    if (to.name === 'login' && isLogin) {
      next({ path: '/' })
      return
    }

    // 路径不存在或无权访问：已登录统一回落到可访问的首页，不直接展示 404
    if (to.name === 'not-found') {
      const homePath = resolveHomePath()
      if (homePath && homePath !== to.path) {
        next({ path: homePath, replace: true })
        return
      }
      // 没有任何可访问页面时保留错误页，避免重定向死循环
    }

    next()
  })
  router.beforeResolve((to) => {
    // 设置菜单高亮
    routeStore.setActiveMenu(to.meta.activeMenu ?? to.fullPath)
    // 清理已下线页签（如旧的工作台），并确保首页固定标签排第一
    tabStore.pruneInvalidTabs()
    tabStore.ensureHomeTab()
    // 添加tabs
    tabStore.addTab(to)
    // 设置高亮标签;
    tabStore.setCurrentTab(to.fullPath as string)
  })

  router.afterEach((to) => {
    // 修改网页标题
    document.title = `${to.meta.title} - ${title}`
    // 结束 loadingBar
    appStore.showProgress && window.$loadingBar?.finish()
  })
}
