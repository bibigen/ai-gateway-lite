import axios from 'axios'

/** 管理端统一走 /api，请求拦截器自动带上 JWT */
const http = axios.create({ baseURL: '/api', timeout: 30_000 })

http.interceptors.request.use((cfg) => {
  const token = localStorage.getItem('aigw_token')
  if (token) cfg.headers.Authorization = `Bearer ${token}`
  return cfg
})

http.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('aigw_token')
      if (location.hash !== '#/login') location.hash = '#/login'
    }
    return Promise.reject(err)
  },
)

const get = <T>(url: string, params?: Record<string, unknown>) =>
  http.get<T>(url, { params }).then((r) => r.data)
const post = <T>(url: string, data?: unknown) => http.post<T>(url, data).then((r) => r.data)
const put = <T>(url: string, data?: unknown) => http.put<T>(url, data).then((r) => r.data)
const patch = <T>(url: string, data?: unknown) => http.patch<T>(url, data).then((r) => r.data)
const del = <T>(url: string) => http.delete<T>(url).then((r) => r.data)

export interface Channel {
  id: number
  name: string
  provider: string
  baseUrl: string
  apiKey: string
  models: string[]
  weight: number
  priority: number
  enabled: boolean
}
export interface ApiKeyItem {
  id: number
  name: string
  keyPrefix: string
  balanceMicros: number
  usedMicros: number
  balanceYuan: number
  usedYuan: number
  enabled: boolean
}
export interface LogItem {
  id: number
  requestId: string
  apiKeyName: string
  model: string
  channel: string
  promptTokens: number
  completionTokens: number
  costMicros: number
  latencyMs: number
  stream: boolean
  status: number
  error: string
  promptPreview: string
  createdAt: string
}
export interface Overview {
  total: {
    calls: number
    todayCalls: number
    tokens: number
    todayTokens: number
    costYuan: number
    todayCostYuan: number
    successRate: number
    avgLatencyMs: number
  }
  trend: Array<{ date: string; calls: number; tokens: number; costYuan: number }>
  byModel: Array<{ name: string; calls: number; tokens: number; costYuan: number }>
  byChannel: Array<{ name: string; calls: number; tokens: number; costYuan: number }>
  recentFailures: LogItem[]
}

export const api = {
  login: (username: string, password: string) =>
    post<{ token: string; expiresIn: number }>('/auth/login', { username, password }),
  overview: () => get<Overview>('/admin/overview'),
  models: () => get<string[]>('/admin/models'),
  channels: () => get<Channel[]>('/admin/channels'),
  createChannel: (d: Partial<Channel>) => post<Channel>('/admin/channels', d),
  toggleChannel: (id: number, enabled: boolean) => patch(`/admin/channels/${id}`, { enabled }),
  removeChannel: (id: number) => del(`/admin/channels/${id}`),
  keys: () => get<ApiKeyItem[]>('/admin/api-keys'),
  createKey: (name: string, balanceMicros = 10_000_000) =>
    post<{ id: number; key: string; name: string }>('/admin/api-keys', { name, balanceMicros }),
  removeKey: (id: number) => del(`/admin/api-keys/${id}`),
  prices: () => get<any[]>('/admin/model-prices'),
  upsertPrice: (d: any) => put('/admin/model-prices', d),
  logs: (q: Record<string, unknown>) =>
    get<{ total: number; page: number; size: number; items: LogItem[] }>('/admin/logs', q),
}

export const yuan = (n: number) => `¥${(n ?? 0).toFixed(4)}`
export const num = (n: number) => (n ?? 0).toLocaleString('zh-CN')
