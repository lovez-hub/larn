import type { Membership, Profile, Project, Task, User } from '../domain'
import { newTask } from '../domain'

export const today = '2026-12-04'
const projects: Project[] = [
  { id: 'portfolio', name: 'Портфолио', color: 'purple' },
  { id: 'studio', name: 'Студия', color: 'green' },
  { id: 'personal', name: 'Личное', color: 'orange' },
]

function task(
  id: string,
  title: string,
  projectId: string,
  priority: Task['priority'],
  date: string,
  stage: Task['stage'] = 'backlog',
  start = '',
  end = '',
  notes = '',
): Task {
  return { ...newTask(projectId, {}), id, version: 1, title, priority, date, stage, start, end, notes }
}

export const demoTasks: Task[] = [
  task(
    'focus',
    'Собрать кейс для портфолио',
    'portfolio',
    'high',
    today,
    'progress',
    '10:00',
    '11:30',
    'Собрать историю проекта и выбрать финальные экраны.',
  ),
  task('grid', 'Согласовать сетку каталога', 'studio', 'urgent', today, 'testing', '12:00', '12:30'),
  task('type', 'Подобрать шрифтовую пару', 'portfolio', 'medium', today, 'ready'),
  task('print', 'Отправить смету в печать', 'studio', 'medium', today, 'progress', '15:30', '16:00'),
  task('film', 'Забрать плёнку из проявки', 'personal', 'low', today, 'progress'),
  task('refs', 'Разобрать референсы', 'portfolio', 'low', today, 'done'),
  task('brief', 'Обсудить бриф с командой', 'studio', 'high', '2026-11-30', 'done', '10:00', '10:40'),
  task('cover', 'Выбрать обложку кейса', 'portfolio', 'medium', '2026-12-01', 'done'),
  task('scan', 'Отсканировать эскизы', 'personal', 'low', '2026-12-02', 'done'),
  task('layout', 'Проверить макеты каталога', 'studio', 'high', '2026-12-03', 'done', '11:00', '12:00'),
  task(
    'photos',
    'Снять детали для кейса',
    'portfolio',
    'medium',
    '2026-12-05',
    'backlog',
    '11:00',
    '12:00',
  ),
  task('book', 'Забрать книгу в библиотеке', 'personal', 'low', '2026-12-06'),
  task('archive', 'Собрать архив иллюстраций', 'portfolio', 'low', ''),
  task('paper', 'Выбрать бумагу для тиража', 'studio', 'medium', ''),
]

export interface Database {
  users: User[]
  profiles: Profile[]
  credentials: Record<string, { salt: string; digest: string }>
  projects: Project[]
  members: Membership[]
  tasks: Task[]
}

export function initialDatabase(): Database {
  return {
    users: [{ id: 'demo', email: 'demo@example.test' }],
    profiles: [{ userId: 'demo', name: 'Максим' }],
    credentials: {},
    projects: projects.map((project) => ({ ...project })),
    members: projects.map(({ id }) => ({
      id: 'demo-' + id,
      userId: 'demo',
      projectId: id,
      role: 'owner',
    })),
    tasks: demoTasks.map((task) => ({ ...task })),
  }
}
