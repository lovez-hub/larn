import { active, stages, taskCount, type Task, type Project, type Planner } from '../domain'
import { useLang } from '../i18n'
import { useActions, useParamsState } from '../workspace'
import { Heading, Icon, StageIcon } from '../components/UI'
import { DropZone, TaskCard } from '../components/TaskCard'
import { TaskList } from '../components/TaskList'
import s from './Tasks.module.css'

function Board({ tasks, project, today }: { tasks: Task[]; project: Project; today: string }) {
  const { t } = useLang()
  const { change, create } = useActions()
  return (
    <section className={s.board} aria-label={t.boardLabel} tabIndex={0}>
      {stages.map((stage) => {
        const items = tasks.filter((task) => task.stage === stage)
        const add = () => create({ projectId: project.id, stage })
        return (
          <DropZone
            key={stage}
            className={s.lane}
            heading={t.stages[stage]}
            onMove={(id) => {
              const task = tasks.find((task) => task.id === id)
              if (task && task.stage !== stage) change(task, { stage })
            }}
          >
            <header>
              <h2>
                <StageIcon stage={stage} />
                {t.stages[stage]} <span>{items.length}</span>
              </h2>
              <button type="button" onClick={add} aria-label={t.addTask + ' · ' + t.stages[stage]}>
                <Icon name="plus" />
              </button>
            </header>
            {items.length ? (
              <ul>
                {items.map((task) => (
                  <TaskCard key={task.id} task={task} project={project} today={today} variant="board" />
                ))}
              </ul>
            ) : (
              <button className={s.add} type="button" onClick={add}>
                <Icon name="plus" />
                {t.addTask}
              </button>
            )}
          </DropZone>
        )
      })}
    </section>
  )
}

export function Tasks({ data, project }: { data: Planner; project?: Project }) {
  const { tasks, projectById, today } = data
  const { t, locale } = useLang()
  const { params, update } = useParamsState()
  const items = project ? tasks.filter((task) => task.projectId === project.id) : tasks
  const board = project && params.get('view') !== 'list'
  const subtitle = board
    ? taskCount(items.length, locale) + ' ' + t.inProject
    : taskCount(items.filter(active).length, locale, 'active')
  const defaults = project ? { projectId: project.id } : undefined
  return (
    <>
      <Heading title={project?.name ?? t.tasks} subtitle={subtitle} defaults={defaults} />
      {project && (
        <div className={s.switcher} data-board={board}>
          {(['list', 'board'] as const).map((view) => (
            <button
              type="button"
              key={view}
              aria-pressed={view === 'board' ? board : !board}
              onClick={() => update({ view })}
            >
              <Icon name={view} />
              {t[view]}
            </button>
          ))}
        </div>
      )}
      {board ? (
        <Board tasks={items} project={project} today={today} />
      ) : (
        <TaskList tasks={items} projectById={projectById} defaults={defaults} />
      )}
    </>
  )
}
