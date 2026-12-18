import { HttpResponse } from 'msw'
import { z } from 'zod'
import { identifier, profile, project, taskSchema, user } from '../domain'
import { initialDatabase, type Database } from './fixtures'

export const dataKey = 'larn.mock.v1'
export const sessionKey = 'larn.mock.session'
export const error = (status: number, code: string) => HttpResponse.json({ code }, { status })
export const empty = () => new HttpResponse(null, { status: 204 })

const database = z
  .object({
    users: z.array(user),
    profiles: z.array(profile),
    credentials: z.record(identifier, z.object({ salt: z.string(), digest: z.string() })),
    projects: z.array(project),
    members: z.array(
      z.object({
        id: identifier,
        userId: identifier,
        projectId: identifier,
        role: z.enum(['owner', 'editor', 'viewer']),
      }),
    ),
    tasks: z.array(taskSchema),
  })
  .refine((db) => {
    const users = new Set(db.users.map((u) => u.id))
    const projects = new Set(db.projects.map((p) => p.id))
    const profiles = new Set(db.profiles.map((p) => p.userId))
    return (
      users.has('demo') &&
      users.size === db.users.length &&
      users.size === db.profiles.length &&
      db.users.every((u) => profiles.has(u.id)) &&
      projects.size === db.projects.length &&
      db.members.every((m) => users.has(m.userId) && projects.has(m.projectId)) &&
      new Set(db.tasks.map((t) => t.id)).size === db.tasks.length &&
      db.tasks.every((t) => projects.has(t.projectId))
    )
  })

function storage<T>(operation: () => T): T {
  try {
    return operation()
  } catch {
    throw error(507, 'storage')
  }
}

function decode(raw: string): Database | undefined {
  try {
    return database.safeParse(JSON.parse(raw)).data
  } catch {
    return undefined
  }
}

export function read(): Database {
  const raw = storage(() => localStorage.getItem(dataKey))
  if (raw === null) return initialDatabase()
  const data = decode(raw)
  if (!data) throw error(409, 'corrupt')
  return data
}

export const save = (data: Database) =>
  storage(() => localStorage.setItem(dataKey, JSON.stringify(data)))
export const currentUser = () => storage(() => localStorage.getItem(sessionKey) ?? 'demo')

export function recover() {
  return navigator.locks.request(dataKey, () => {
    const raw = storage(() => localStorage.getItem(dataKey))
    if (raw === null || decode(raw)) return empty()
    storage(() => localStorage.setItem(dataKey + '.backup.' + crypto.randomUUID(), raw))
    storage(() => localStorage.removeItem(sessionKey))
    storage(() => localStorage.removeItem(dataKey))
    return empty()
  })
}

export function transaction(update: (data: Database) => Response | Promise<Response>) {
  return navigator.locks.request(dataKey, () => update(read()))
}

export async function hash(password: string, salt: string) {
  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, [
    'deriveBits',
  ])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: encoder.encode(salt), hash: 'SHA-256', iterations: 210000 },
    key,
    256,
  )
  return btoa(String.fromCharCode(...new Uint8Array(bits)))
}

export function signIn(userId: string) {
  storage(() => localStorage.setItem(sessionKey, userId))
  return empty()
}

export function createAccount(db: Database, id: string, email: string, name: string) {
  db.users.push({ id, email })
  db.profiles.push({ userId: id, name })
  const projectId = crypto.randomUUID()
  db.projects.push({ id: projectId, name: 'Личное', color: 'orange' })
  db.members.push({ id: crypto.randomUUID(), userId: id, projectId, role: 'owner' })
  save(db)
  return signIn(id)
}
