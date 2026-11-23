/** 不同请求服务的环境配置 */
export const serviceConfig: Record<ServiceEnvType, Record<string, string>> = {
  dev: {
    // 后端服务地址（含 API 版本前缀）
    url: 'http://127.0.0.1:8080/api/v1',
  },
  production: {
    url: '/api/v1',
  },
}
