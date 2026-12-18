import { useState, type DragEvent, type ReactNode } from 'react'
import { active, type Project, type Task } from '../domain'
import { useLang } from '../i18n'
import { useActions } from '../workspace'
import { Icon, PriorityIcon, TaskDate, TaskMenu } from './UI'
import s from './TaskCard.module.css'

const format = 'application/x-larn-task'

export function DropZone({
  children,
  className,
  onMove,
  current = false,
  heading,
}: {
  children: ReactNode
  className: string
  onMove: (id: string) => void
  current?: boolean
  heading: string
}) {
  const [over, setOver] = useState(false)
  const { busy } = useActions()
  function accept(event: DragEvent) {
    if (busy || !event.dataTransfer.types.includes(format)) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    setOver(true)
  }
  return (
    <section
      className={className}
      aria-label={heading}
      data-over={over}
      data-current={current}
      onDragOver={accept}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false)
      }}
      onDrop={(event) => {
        event.preventDefault()
        setOver(false)
        const id = event.dataTransfer.getData(format)
        if (!busy && id) onMove(id)
      }}
    >
      {children}
    </section>
  )
}

type CardProps = { task: Task; project: Project; today: string; variant: 'week' | 'board' }
export function TaskCard({ task, project, today, variant }: CardProps) {
  const { t } = useLang()
  const { edit, busy } = useActions()
  const time = task.start && <time dateTime={task.date + 'T' + task.start}>{task.start}</time>
  return (
    <li
      className={s[variant]}
      data-color={project.color}
      data-done={!active(task)}
      draggable={!busy}
      onDragStart={(event) => {
        event.dataTransfer.setData(format, task.id)
        event.dataTransfer.effectAllowed = 'move'
      }}
    >
      {variant === 'week' ? (
        <button type="button" onClick={() => edit(task)}>
          <span>
            <span>{project.name}</span>
            {active(task) ? (
              time
            ) : (
              <small>
                <Icon name="check" />
                {t.complete}
              </small>
            )}
          </span>
          <span>{task.title}</span>
        </button>
      ) : (
        <>
          <span>
            <PriorityIcon priority={task.priority} decorative />
            {t.priorities[task.priority]}
          </span>
          <TaskMenu task={task} field="stage" />
          <button type="button" onClick={() => edit(task)}>
            {task.title}
          </button>
          <span>
            <Icon name="calendar" />
            <TaskDate date={task.date} today={today} />
            {time && <> · {time}</>}
          </span>
        </>
      )}
    </li>
  )
}
