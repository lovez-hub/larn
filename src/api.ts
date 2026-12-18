import { taskSchema, workspaceSchema, type Provider, type Task, type TaskFields } from './domain'

const mode = import.meta.env.VITE_DATA_MODE ?? 'mock'
export const isMock = mode === 'mock'
export const apiUrl = isMock
  ? location.origin + '/api/v1'
  : import.meta.env.VITE_API_URL?.replace(/\/$/, '')
export const wsUrl = isMock
  ? location.origin.replace(/^http/, 'ws') + '/events'
  : import.meta.env.VITE_WS_URL

export function checkConfig() {
  const http = new URL(apiUrl)
  const socket = new URL(wsUrl)
  if (
    !['mock', 'prod'].includes(mode) ||
    !['http:', 'https:'].includes(http.protocol) ||
    !['ws:', 'wss:'].includes(socket.protocol) ||
    http.search ||
    http.hash ||
    socket.hash
  ) {
    throw new Error('Check VITE_DATA_MODE, VITE_API_URL and VITE_WS_URL')
  }
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(code)
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(apiUrl + path, {
    credentials: 'include',
    cache: 'no-store',
    ...init,
    signal: init.signal
      ? AbortSignal.any([init.signal, AbortSignal.timeout(12000)])
      : AbortSignal.timeout(12000),
  })
  if (!response.ok) {
    const problem = await response.json().catch(() => null)
    throw new ApiError(response.status, problem?.code ?? 'network')
  }
  if (init.method === 'DELETE' && response.status !== 204) throw new ApiError(502, 'malformed')
  if (response.status === 204) return undefined as T
  return response.json().catch(() => {
    throw new ApiError(502, 'malformed')
  })
}

const post = <T = void>(path: string, data: unknown) =>
  request<T>(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })

export const api = {
  workspace: async (signal: AbortSignal) => {
    const data = await request<unknown>('/workspace', { signal })
    const parsed = workspaceSchema.safeParse(data)
    if (!parsed.success) throw new ApiError(502, 'malformed')
    return parsed.data
  },
  recover: () => post('/mock/recover', {}),
  login: (email: string, password: string) => post('/auth/login', { email, password }),
  register: (name: string, email: string, password: string) =>
    post('/auth/register', { name, email, password }),
  logout: () => post('/auth/logout', {}),
  start: (provider: Provider) =>
    post<{ url: string }>('/auth/oauth/' + provider + '/start', {
      redirectUri: location.origin + '/auth/callback',
    }),
  callback: (code: string, state: string) => post('/auth/oauth/callback', { code, state }),
  save: async (userId: string, id: string, fields: TaskFields, version?: number) => {
    const data = await request<unknown>('/tasks/' + encodeURIComponent(id), {
      method: 'PUT',
      body: JSON.stringify(fields),
      headers: {
        'Content-Type': 'application/json',
        'X-User-Id': userId,
        ...(version ? { 'If-Match': '"' + version + '"' } : { 'If-None-Match': '*' }),
      },
    })
    const parsed = taskSchema.safeParse(data)
    if (!parsed.success || parsed.data.id !== id || parsed.data.version <= (version ?? 0))
      throw new ApiError(502, 'malformed')
    return parsed.data
  },
  remove: (userId: string, task: Task) =>
    request<void>('/tasks/' + encodeURIComponent(task.id), {
      method: 'DELETE',
      headers: { 'X-User-Id': userId, 'If-Match': '"' + task.version + '"' },
    }),
}
