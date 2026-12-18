import {
  active,
  byTime,
  calendarDay,
  inWeek,
  reschedule,
  taskCount,
  weekOf,
  type Planner,
  type Task,
} from '../domain'
import { capitalize, useLang } from '../i18n'
import { useActions, useParamsState } from '../workspace'
import { Count, Heading, Icon, WeekControls, WeekRange, Empty } from '../components/UI'
import { DropZone, TaskCard } from '../components/TaskCard'
import s from './Week.module.css'

export function Week({ data }: { data: Planner }) {
  const { today, tasks, projectById } = data
  const { t, format, locale } = useLang()
  const { create, change } = useActions()
  const { params, update } = useParamsState()
  const week = weekOf(calendarDay(params.get('week'), today))
  const current = week.includes(today)
  const weekly = inWeek(tasks, week)
  const undated = tasks.filter((t) => !t.date)
  const move = (date: string) => (id: string) => {
    const task = tasks.find((t) => t.id === id)
    if (task && date !== task.date) change(task, reschedule(task, date))
  }
  function cards(items: Task[]) {
    return (
      <ul>
        {items.map((task) => (
          <TaskCard
            key={task.id}
            variant="week"
            task={task}
            today={today}
            project={projectById.get(task.projectId)!}
          />
        ))}
      </ul>
    )
  }
  return (
    <>
      <Heading
        className={s.heading}
        title={t.week}
        subtitle={
          <span role="status" aria-atomic="true">
            <span className="sr-only">
              <WeekRange week={week} year />.{' '}
            </span>
            {taskCount(weekly.length, locale) + ' ' + t.onWeek}
          </span>
        }
        defaults={{ date: current ? today : week[0] }}
      />
      <section className={s.calendar}>
        <header>
          <h2>
            <WeekRange week={week} year />
          </h2>
          <WeekControls
            day={week[0]}
            shift={(week) => update({ week })}
            reset={() => update({ week: null })}
            disabled={current}
          />
        </header>
        <div className={s.grid}>
          {week.map((date) => {
            const title = format(date, { weekday: 'long', day: 'numeric', month: 'long' })
            const items = weekly
              .filter((t) => t.date === date)
              .sort((a, b) => Number(active(b)) - Number(active(a)) || byTime(a, b))
            return (
              <DropZone
                key={date}
                heading={title}
                className={s.day}
                current={today === date}
                onMove={move(date)}
              >
                <header>
                  <h3>
                    <time dateTime={date}>
                      <span>{capitalize(format(date, { weekday: 'short' }))}</span>
                      <span>{Number(date.slice(-2))}</span>
                    </time>
                  </h3>
                  <button
                    type="button"
                    aria-label={t.addTask + ' · ' + title}
                    onClick={() => create({ date })}
                  >
                    <Icon name="plus" />
                  </button>
                </header>
                {items.length ? cards(items) : <p className={s.free}>{t.free}</p>}
              </DropZone>
            )
          })}
        </div>
      </section>
      <DropZone heading={t.undated} className={s.undated} onMove={move('')}>
        <header>
          <h2>
            <Icon name="inbox" />
            {t.undated} <Count value={undated.length} />
          </h2>
          <button type="button" onClick={() => create()}>
            <Icon name="plus" />
            {t.add}
          </button>
        </header>
        {undated.length ? cards(undated) : <Empty />}
      </DropZone>
    </>
  )
}
