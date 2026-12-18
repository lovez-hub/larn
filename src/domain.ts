import { z } from 'zod'

export type Locale = 'ru' | 'en'
export const stages = ['backlog', 'progress', 'ready', 'testing', 'done'] as const
export const priorities = ['urgent', 'high', 'medium', 'low', 'none'] as const
export const filters = ['all', 'active', 'done'] as const
export const sorts = ['default', 'priority', 'name'] as const
export const providers = ['google', 'github'] as const
export type Stage = (typeof stages)[number]
export type Priority = (typeof priorities)[number]
export type Filter = (typeof filters)[number]
export type Sort = (typeof sorts)[number]
export type Provider = (typeof providers)[number]

export const identifier = z.string().regex(/^[a-zA-Z0-9-]{1,64}$/)
export const user = z.object({ id: identifier, email: z.email().max(254) })
export const profile = z.object({ userId: identifier, name: z.string().trim().min(1).max(60) })
export const project = z.object({
  id: identifier,
  name: z.string().trim().min(1),
  color: z.enum(['purple', 'green', 'orange']),
})

export type User = z.infer<typeof user>
export type Profile = z.infer<typeof profile>
export type Project = z.infer<typeof project>
export interface Membership {
  id: string
  userId: string
  projectId: string
  role: 'owner' | 'editor' | 'viewer'
}

// The planner shows complete Monday–Sunday weeks with four-digit years.
export const calendarRange = { min: '0001-01-01', max: '9999-12-26' } as const
const plannerDay = z.iso.date().refine((day) => day >= calendarRange.min && day <= calendarRange.max)
const date = z.union([z.literal(''), plannerDay])
const time = z.union([z.literal(''), z.iso.time({ precision: -1 })])

export const taskFields = z
  .object({
    title: z.string().trim().min(1).max(120),
    projectId: identifier,
    priority: z.enum(priorities),
    stage: z.enum(stages),
    date,
    start: time,
    end: time,
    deadline: date,
    notes: z.string().max(2000),
  })
  .refine((t) => (!t.start && !t.end) || Boolean(t.date && t.start && t.end && t.start < t.end), {
    path: ['end'],
  })

export type TaskFields = z.infer<typeof taskFields>
export const taskSchema = taskFields.safeExtend({ id: identifier, version: z.int().positive() })
export type Task = z.infer<typeof taskSchema>
export const workspaceSchema = z
  .object({
    user,
    profile,
    projects: z.array(project),
    tasks: z.array(taskSchema),
    today: plannerDay,
  })
  .refine(({ user, profile, projects, tasks }) => {
    const projectIds = new Set(projects.map((p) => p.id))
    return (
      user.id === profile.userId &&
      projectIds.size === projects.length &&
      new Set(tasks.map((t) => t.id)).size === tasks.length &&
      tasks.every((t) => projectIds.has(t.projectId))
    )
  })
export type Workspace = z.infer<typeof workspaceSchema>
export type ProjectIndex = ReadonlyMap<string, Project>
export type Planner = Workspace & { projectById: ProjectIndex }

export function indexWorkspace(data: Workspace): Planner {
  return { ...data, projectById: new Map(data.projects.map((project) => [project.id, project])) }
}

export type CreateDefaults = Partial<Pick<TaskFields, 'date' | 'projectId' | 'stage'>>
export type EditorState = { taskId: string } | { defaults: CreateDefaults }
export const pageSize = 15

export function newTask(projectId: string, defaults: CreateDefaults): TaskFields {
  return {
    title: '',
    projectId,
    date: '',
    start: '',
    end: '',
    deadline: '',
    notes: '',
    priority: 'medium',
    stage: 'backlog',
    ...defaults,
  }
}

export function reschedule(task: TaskFields, date: string): TaskFields {
  return { ...task, date, start: date ? task.start : '', end: date ? task.end : '' }
}

export function addDays(day: string, days: number) {
  const d = new Date(day + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

export function calendarDay(value: string | null, fallback: string) {
  const parsed = plannerDay.safeParse(value)
  return parsed.success ? parsed.data : fallback
}

export function weekOf(day: string) {
  const weekday = (new Date(day + 'T12:00:00Z').getUTCDay() + 6) % 7
  return Array.from({ length: 7 }, (_, i) => addDays(day, i - weekday))
}

export const inWeek = (tasks: Task[], week: string[]) => tasks.filter((t) => week.includes(t.date))
export const active = (task: Task) => task.stage !== 'done'
export const byTime = (a: Task, b: Task) => (a.start || '24:00').localeCompare(b.start || '24:00')
export const byPriority = (a: Task, b: Task) =>
  priorities.indexOf(a.priority) - priorities.indexOf(b.priority)

export function filteredTasks(tasks: Task[], filter: Filter, sort: Sort, locale: Locale) {
  return tasks
    .filter((t) => filter === 'all' || (filter === 'active' ? active(t) : !active(t)))
    .sort((a, b) => {
      if (sort === 'name') return a.title.localeCompare(b.title, locale)
      const byCompletion = Number(active(b)) - Number(active(a))
      return byCompletion || (sort === 'priority' ? byPriority(a, b) : 0)
    })
}

export function pageOf<T>(all: T[], request: number, limit: number) {
  const total = Math.max(1, Math.ceil(all.length / limit))
  const page = Number.isSafeInteger(request) && request > 0 ? Math.min(request, total) : 1
  return { page, total, items: all.slice((page - 1) * limit, page * limit) }
}

const pluralRules = { ru: new Intl.PluralRules('ru'), en: new Intl.PluralRules('en') }
export function taskCount(n: number, locale: Locale, context: 'total' | 'active' | 'of' = 'total') {
  const form = pluralRules[locale].select(n)
  const activeOnly = context === 'active'
  if (locale === 'en')
    return [n, activeOnly ? 'active' : '', form === 'one' ? 'task' : 'tasks']
      .filter((v) => v !== '')
      .join(' ')
  if (context === 'of') return n + ' ' + (form === 'one' ? 'задачи' : 'задач')
  const words = activeOnly
    ? ['активная задача', 'активные задачи', 'активных задач']
    : ['задача', 'задачи', 'задач']
  return n + ' ' + words[form === 'one' ? 0 : form === 'few' ? 1 : 2]
}
