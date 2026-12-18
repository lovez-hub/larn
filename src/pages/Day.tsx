import { Link } from 'react-router-dom'
import {
  active,
  byPriority,
  byTime,
  calendarDay,
  inWeek,
  taskCount,
  weekOf,
  type Project,
  type Task,
  type Planner,
} from '../domain'
import { capitalize, useLang } from '../i18n'
import { useActions, useParamsState } from '../workspace'
import { Empty, Heading, Icon, TimeRange, WeekControls } from '../components/UI'
import { TaskList } from '../components/TaskList'
import s from './Day.module.css'

function Focus({ task, project }: { task: Task; project: Project }) {
  const { t } = useLang()
  const { edit } = useActions()
  return (
    <button type="button" className={s.focus} onClick={() => edit(task)}>
      <span className={s.kicker}>
        <Icon name="focus" />
        {t.focus}
      </span>
      <span className={s.title}>{task.title}</span>
      <span className={s.meta}>
        <span data-color={project.color}>{project.name}</span>
        {task.start && (
          <span>
            <Icon name="clock" />
            <TimeRange task={task} />
          </span>
        )}
      </span>
      <span className={s.arrow}>
        <Icon name="arrow-up-right" />
      </span>
    </button>
  )
}

function Schedule({ today, projectById, tasks }: Planner) {
  const { t, format, locale } = useLang()
  // Include a day so the Russian month uses the correct grammatical case.
  const monthFormat = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', timeZone: 'UTC' })
  const monthOf = (date: string) =>
    monthFormat.formatToParts(new Date(date)).find((part) => part.type === 'month')?.value
  const { edit } = useActions()
  const { params, update } = useParamsState()
  const selected = calendarDay(params.get('date'), today)
  const week = weekOf(selected)
  const events = tasks.filter((task) => task.date === selected && task.start).sort(byTime)
  const select = (date: string) => update({ date: date === today ? null : date })
  return (
    <section className={s.agenda}>
      <header>
        <div>
          <h2>{t.schedule}</h2>
          <time dateTime={selected.slice(0, 7)}>
            {capitalize(format(selected, { month: 'long' }))} {selected.slice(0, 4)}
          </time>
        </div>
        <WeekControls day={selected} shift={select} />
      </header>
      <ol className={s.days}>
        {week.map((date) => (
          <li key={date}>
            <button type="button" onClick={() => select(date)} aria-pressed={selected === date}>
              <span>{capitalize(format(date, { weekday: 'short' }))}</span>{' '}
              <time dateTime={date}>
                {Number(date.slice(-2))}
                <span className="sr-only">
                  {' '}
                  {monthOf(date)} {date.slice(0, 4)}
                </span>
              </time>
            </button>
          </li>
        ))}
      </ol>
      {events.length ? (
        <ol className={s.events}>
          {events.map((task) => (
            <li key={task.id}>
              <time dateTime={selected + 'T' + task.start}>{task.start}</time>
              <button
                type="button"
                data-color={projectById.get(task.projectId)?.color}
                onClick={() => edit(task)}
              >
                {task.title}
                <span>
                  <Icon name="clock" />
                  <TimeRange task={task} />
                </span>
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <Empty message={t.noEvents} />
      )}
      <Link to={'/week?week=' + week[0]}>
        {t.scheduleLink}
        <Icon name="arrow-up-right" />
      </Link>
    </section>
  )
}

export function Day({ data }: { data: Planner }) {
  const { t, format, locale } = useLang()
  const { today, tasks, projectById } = data
  const day = tasks.filter((task) => task.date === today)
  const open = day.filter(active)
  const focus = open.filter((task) => task.start).sort(byTime)[0] ?? open.sort(byPriority)[0]
  const weekly = inWeek(tasks, weekOf(today))
  const done = weekly.length - weekly.filter(active).length
  const progress = t.doneOf
    .replace('{done}', String(done))
    .replace('{total}', taskCount(weekly.length, locale, 'of'))
  return (
    <>
      <Heading
        title={t.day}
        subtitle={
          <time dateTime={today}>
            {capitalize(format(today, { weekday: 'long', day: 'numeric', month: 'long' }))}
          </time>
        }
        defaults={{ date: today }}
      />
      <div className={s.columns}>
        <div className={s.today}>
          {focus && <Focus task={focus} project={projectById.get(focus.projectId)!} />}
          <TaskList tasks={day} projectById={projectById} defaults={{ date: today }} />
        </div>
        <aside className={s.side} aria-label={t.schedule}>
          <Schedule {...data} />
          <section className={s.progress}>
            <h2>
              {t.progress} <Icon name="chart" />
            </h2>
            <label htmlFor="progress">{progress}</label>
            <progress id="progress" max={weekly.length || 1} value={done} />
          </section>
        </aside>
      </div>
    </>
  )
}
