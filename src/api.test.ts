import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { demoTasks } from './mocks/fixtures'
import { taskFields } from './domain'

const task = demoTasks[0]
const fields = taskFields.parse(task)

beforeEach(() => {
  vi.stubGlobal('location', new URL('http://localhost'))
})

afterEach(() => vi.unstubAllGlobals())

it.each([
  ['wrong id', { ...task, id: 'another', version: 2 }],
  ['unchanged version', task],
  ['missing fields', { id: task.id, version: 2 }],
])('rejects a successful save response with %s', async (_, result) => {
  const { api } = await import('./api')
  vi.stubGlobal('fetch', async () => Response.json(result))
  await expect(api.save('demo', task.id, fields, 1)).rejects.toMatchObject({ code: 'malformed' })
})

it('rejects a non-JSON acknowledgement', async () => {
  const { api } = await import('./api')
  vi.stubGlobal('fetch', async () => new Response('bad json'))
  await expect(api.save('demo', task.id, fields, 1)).rejects.toMatchObject({ code: 'malformed' })
})

it('accepts a new revision and a deletion with no content', async () => {
  const { api } = await import('./api')
  const next = { ...task, version: 2 }
  vi.stubGlobal('fetch', async () => Response.json(next))
  await expect(api.save('demo', task.id, fields, 1)).resolves.toEqual(next)
  vi.stubGlobal('fetch', async () => new Response(null, { status: 204 }))
  await expect(api.remove('demo', next)).resolves.toBeUndefined()
})

it('rejects a deletion without the expected status', async () => {
  const { api } = await import('./api')
  vi.stubGlobal('fetch', async () => Response.json({}))
  await expect(api.remove('demo', task)).rejects.toMatchObject({ code: 'malformed' })
})
