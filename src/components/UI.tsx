import { Button, Menu } from '@mantine/core'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  addDays,
  calendarDay,
  priorities,
  stages,
  type CreateDefaults,
  type Project,
  type Task,
  type Stage,
  type Priority,
} from '../domain'
import { useLang } from '../i18n'
import { useActions, useParamsState } from '../workspace'
import icons from '../assets/icons.svg?no-inline'
import s from './UI.module.css'

type IconName =
  | 'board'
  | 'overview'
  | 'plus'
  | 'sun'
  | 'list'
  | 'calendar'
  | 'inbox'
  | 'space'
  | 'search'
  | 'menu'
  | 'x'
  | 'check'
  | 'focus'
  | 'clock'
  | 'arrow-up-right'
  | 'chevron-left'
  | 'chevron-right'
  | 'sort'
  | 'chart'
  | `stage-${Stage}`
export function Icon({ name, className = '' }: { name: IconName; className?: string }) {
  return (
    <svg className={s.icon + ' ' + className} aria-hidden="true" focusable="false">
      <use href={icons + '#' + name} />
    </svg>
  )
}

export function Brand() {
  const { t } = useLang()
  return (
    <Link className={s.brand} to="/" aria-label={'Larn · ' + t.home}>
      <img src="/brand.svg" alt="" />
      Larn
    </Link>
  )
}

export function LanguageButton() {
  const { locale, switchLanguage, t } = useLang()
  return (
    <button
      type="button"
      className={s.language}
      aria-label={t.language}
      title={t.language}
      onClick={switchLanguage}
    >
      {locale === 'ru' ? 'EN' : 'RU'}
    </button>
  )
}

export function Heading({
  title,
  subtitle,
  className = '',
  defaults,
}: {
  title: string
  subtitle?: ReactNode
  className?: string
  defaults?: CreateDefaults
}) {
  const { t } = useLang()
  const { create } = useActions()
  return (
    <header className={s.heading + ' ' + className}>
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      <Button className={s.primary} aria-label={t.newTask} onClick={() => create(defaults)}>
        <span className={s.btnContent}>
          <Icon name="plus" />
          <span>{t.newTask}</span>
        </span>
      </Button>
    </header>
  )
}

export function Count({ value }: { value: number }) {
  return <span className={s.count}>{value}</span>
}
export function ProjectTag({ project }: { project: Project }) {
  return (
    <span className={s.tag} data-color={project.color}>
      {project.name}
    </span>
  )
}
export function PriorityIcon({
  priority,
  decorative = false,
}: {
  priority: Priority
  decorative?: boolean
}) {
  const { t } = useLang()
  return (
    <span
      className={s.priority}
      data-priority={priority}
      role={decorative ? undefined : 'img'}
      aria-hidden={decorative || undefined}
      aria-label={decorative ? undefined : t.priorities[priority]}
      title={decorative ? undefined : t.priorities[priority]}
    >
      {priority === 'urgent' ? (
        '!'
      ) : priority === 'none' ? (
        '···'
      ) : (
        <>
          <i />
          <i />
          <i />
        </>
      )}
    </span>
  )
}

export function StageIcon({ stage }: { stage: Stage }) {
  return <Icon name={('stage-' + stage) as `stage-${Stage}`} className={s[stage]} />
}

export function TaskMenu({ task, field }: { task: Task; field: 'priority' | 'stage' }) {
  const { change, busy } = useActions()
  const { t } = useLang()
  const values = field === 'priority' ? priorities : stages
  const label = (v: Priority | Stage) =>
    field === 'priority' ? t.priorities[v as Priority] : t.stages[v as Stage]
  const icon = (v: Priority | Stage) =>
    field === 'priority' ? (
      <PriorityIcon priority={v as Priority} decorative />
    ) : (
      <StageIcon stage={v as Stage} />
    )
  return (
    <Menu position="bottom-start" width="var(--s178)">
      <Menu.Target>
        <button
          type="button"
          disabled={busy}
          className={s.tool}
          aria-label={t[field] + ' · ' + task.title + ' · ' + label(task[field])}
        >
          {icon(task[field])}
          {field === 'stage' && <Icon name="chevron-right" className={s.stageArrow} />}
        </button>
      </Menu.Target>
      <Menu.Dropdown data-kind="choice">
        {values.map((v) => (
          <Menu.Item
            key={v}
            data-current={v === task[field]}
            leftSection={icon(v)}
            rightSection={v === task[field] ? <Icon name="check" /> : null}
            onClick={() => {
              if (v !== task[field]) change(task, { [field]: v })
            }}
          >
            {label(v)}
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  )
}

export function TaskDate({ date, today }: { date: string; today?: string }) {
  const { t, format } = useLang()
  return date ? (
    <time dateTime={date} data-today={date === today}>
      {date === today ? t.today : format(date, { day: 'numeric', month: 'short' })}
    </time>
  ) : (
    <span>{t.undated}</span>
  )
}

export function TimeRange({ task }: { task: Task }) {
  return (
    <>
      <time dateTime={task.date + 'T' + task.start}>{task.start}</time>–
      <time dateTime={task.date + 'T' + task.end}>{task.end}</time>
    </>
  )
}

export function WeekRange({ week, year = false }: { week: string[]; year?: boolean }) {
  const { format, locale } = useLang()
  const first = week[0],
    last = week[6]
  const sameYear = first.slice(0, 4) === last.slice(0, 4)
  const compact = year && first.slice(0, 7) === last.slice(0, 7)
  const label = (day: string) => format(day, { day: 'numeric', month: 'long' })
  const start = compact && locale === 'ru' ? Number(first.slice(-2)) : label(first)
  const end = compact && locale === 'en' ? Number(last.slice(-2)) : label(last)
  return (
    <>
      <time dateTime={first}>
        {start}
        {!sameYear && ' ' + first.slice(0, 4)}
      </time>
      {compact ? '–' : year ? ' – ' : ' — '}
      <time dateTime={last}>
        {end}
        {!sameYear && ' ' + last.slice(0, 4)}
      </time>
      {year && sameYear && (
        <small>
          {' '}
          <time dateTime={last.slice(0, 4)}>{last.slice(0, 4)}</time>
        </small>
      )}
    </>
  )
}

export function WeekControls({
  day,
  shift,
  reset,
  disabled,
}: {
  day: string
  shift: (date: string) => void
  reset?: () => void
  disabled?: boolean
}) {
  const { t } = useLang()
  const previous = calendarDay(addDays(day, -7), '')
  const next = calendarDay(addDays(day, 7), '')
  return (
    <div className={s.controls}>
      {reset && (
        <button type="button" disabled={disabled} onClick={reset}>
          {t.thisWeek}
        </button>
      )}
      <div>
        <button
          type="button"
          className={s.tool}
          aria-label={t.previousWeek}
          disabled={!previous}
          onClick={() => shift(previous)}
        >
          <Icon name="chevron-left" />
        </button>
        <button
          type="button"
          className={s.tool}
          aria-label={t.nextWeek}
          disabled={!next}
          onClick={() => shift(next)}
        >
          <Icon name="chevron-right" />
        </button>
      </div>
    </div>
  )
}

export function Empty({ message }: { message?: string }) {
  const { t } = useLang()
  return (
    <p className={s.empty} role="status">
      {message ?? t.empty}
    </p>
  )
}
export function Pager({
  page,
  total,
  param,
}: {
  page: number
  total: number
  param: 'page' | 'results'
}) {
  const { t } = useLang()
  const { pageLink } = useParamsState()
  if (total < 2) return null
  function arrow(number: number, label: string, icon: 'chevron-left' | 'chevron-right') {
    if (number < 1 || number > total)
      return (
        <span className={s.tool} aria-hidden="true">
          <Icon name={icon} />
        </span>
      )
    return (
      <Link className={s.tool} aria-label={label} {...pageLink(param, number)}>
        <Icon name={icon} />
      </Link>
    )
  }
  return (
    <nav className={s.pager} aria-label={t.pages}>
      {arrow(page - 1, t.previous, 'chevron-left')}
      <span aria-live="polite">
        {page} / {total}
      </span>
      {arrow(page + 1, t.next, 'chevron-right')}
    </nav>
  )
}

export function NotFound() {
  const { t } = useLang()
  return (
    <main className={s.fallback}>
      <title>404 · Larn</title>
      <p>404</p>
      <h1>{t.notFound}</h1>
      <Link to="/">{t.home}</Link>
    </main>
  )
}
