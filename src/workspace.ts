import { createContext, useContext, useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { wsUrl } from './api'
import type { CreateDefaults, EditorState, Task, TaskFields } from './domain'

export const workspaceKey = ['workspace'] as const

export interface Actions {
  edit: (task: Task) => void
  create: (defaults?: CreateDefaults) => void
  change: (task: Task, changes: Partial<TaskFields>) => void
  busy: boolean
}
export const ActionContext = createContext<Actions | null>(null)
export const useActions = () => useContext(ActionContext)!

type Changes = Record<string, string | number | null>
interface DialogHistory {
  steps?: number
  editor?: EditorState
  owner?: string
}

export function useParamsState() {
  const [params, setParams] = useSearchParams()
  const { state, pathname } = useLocation()
  const steps = (state as DialogHistory | null)?.steps
  function withChanges(changes: Changes) {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(changes)) {
      if (value === null) next.delete(key)
      else next.set(key, String(value))
    }
    return next
  }
  function update(changes: Changes, replace = false, history?: DialogHistory) {
    setParams(withChanges(changes), {
      replace,
      preventScrollReset: true,
      state: history ?? (replace ? state : null),
    })
  }
  function pageLink(key: 'page' | 'results', number: number) {
    const search = withChanges({ [key]: number > 1 ? number : null }).toString()
    return {
      to: { pathname, search },
      state: key === 'results' && steps ? { steps: steps + 1 } : null,
      preventScrollReset: true,
    }
  }
  return { params, update, pageLink }
}

// Only entries opened inside the app have a known return point. Direct links
// close in place so that Escape never sends the user to an unrelated page.
export function useDialogs(userId: string) {
  const { params, update } = useParamsState()
  const location = useLocation()
  const navigate = useNavigate()
  const history = location.state as DialogHistory | null
  const searchOpen = params.has('q')
  const editor = !searchOpen && history?.owner === userId ? history.editor : undefined
  const clearSearch = { q: null, results: null }
  function openSearch() {
    if (!editor && !searchOpen) update({ q: '', results: null }, false, { steps: 1 })
  }
  function openEditor(target: EditorState) {
    const steps = searchOpen ? (history?.steps ? history.steps + 1 : undefined) : 1
    update(clearSearch, false, { editor: target, owner: userId, steps })
  }
  function close() {
    if (history?.steps) navigate(-history.steps)
    else update(clearSearch, true, {})
  }
  return { searchOpen, editor, openSearch, openEditor, close, key: location.key }
}

export function useLiveWorkspace() {
  const client = useQueryClient()
  const [offline, setOffline] = useState(false)
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    let stopped = false
    let timer: number
    let retry = 500
    const workspace = { queryKey: workspaceKey }
    let update = 0
    async function refresh() {
      const request = ++update
      const previous = client.getQueryState(workspaceKey)?.dataUpdateCount ?? 0
      setRevision(0)
      await client.invalidateQueries(workspace)
      const current = client.getQueryState(workspaceKey)
      // Invalidating a paused or failed query may resolve without delivering new data.
      if (
        !stopped &&
        request === update &&
        current?.status === 'success' &&
        current.dataUpdateCount > previous
      ) {
        setRevision(current.dataUpdateCount)
      }
    }
    function resetSession() {
      stopped = true
      void client.resetQueries(workspace)
    }
    function connect() {
      const socket = new WebSocket(wsUrl)
      socket.onopen = () => {
        if (stopped) return
        setOffline(false)
        retry = 500
        void client.invalidateQueries(workspace)
      }
      socket.onmessage = (event) => {
        if (stopped || typeof event.data !== 'string') return
        try {
          const type = JSON.parse(event.data)?.type
          if (type === 'session.changed') resetSession()
          else if (type === 'workspace.changed') void refresh()
        } catch {
          /* Ignore unknown event frames. */
        }
      }
      socket.onclose = (event) => {
        if (stopped) return
        if (event.code === 4001) {
          resetSession()
          return
        }
        setOffline(true)
        timer = window.setTimeout(() => {
          disconnect = connect()
        }, retry)
        retry = Math.min(retry * 2, 15000)
      }
      return () => socket.close()
    }
    let disconnect = connect()
    return () => {
      stopped = true
      clearTimeout(timer)
      disconnect()
    }
  }, [client])
  return { offline, revision }
}
