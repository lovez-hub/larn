import { Modal } from '@mantine/core'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { pageOf, pageSize, type ProjectIndex, type Task } from '../domain'
import { useLang } from '../i18n'
import { useActions, useParamsState } from '../workspace'
import { Empty, Icon, Pager } from './UI'
import s from './Search.module.css'

interface Props {
  tasks: Task[]
  projectById: ProjectIndex
  close: () => void
}

export function Search({ tasks, projectById, close }: Props) {
  const { t } = useLang()
  const { edit } = useActions()
  const { params, update } = useParamsState()
  const { key } = useLocation()
  const query = params.get('q') ?? ''
  const [input, setInput] = useState(query)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => {
    setInput(query)
    return () => clearTimeout(timer.current)
  }, [query, key])
  function search(value: string) {
    setInput(value)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => update({ q: value, results: null }, true), 300)
  }
  const hits = useMemo(() => {
    const term = query.trim().toLocaleLowerCase()
    return tasks.filter(
      (task) =>
        projectById.get(task.projectId)?.name.toLocaleLowerCase().includes(term) ||
        task.title.toLocaleLowerCase().includes(term),
    )
  }, [projectById, query, tasks])
  const { page, total, items } = pageOf(hits, Number(params.get('results')), pageSize)
  function open(task: Task) {
    clearTimeout(timer.current)
    edit(task)
  }
  return (
    <Modal.Root
      opened
      onClose={close}
      centered
      size="var(--search-width)"
      classNames={{ body: s.body, overlay: s.overlay, content: s.dialog }}
    >
      <Modal.Overlay />
      <Modal.Content aria-label={t.searchLabel}>
        <Modal.Body>
          <form
            role="search"
            className={s.search}
            onSubmit={(event) => {
              event.preventDefault()
              if (input !== query) {
                clearTimeout(timer.current)
                update({ q: input, results: null }, true)
              } else if (items.length) open(items[0])
            }}
          >
            <Icon name="search" />
            <label className="sr-only" htmlFor="query">
              {t.searchLabel}
            </label>
            <input
              type="search"
              autoComplete="off"
              id="query"
              data-autofocus
              value={input}
              placeholder={t.searchLabel}
              onChange={(event) => search(event.target.value)}
            />
            <button type="button" aria-label={t.close} onClick={close}>
              <Icon name="x" />
            </button>
          </form>
          <div aria-busy={input !== query}>
            {items.length ? (
              <ul key={page} className={s.results}>
                {items.map((task) => {
                  const project = projectById.get(task.projectId)!
                  return (
                    <li key={task.id}>
                      <button type="button" data-color={project.color} onClick={() => open(task)}>
                        <span>{task.title}</span>
                        <small>{project.name}</small>
                      </button>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <Empty message={t.noResults} />
            )}
          </div>
          <Pager page={page} total={total} param="results" />
        </Modal.Body>
      </Modal.Content>
    </Modal.Root>
  )
}
