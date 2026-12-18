import { Button, Modal } from '@mantine/core'
import { useMutation } from '@tanstack/react-query'
import { useEffect, useRef, useState, type ComponentProps, type FormEvent } from 'react'
import { api } from '../api'
import {
  calendarRange,
  newTask,
  priorities,
  reschedule,
  stages,
  taskFields,
  type EditorState,
  type Project,
  type Task,
  type TaskFields,
} from '../domain'
import { useLang } from '../i18n'
import { Icon } from './UI'
import s from './TaskEditor.module.css'

function SelectField({ label, ...props }: ComponentProps<'select'> & { label: string }) {
  return (
    <label className={s.choice}>
      {label}
      <select {...props} />
      <Icon name="chevron-right" />
    </label>
  )
}

interface EditorProps {
  state: EditorState
  tasks: Task[]
  projects: Project[]
  userId: string
  close: () => void
  success: (message: string) => void
}

export function TaskEditor({ state, tasks, projects, userId, close, success }: EditorProps) {
  const { t, errorText } = useLang()
  // Keep the version that was opened, even when the workspace refreshes.
  const [task] = useState(() =>
    'taskId' in state ? tasks.find((item) => item.id === state.taskId) : undefined,
  )
  const [id] = useState(() => task?.id ?? crypto.randomUUID())
  const [fields, setFields] = useState<TaskFields>(() =>
    task
      ? taskFields.parse(task)
      : newTask(projects[0]?.id ?? '', 'defaults' in state ? state.defaults : {}),
  )
  const [confirming, setConfirming] = useState(false)
  const cancelButton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (confirming) cancelButton.current?.focus()
  }, [confirming])
  const [error, setError] = useState<string | null>(null)
  function patch(change: Partial<TaskFields>) {
    setFields((draft) => ({ ...draft, ...change }))
    setError(null)
  }
  function changeDate(date: string) {
    patch(reschedule(fields, date))
  }
  const { mutate, isPending: busy } = useMutation({
    mutationFn: async (change: TaskFields | { remove: Task }) => {
      if ('remove' in change) {
        await api.remove(userId, change.remove)
        return t.deleted
      }
      await api.save(userId, id, change, task?.version)
      return task ? t.updated : t.created
    },
    onSuccess: success,
    onError: (err) => setError(errorText(err)),
  })
  function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    setError(null)
    // Only the mounted editor receives the per-call callback. An earlier save
    // can refresh the list after Back without dismissing a different draft.
    if (task && confirming) {
      mutate({ remove: task }, { onSuccess: close })
      return
    }
    const parsed = taskFields.safeParse(fields)
    if (!parsed.success) {
      const invalidTime = parsed.error.issues.some((issue) => issue.path[0] === 'end')
      setError(invalidTime ? t.timeError : t.errors.invalid)
      return
    }
    mutate(parsed.data, { onSuccess: close })
  }
  const cancel = () => {
    if (busy) return
    if (confirming) {
      setConfirming(false)
      setError(null)
    } else close()
  }
  const missing = 'taskId' in state && !task
  return (
    <Modal.Root
      opened
      centered
      onClose={cancel}
      size="var(--dialog-width)"
      classNames={{ body: s.body, overlay: s.overlay, title: s.title, content: s.dialog }}
    >
      <Modal.Overlay />
      <Modal.Content>
        <div className={s.header}>
          <Modal.Title>{confirming ? t.confirm : 'taskId' in state ? t.task : t.newTask}</Modal.Title>
          <Modal.CloseButton aria-label={t.close} disabled={busy} />
        </div>
        <Modal.Body>
          {missing || !projects.length ? (
            <p role="alert" className={s.confirm}>
              {missing ? t.errors.missing : t.noProjects}
            </p>
          ) : (
            <form onSubmit={submit}>
              {confirming ? (
                <p className={s.confirm}>
                  «{task?.title}». {t.irreversible}
                </p>
              ) : (
                <fieldset className={s.fields} disabled={busy}>
                  <legend className="sr-only">{t.task}</legend>
                  <label className={s.wide}>
                    {t.title}
                    <input
                      type="text"
                      data-autofocus
                      required
                      minLength={1}
                      maxLength={120}
                      pattern=".*\S.*"
                      placeholder={t.titleHint}
                      value={fields.title}
                      onChange={(e) => patch({ title: e.target.value })}
                    />
                  </label>
                  <SelectField
                    label={t.project}
                    value={fields.projectId}
                    onChange={(e) => patch({ projectId: e.target.value })}
                    required
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </SelectField>
                  <SelectField
                    label={t.priority}
                    value={fields.priority}
                    onChange={(e) => patch({ priority: e.target.value as TaskFields['priority'] })}
                  >
                    {priorities.map((p) => (
                      <option key={p} value={p}>
                        {t.priorities[p]}
                      </option>
                    ))}
                  </SelectField>
                  <fieldset className={s.schedule}>
                    <legend className="sr-only">{t.schedule}</legend>
                    <div>
                      <div className={s.date}>
                        <label htmlFor="plan">{t.date}</label>
                        {fields.date && (
                          <button type="button" onClick={() => changeDate('')}>
                            {t.removeDate}
                          </button>
                        )}
                      </div>
                      <input
                        id="plan"
                        type="date"
                        {...calendarRange}
                        value={fields.date}
                        onChange={(e) => changeDate(e.target.value)}
                      />
                    </div>
                    <label>
                      {t.start}
                      <input
                        type="time"
                        disabled={!fields.date}
                        required={!!fields.end}
                        value={fields.start}
                        onChange={(e) => patch({ start: e.target.value })}
                      />
                    </label>
                    <label>
                      {t.end}
                      <input
                        type="time"
                        disabled={!fields.date}
                        required={!!fields.start}
                        value={fields.end}
                        onChange={(e) => patch({ end: e.target.value })}
                      />
                    </label>
                  </fieldset>
                  <label className={s.deadline}>
                    {t.deadline}
                    <input
                      type="date"
                      {...calendarRange}
                      value={fields.deadline}
                      onChange={(e) => patch({ deadline: e.target.value })}
                    />
                  </label>
                  <label className={s.wide}>
                    {t.notes}
                    <textarea
                      rows={3}
                      maxLength={2000}
                      placeholder={t.notesHint}
                      value={fields.notes}
                      onChange={(e) => patch({ notes: e.target.value })}
                    />
                  </label>
                  <SelectField
                    label={t.stage}
                    value={fields.stage}
                    onChange={(e) => patch({ stage: e.target.value as TaskFields['stage'] })}
                  >
                    {stages.map((stage) => (
                      <option key={stage} value={stage}>
                        {t.stages[stage]}
                      </option>
                    ))}
                  </SelectField>
                  <label className={s.check}>
                    <input
                      type="checkbox"
                      checked={fields.stage === 'done'}
                      onChange={(e) => patch({ stage: e.target.checked ? 'done' : 'backlog' })}
                    />
                    {t.complete}
                  </label>
                </fieldset>
              )}
              {error != null && (
                <p role="alert" className={s.error}>
                  {error}
                </p>
              )}
              <footer className={s.actions}>
                {task && !confirming && (
                  <button
                    type="button"
                    className={s.delete}
                    disabled={busy}
                    onClick={() => {
                      setConfirming(true)
                      setError(null)
                    }}
                  >
                    {t.delete}
                  </button>
                )}
                <Button
                  ref={cancelButton}
                  type="button"
                  variant="default"
                  disabled={busy}
                  onClick={cancel}
                >
                  {t.cancel}
                </Button>
                <Button
                  type="submit"
                  data-delete={confirming}
                  color={confirming ? 'red' : undefined}
                  loading={busy}
                >
                  {confirming ? t.delete : task ? t.save : t.create}
                </Button>
              </footer>
            </form>
          )}
        </Modal.Body>
      </Modal.Content>
    </Modal.Root>
  )
}
