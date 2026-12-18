import { useState } from 'react'
import { Link } from 'react-router-dom'
import { active, byTime, inWeek, priorities, weekOf, type Priority, type Planner } from '../domain'
import { useLang } from '../i18n'
import { useActions } from '../workspace'
import { Count, Heading, Icon, ProjectTag, TaskDate, TaskMenu, WeekRange, Empty } from '../components/UI'
import s from './Overview.module.css'

export function Overview({ data }: { data: Planner }) {
  const { today, tasks, projectById } = data
  const { t } = useLang()
  const { edit } = useActions()
  const [folded, setFolded] = useState<Priority[]>([])
  const week = weekOf(today)
  const weekly = inWeek(tasks, week)
  const remaining = weekly.filter(active).length
  const metrics = { planned: weekly.length, finished: weekly.length - remaining, remaining }
  const open = tasks.filter(active).sort((a, b) => {
    if (a.date === b.date) return byTime(a, b)
    if (!a.date || !b.date) return a.date ? -1 : 1
    return a.date.localeCompare(b.date)
  })
  return (
    <>
      <Heading title={t.overview} className={s.heading} />
      <section className={s.summary}>
        <header>
          <h2>{t.thisWeek}</h2>
          <p>
            <WeekRange week={week} />
          </p>
          <Link to="/week">
            {t.plannerLink}
            <Icon name="arrow-up-right" />
          </Link>
        </header>
        <dl>
          {(['planned', 'finished', 'remaining'] as const).map((key) => (
            <div key={key}>
              <dt>{t[key]}</dt>
              <dd>{metrics[key]}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section className={s.queue}>
        <header>
          <h2>
            {t.queue} <Count value={open.length} />
          </h2>
          <Link to="/tasks">
            {t.allTasks}
            <Icon name="arrow-up-right" />
          </Link>
        </header>
        {priorities.map((priority) => {
          const items = open.filter((task) => task.priority === priority)
          const collapsed = folded.includes(priority)
          return (
            <section key={priority}>
              <h3>
                <button
                  type="button"
                  aria-expanded={!collapsed}
                  onClick={() =>
                    setFolded(collapsed ? folded.filter((p) => p !== priority) : [...folded, priority])
                  }
                >
                  <Icon name="chevron-right" />
                  {t.groups[priority]}
                  <span>{items.length}</span>
                </button>
              </h3>
              {!collapsed &&
                (items.length ? (
                  <ul>
                    {items.map((task) => (
                      <li key={task.id}>
                        <TaskMenu task={task} field="priority" />
                        <button type="button" className={s.row} onClick={() => edit(task)}>
                          <span>{task.title}</span>
                          <ProjectTag project={projectById.get(task.projectId)!} />
                          <span>
                            <TaskDate today={today} date={task.date} />
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Empty message={t.noGroup} />
                ))}
            </section>
          )
        })}
      </section>
    </>
  )
}
