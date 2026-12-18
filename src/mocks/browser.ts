import { delay, http, HttpResponse, ws } from 'msw'
import { setupWorker } from 'msw/browser'
import { apiUrl, wsUrl } from '../api'
import { identifier, taskFields, type Workspace } from '../domain'
import { authHandlers } from './auth'
import { today, type Database } from './fixtures'
import {
  currentUser,
  dataKey,
  empty,
  error,
  read,
  recover,
  save,
  sessionKey,
  transaction,
} from './store'

const events = ws.link(wsUrl)
const changes = new EventTarget()

const socket = events.addEventListener('connection', ({ client }) => {
  const userId = currentUser()
  if (!userId) {
    client.close(4001, 'Unauthorized')
    return
  }
  const notify = () => client.send(JSON.stringify({ type: 'workspace.changed' }))
  const sync = (event: StorageEvent) => {
    if (event.key === sessionKey || event.key === null) {
      client.send(JSON.stringify({ type: 'session.changed' }))
    } else if (event.key === dataKey) notify()
  }
  changes.addEventListener('updated', notify)
  window.addEventListener('storage', sync)
  client.addEventListener('close', () => {
    changes.removeEventListener('updated', notify)
    window.removeEventListener('storage', sync)
  })
})

const workspace = http.get(apiUrl + '/workspace', async () => {
  await delay(120)
  if (sessionStorage.getItem('larn.mock.failOnce') === '1') {
    sessionStorage.removeItem('larn.mock.failOnce')
    return error(503, 'network')
  }
  const db = read()
  const user = db.users.find((u) => u.id === currentUser())
  const profile = db.profiles.find((p) => p.userId === user?.id)
  if (!user || !profile) return error(401, 'unauthorized')
  const ids = new Set(db.members.filter((m) => m.userId === user.id).map((m) => m.projectId))
  return HttpResponse.json({
    user,
    profile,
    today,
    projects: db.projects.filter((p) => ids.has(p.id)),
    tasks: db.tasks.filter((t) => ids.has(t.projectId)),
  } satisfies Workspace)
})

function persist(db: Database) {
  save(db)
  changes.dispatchEvent(new Event('updated'))
}

async function changeTask(request: Request, id: string) {
  const deleting = request.method === 'DELETE'
  const body = deleting ? null : await request.json().catch(() => null)
  return transaction((db) => {
    const userId = currentUser()
    if (!userId || !db.users.some((u) => u.id === userId)) return error(401, 'unauthorized')
    if (request.headers.get('X-User-Id') !== userId) return error(403, 'forbidden')
    const canWrite = (projectId: string) =>
      db.members.some((m) => m.userId === userId && m.projectId === projectId && m.role !== 'viewer')
    const previous = db.tasks.find((t) => t.id === id)
    if (previous && !canWrite(previous.projectId)) return error(403, 'forbidden')
    const creating = !deleting && request.headers.get('If-None-Match') === '*'
    if (!creating && !previous) return error(404, 'missing')
    const matches = previous && request.headers.get('If-Match') === '"' + previous.version + '"'
    if (deleting) {
      if (!matches) return error(409, 'conflict')
      db.tasks = db.tasks.filter((t) => t.id !== id)
      persist(db)
      return empty()
    }
    const parsed = taskFields.safeParse(body)
    if (!parsed.success || !identifier.safeParse(id).success) return error(400, 'invalid')
    if (!canWrite(parsed.data.projectId)) return error(403, 'forbidden')
    if (previous && (creating || !matches)) {
      // Replaying the same PUT after a lost response must not duplicate a task.
      const replay = creating
        ? previous.version === 1
        : request.headers.get('If-Match') === '"' + (previous.version - 1) + '"'
      if (replay && JSON.stringify(taskFields.parse(previous)) === JSON.stringify(parsed.data))
        return HttpResponse.json(previous)
      return error(409, 'conflict')
    }
    const next = { ...parsed.data, id, version: (previous?.version ?? 0) + 1 }
    if (previous) db.tasks = db.tasks.map((task) => (task.id === id ? next : task))
    else db.tasks.push(next)
    persist(db)
    return HttpResponse.json(next, { status: previous ? 200 : 201 })
  })
}

const tasks = apiUrl + '/tasks/:id'
const worker = setupWorker(
  ...authHandlers,
  http.post(apiUrl + '/mock/recover', recover),
  workspace,
  socket,
  http.put(tasks, ({ request, params }) => changeTask(request, String(params.id))),
  http.delete(tasks, ({ request, params }) => changeTask(request, String(params.id))),
  http.all(apiUrl + '/*', () => error(404, 'missing')),
)
export const startMocks = () => worker.start({ onUnhandledRequest: 'bypass', quiet: true })
