import { Button, Drawer, Loader, Menu } from '@mantine/core'
import { useDidUpdate, useDisclosure, useFocusReturn, useHotkeys } from '@mantine/hooks'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link, NavLink, Navigate, Route, Routes, useParams, useNavigate } from 'react-router-dom'
import { api, ApiError, isMock } from './api'
import {
  active,
  indexWorkspace,
  taskFields,
  type Planner,
  type Task,
  type TaskFields,
  type Workspace,
} from './domain'
import { useLang } from './i18n'
import { ActionContext, useDialogs, useLiveWorkspace, workspaceKey, type Actions } from './workspace'
import { Brand, Count, Icon, LanguageButton, NotFound } from './components/UI'
import { Search } from './components/Search'
import { TaskEditor } from './components/TaskEditor'
import { Auth, Callback } from './pages/Auth'
import { Day } from './pages/Day'
import { Overview } from './pages/Overview'
import { Tasks } from './pages/Tasks'
import { Week } from './pages/Week'
import s from './App.module.css'

const navigation = [
  { key: 'overview', path: '/overview', icon: 'overview' },
  { key: 'day', path: '/', icon: 'sun' },
  { key: 'tasks', path: '/tasks', icon: 'list' },
  { key: 'week', path: '/week', icon: 'calendar' },
] as const

type View = (typeof navigation)[number]['key']
const pages = { day: Day, overview: Overview, week: Week, tasks: Tasks }

function Sidebar({ data, logout }: { data: Workspace; logout: () => void }) {
  const { t, switchLanguage } = useLang()
  const count = data.tasks.filter((task) => task.date === data.today && active(task)).length
  return (
    <div className={s.sidebar}>
      <Brand />
      <nav aria-label={t.workspace}>
        <p>{t.workspace}</p>
        <ul>
          {navigation.map(({ key, path, icon }) => (
            <li key={key}>
              <NavLink to={path} end>
                <Icon name={icon} />
                {t[key]}
                {key === 'day' && <Count value={count} />}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <nav aria-label={t.projects}>
        <p>{t.projects}</p>
        <ul>
          {data.projects.map((project) => (
            <li key={project.id}>
              <NavLink to={'/projects/' + project.id}>
                <span className={s.symbol} data-color={project.color} />
                {project.name}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <footer>
        <Menu position="top-start" width="var(--s200)">
          <Menu.Target>
            <button type="button" className={s.profile}>
              <span aria-hidden="true" data-initial={Array.from(data.profile.name)[0]?.toUpperCase()} />
              <span>
                <strong>
                  <span className="sr-only">{t.account} · </span>
                  {data.profile.name}
                </strong>
                <small>{t.personal}</small>
              </span>
            </button>
          </Menu.Target>
          <Menu.Dropdown>
            <Menu.Label>{data.user.email}</Menu.Label>
            <Menu.Item onClick={switchLanguage}>{t.language}</Menu.Item>
            <Menu.Item onClick={logout}>{t.logout}</Menu.Item>
          </Menu.Dropdown>
        </Menu>
      </footer>
    </div>
  )
}

function Shell({ data, view }: { data: Planner; view: View }) {
  const { t, errorText } = useLang()
  const { projectId } = useParams()
  const project = projectId ? data.projectById.get(projectId) : undefined
  const title = project?.name ?? t[view]
  const Page = pages[view]
  const dialogs = useDialogs(data.user.id)
  // Search and the editor unmount on navigation, so restore focus from their shared parent.
  const modalOpen = dialogs.searchOpen || !!dialogs.editor
  useFocusReturn({ opened: modalOpen })
  const navigate = useNavigate()
  const client = useQueryClient()
  const { offline, revision } = useLiveWorkspace()
  const [drawer, { open: openMenu, close: closeMenu }] = useDisclosure(false)
  useDidUpdate(closeMenu, [dialogs.key])
  const [collapsed, setCollapsed] = useState(false)
  const [notice, setNotice] = useState<{ message: string; error?: boolean } | null>(null)
  const showSearch = () => {
    if (!drawer) dialogs.openSearch()
  }
  useHotkeys([['mod+K', showSearch]])
  useEffect(() => {
    if (!notice) return
    const timeout = window.setTimeout(() => setNotice(null), notice.error ? 6000 : 2800)
    return () => clearTimeout(timeout)
  }, [notice])
  const refresh = () => client.invalidateQueries({ queryKey: workspaceKey })
  const success = (message: string) => {
    setNotice({ message })
    void refresh()
  }
  const change = useMutation({
    mutationFn: ({ task, changes }: { task: Task; changes: Partial<TaskFields> }) =>
      api.save(data.user.id, task.id, taskFields.parse({ ...task, ...changes }), task.version),
    onSuccess: async (_, { changes }) => {
      let message = t.updated
      if (changes.date !== undefined) message = t.moved
      else if (changes.stage) message = t.stageChanged.replace('{stage}', t.stages[changes.stage])
      else if (changes.priority) message = t.priorityChanged
      setNotice({ message })
      await refresh()
    },
    onError: (error) => {
      setNotice({ message: errorText(error), error: true })
      void refresh()
    },
  })
  const logout = useMutation({
    mutationFn: api.logout,
    onSuccess: () => {
      navigate('/login', { replace: true })
      client.removeQueries({ queryKey: workspaceKey })
    },
    onError: (error) => setNotice({ message: errorText(error), error: true }),
  })
  const actions: Actions = {
    create: (defaults = {}) => {
      if (data.projects.length === 0) setNotice({ message: t.noProjects, error: true })
      else dialogs.openEditor({ defaults })
    },
    edit: (task) => dialogs.openEditor({ taskId: task.id }),
    change: (task, changes) => change.mutate({ task, changes }),
    busy: change.isPending,
  }
  const sidebar = <Sidebar data={data} logout={() => logout.mutate()} />
  if (projectId && !project) return <NotFound />
  return (
    <ActionContext.Provider value={actions}>
      <title>{title + ' · Larn'}</title>
      <a className={s.skip} href="#content">
        {t.skip}
      </a>
      <div className={s.shell} data-collapsed={collapsed}>
        <aside className={s.rail} aria-label={t.workspace}>
          {sidebar}
        </aside>
        {!modalOpen && (
          <Drawer.Root
            opened={drawer}
            onClose={closeMenu}
            size="var(--drawer)"
            classNames={{ body: s.drawer }}
          >
            <Drawer.Overlay />
            <Drawer.Content>
              <div className={s.drawerHeading}>
                <Drawer.Title>{t.menu}</Drawer.Title>
                <Drawer.CloseButton aria-label={t.close} />
              </div>
              <Drawer.Body>{sidebar}</Drawer.Body>
            </Drawer.Content>
          </Drawer.Root>
        )}
        <div className={s.work}>
          <header className={s.top}>
            <button type="button" className={s.mobile} aria-label={t.menu} onClick={openMenu}>
              <Icon name="menu" />
            </button>
            <button
              type="button"
              className={s.collapse}
              aria-expanded={!collapsed}
              aria-label={t.workspace}
              onClick={() => setCollapsed(!collapsed)}
            >
              <Icon name="space" />
            </button>
            <span>{project ? t.projects : t.space}</span>
            <span aria-hidden="true">/</span>
            <strong>{title}</strong>
            <button
              type="button"
              className={s.search}
              onClick={showSearch}
              aria-keyshortcuts="Meta+k Control+k"
            >
              <Icon name="search" />
              <span>{t.search}</span>
              <kbd aria-hidden="true" />
            </button>
            <span className={s.mobileLanguage}>
              <LanguageButton />
            </span>
          </header>
          {offline && (
            <p role="status" className={s.offline}>
              {t.connection}
            </p>
          )}
          <main id="content" className={s.content} tabIndex={-1}>
            <Page data={data} project={project} />
          </main>
        </div>
      </div>
      {dialogs.searchOpen && (
        <Search tasks={data.tasks} projectById={data.projectById} close={dialogs.close} />
      )}
      {dialogs.editor && (
        <TaskEditor
          key={dialogs.key}
          state={dialogs.editor}
          tasks={data.tasks}
          userId={data.user.id}
          projects={data.projects}
          close={dialogs.close}
          success={success}
        />
      )}
      {notice && (
        <div className={s.notice} data-error={!!notice.error} role={notice.error ? 'alert' : 'status'}>
          {notice.message}
        </div>
      )}
      <span className="sr-only" role="status">
        {revision > 0 && <span key={revision}>{t.synced}</span>}
      </span>
    </ActionContext.Provider>
  )
}

function WorkspacePage({ view }: { view: View }) {
  const { t, errorText } = useLang()
  const query = useQuery({
    queryKey: workspaceKey,
    queryFn: ({ signal }) => api.workspace(signal),
    select: indexWorkspace,
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  })
  const recovery = useMutation({
    mutationFn: api.recover,
    onSuccess: async () => {
      await query.refetch()
    },
  })
  const canRecover = isMock && query.error instanceof ApiError && query.error.code === 'corrupt'
  if (query.error instanceof ApiError && query.error.status === 401)
    return <Navigate to="/login" replace />
  if (!query.data)
    return (
      <main className={s.loading} aria-busy={query.isPending}>
        <title>Larn</title>
        <h1>Larn</h1>
        {query.isPending ? (
          <>
            <Loader />
            <p role="status">{t.loading}</p>
          </>
        ) : (
          <>
            <p role="alert">{errorText(recovery.error ?? query.error)}</p>
            {canRecover && (
              <Button loading={recovery.isPending} onClick={() => recovery.mutate()}>
                {t.recover}
              </Button>
            )}
            <Button
              disabled={recovery.isPending}
              onClick={() => {
                recovery.reset()
                void query.refetch()
              }}
            >
              {t.retry}
            </Button>
            <Link to="/login">{t.login}</Link>
          </>
        )}
      </main>
    )
  return (
    <>
      {query.isError && (
        <div className={s.offline} role="alert">
          {errorText(query.error)} <button onClick={() => void query.refetch()}>{t.retry}</button>
        </div>
      )}
      <Shell key={query.data.user.id} data={query.data} view={view} />
    </>
  )
}

export function App() {
  const { locale } = useLang()
  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])
  return (
    <Routes>
      <Route path="/login" element={<Auth key="login" />} />
      <Route path="/register" element={<Auth key="register" register />} />
      <Route path="/auth/callback" element={<Callback />} />
      {navigation.map(({ key, path }) => (
        <Route key={key} path={path} element={<WorkspacePage view={key} />} />
      ))}
      <Route path="/projects/:projectId" element={<WorkspacePage view="tasks" />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
