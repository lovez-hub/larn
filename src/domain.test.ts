import { describe, expect, it } from 'vitest'
import {
  addDays,
  weekOf,
  calendarDay,
  filteredTasks,
  taskFields,
  taskCount,
  pageOf,
  reschedule,
  workspaceSchema,
} from './domain'
import { demoTasks, initialDatabase, today } from './mocks/fixtures'

it('validates workspace relationships before rendering', () => {
  const db = initialDatabase()
  const data = {
    user: db.users[0],
    profile: db.profiles[0],
    today,
    projects: db.projects,
    tasks: db.tasks,
  }
  expect(workspaceSchema.parse(data)).toEqual(data)
  for (const change of [
    { profile: { ...data.profile, userId: 'other' } },
    { projects: [] },
    { tasks: [db.tasks[0], db.tasks[0]] },
    { projects: [...db.projects, db.projects[0]] },
    { today: 'invalid' },
  ])
    expect(workspaceSchema.safeParse({ ...data, ...change }).success).toBe(false)
})

describe('calendar', () => {
  it('clears both times only when removing the planned date and keeps the deadline', () => {
    const draft = taskFields.parse({ ...demoTasks[0], deadline: '2026-12-10' })
    expect(reschedule(draft, '2026-12-07')).toMatchObject({
      start: '10:00',
      end: '11:30',
      date: '2026-12-07',
      deadline: '2026-12-10',
    })
    expect(reschedule(draft, '')).toMatchObject({
      start: '',
      end: '',
      date: '',
      deadline: '2026-12-10',
    })
  })
  it('uses Monday through Sunday across years', () => {
    expect(weekOf('2027-01-03')).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
    ])
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29')
  })
  it('does not allow orphan or reversed time intervals', () => {
    const draft = { ...demoTasks[0] }
    expect(taskFields.safeParse(draft).success).toBe(true)
    for (const change of [
      { date: '' },
      { date: '2026-02-29' },
      { end: '09:00' },
      { start: '' },
      { title: '   ' },
      { priority: 'bad' },
    ]) {
      expect(taskFields.safeParse({ ...draft, ...change }).success).toBe(false)
    }
  })
  it('only accepts URL dates that can display a complete week', () => {
    const today = '2026-12-04'
    for (const invalid of [null, '', '2026-02-29', '0000-01-01', '9999-12-31', '+010000-01']) {
      expect(calendarDay(invalid, today)).toBe(today)
    }
    expect(calendarDay('2028-02-29', today)).toBe('2028-02-29')
    expect(weekOf('9999-12-26').at(-1)).toBe('9999-12-26')
  })
})
describe('lists', () => {
  it('keeps the original order of ties and leaves fixtures unchanged', () => {
    expect(filteredTasks(demoTasks, 'active', 'priority', 'ru')).toHaveLength(9)
    expect(filteredTasks(demoTasks, 'active', 'priority', 'ru')[0].priority).toBe('urgent')
    expect(filteredTasks(demoTasks, 'done', 'default', 'ru')).toHaveLength(5)
    expect(demoTasks[0].priority).toBe('high')
    expect(
      filteredTasks(demoTasks, 'all', 'priority', 'ru')
        .slice(0, 9)
        .every((t) => t.stage !== 'done'),
    ).toBe(true)
  })
  it('clamps pages after deletion and for invalid URLs', () => {
    expect(pageOf(demoTasks, 20, 10).items).toHaveLength(4)
    expect(pageOf(demoTasks, NaN, 10).page).toBe(1)
    expect(pageOf([], 2, 10).page).toBe(1)
  })
  it('inflects task counts', () => {
    expect([1, 2, 5, 11, 21].map((n) => taskCount(n, 'ru'))).toEqual([
      '1 задача',
      '2 задачи',
      '5 задач',
      '11 задач',
      '21 задача',
    ])
    expect(taskCount(1, 'en')).toBe('1 task')
    expect(taskCount(0, 'en')).toBe('0 tasks')
    expect([1, 2, 5, 11, 21].map((n) => taskCount(n, 'ru', 'of'))).toEqual([
      '1 задачи',
      '2 задач',
      '5 задач',
      '11 задач',
      '21 задачи',
    ])
    expect(taskCount(2, 'ru', 'active')).toBe('2 активные задачи')
  })
})
