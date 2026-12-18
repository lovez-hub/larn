import { HttpResponse } from 'msw'
import { initialDatabase, type Database } from './fixtures'

export const dataKey = 'larn.mock.v1'
export const sessionKey = 'larn.mock.session'
export const error = (status: number, code: string) => HttpResponse.json({ code }, { status })
export const empty = () => new HttpResponse(null, { status: 204 })

export function read(): Database {
  const raw = localStorage.getItem(dataKey)
  return raw ? JSON.parse(raw) : initialDatabase()
}

export const save = (data: Database) => localStorage.setItem(dataKey, JSON.stringify(data))
export const currentUser = () => localStorage.getItem(sessionKey) ?? 'demo'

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
  localStorage.setItem(sessionKey, userId)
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
