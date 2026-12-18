import { Menu } from '@mantine/core'
import type { Task, Project, ProjectIndex, CreateDefaults } from '../domain'
import { active, filteredTasks, filters, pageOf, pageSize, sorts } from '../domain'
import { useLang } from '../i18n'
import { useActions, useParamsState } from '../workspace'
import { Count, Empty, Icon, Pager, PriorityIcon, ProjectTag, TaskDate } from './UI'
import s from './TaskList.module.css'

interface ListProps {
  tasks: Task[]
  projectById: ProjectIndex
  defaults?: CreateDefaults
}

function TaskRow({ task, project, daily }: { task: Task; project: Project; daily: boolean }) {
  const { t } = useLang()
  const { edit, change, busy } = useActions()
  const done = !active(task)
  return (
    <li className={s.row} data-done={done}>
      <label className={s.toggle}>
        <input
          type="checkbox"
          checked={done}
          disabled={busy}
          onChange={() => change(task, { stage: done ? 'backlog' : 'done' })}
          aria-label={t.complete + ' · ' + task.title}
        />
        <Icon name="check" />
      </label>
      <button className={s.open} type="button" onClick={() => edit(task)}>
        <span className={s.title}>{task.title}</span>
        <ProjectTag project={project} />
        {!daily && (
          <span className={s.date}>
            <TaskDate date={task.date} />
          </span>
        )}
        <PriorityIcon priority={task.priority} />
      </button>
    </li>
  )
}

export function TaskList({ tasks, projectById, defaults }: ListProps) {
  const { locale, t } = useLang()
  const { create } = useActions()
  const { params, update } = useParamsState()
  const filter = filters.find((v) => v === params.get('filter')) ?? 'all'
  const sort = sorts.find((v) => v === params.get('sort')) ?? 'default'
  const filtered = filteredTasks(tasks, filter, sort, locale)
  const { items, page, total } = pageOf(filtered, Number(params.get('page')), pageSize)
  const daily = Boolean(defaults?.date)
  return (
    <section className={s.section}>
      <header>
        <h2>
          {daily ? t.daily : t.listTitle} <Count value={tasks.length} />
        </h2>
        <Menu position="bottom-end" width="var(--s175)" offset={0}>
          <Menu.Target>
            <button type="button" className={s.sort}>
              <Icon name="sort" />
              {t.sorting}
            </button>
          </Menu.Target>
          <Menu.Dropdown data-kind="sort">
            {sorts.map((value) => (
              <Menu.Item
                key={value}
                onClick={() => update({ sort: value === 'default' ? null : value, page: null })}
                rightSection={sort === value ? <Icon name="check" /> : null}
              >
                {t.sorts[value]}
              </Menu.Item>
            ))}
          </Menu.Dropdown>
        </Menu>
      </header>
      <div className={s.tabs}>
        {filters.map((value) => (
          <button
            type="button"
            key={value}
            aria-pressed={value === filter}
            onClick={() => update({ filter: value === 'all' ? null : value, page: null })}
          >
            {t.filters[value]}
          </button>
        ))}
      </div>
      {items.length ? (
        <ul>
          {items.map((task) => (
            <TaskRow
              key={task.id}
              task={task}
              project={projectById.get(task.projectId)!}
              daily={daily}
            />
          ))}
        </ul>
      ) : (
        <Empty />
      )}
      <footer>
        <button className={s.add} type="button" onClick={() => create(defaults)}>
          <Icon name="plus" />
          {t.addTask}
        </button>
        <Pager page={page} total={total} param="page" />
      </footer>
    </section>
  )
}
