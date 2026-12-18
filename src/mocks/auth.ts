import { http, HttpResponse } from 'msw'
import { z } from 'zod'
import { apiUrl } from '../api'
import { providers } from '../domain'
import { createAccount, error, hash, read, signIn, transaction } from './store'

const auth = apiUrl + '/auth'
const pendingKey = 'larn.mock.oauth'
const githubEmail = 'github@example.test'
const credentials = z.object({
  email: z.email().max(254).toLowerCase(),
  password: z.string().min(8).max(128),
})
const registration = credentials.extend({ name: z.string().trim().min(1).max(60) })

export const authHandlers = [
  http.post(auth + '/register', async ({ request }) => {
    const parsed = registration.safeParse(await request.json().catch(() => null))
    if (!parsed.success) return error(400, 'invalid')
    const { name, email, password } = parsed.data
    const salt = crypto.randomUUID()
    const digest = await hash(password, salt)
    return transaction((db) => {
      if (email === githubEmail || db.users.some((u) => u.email === email))
        return error(400, 'duplicate')
      const id = crypto.randomUUID()
      db.credentials[id] = { salt, digest }
      return createAccount(db, id, email, name)
    })
  }),
  http.post(auth + '/login', async ({ request }) => {
    const parsed = credentials.safeParse(await request.json().catch(() => null))
    if (!parsed.success) return error(400, 'invalid')
    const db = read()
    const user = db.users.find((u) => u.email === parsed.data.email)
    const credential = user && db.credentials[user.id]
    if (
      !user ||
      !credential ||
      (await hash(parsed.data.password, credential.salt)) !== credential.digest
    )
      return error(401, 'credentials')
    return signIn(user.id)
  }),
  http.post(auth + '/logout', () => signIn('')),
  http.post(auth + '/oauth/:provider/start', async ({ params, request }) => {
    const provider = z.enum(providers).safeParse(params.provider)
    const body = z
      .object({ redirectUri: z.literal(location.origin + '/auth/callback') })
      .safeParse(await request.json().catch(() => null))
    if (!provider.success || !body.success) return error(400, 'invalid')
    const pending = {
      provider: provider.data,
      code: crypto.randomUUID(),
      state: crypto.randomUUID(),
      expires: Date.now() + 60000,
    }
    sessionStorage.setItem(pendingKey, JSON.stringify(pending))
    const url = new URL(body.data.redirectUri)
    url.searchParams.set('code', pending.code)
    url.searchParams.set('state', pending.state)
    return HttpResponse.json({ url: url.href })
  }),
  http.post(auth + '/oauth/callback', async ({ request }) => {
    const parsed = z
      .object({ code: z.string(), state: z.string() })
      .safeParse(await request.json().catch(() => null))
    const pending = JSON.parse(sessionStorage.getItem(pendingKey) ?? 'null')
    sessionStorage.removeItem(pendingKey)
    if (
      !parsed.success ||
      !pending ||
      pending.expires < Date.now() ||
      parsed.data.code !== pending.code ||
      parsed.data.state !== pending.state
    )
      return error(401, 'oauth')
    if (pending.provider === 'google') return signIn('demo')
    return transaction((db) =>
      db.users.some((u) => u.id === 'github')
        ? signIn('github')
        : createAccount(db, 'github', githubEmail, 'GitHub'),
    )
  }),
]
