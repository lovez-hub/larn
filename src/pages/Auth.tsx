import { Button, TextInput } from '@mantine/core'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api, ApiError, isMock } from '../api'
import { providers, type Provider } from '../domain'
import { useLang } from '../i18n'
import { Brand, LanguageButton } from '../components/UI'
import s from './Auth.module.css'

const names = { google: 'Google', github: 'GitHub' }
export function Auth({ register = false }: { register?: boolean }) {
  const { t, errorText } = useLang()
  const navigate = useNavigate()
  const client = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>()
  const title = register ? t.registerTitle : t.loginTitle
  async function handle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = new FormData(event.currentTarget)
    const email = String(form.get('email')).trim()
    const password = String(form.get('password'))
    setBusy(true)
    setError(null)
    try {
      if (register) await api.register(String(form.get('name')), email, password)
      else await api.login(email, password)
      client.clear()
      navigate('/', { replace: true })
    } catch (err) {
      setBusy(false)
      setError(err)
    }
  }
  async function oauth(provider: Provider) {
    setBusy(true)
    setError(null)
    try {
      const { url } = await api.start(provider)
      const redirect = new URL(url)
      if (!['http:', 'https:'].includes(redirect.protocol)) throw new ApiError(502, 'malformed')
      location.assign(redirect.href)
    } catch (err) {
      setBusy(false)
      setError(err)
    }
  }
  return (
    <div className={s.page}>
      <title>{title + ' · Larn'}</title>
      <header>
        <Brand />
        <LanguageButton />
      </header>
      <main>
        <h1>{title}</h1>
        {isMock && <p>{t.demo}</p>}
        <div className={s.providers}>
          {providers.map((provider) => (
            <Button
              type="button"
              variant="default"
              key={provider}
              disabled={busy}
              onClick={() => void oauth(provider)}
            >
              {t.provider} {names[provider]}
            </Button>
          ))}
        </div>
        <span>{t.or}</span>
        <form onSubmit={handle}>
          <fieldset disabled={busy}>
            <legend className="sr-only">{title}</legend>
            {register && (
              <TextInput
                type="text"
                label={t.name}
                name="name"
                autoComplete="name"
                pattern=".*\S.*"
                minLength={1}
                maxLength={60}
                required
              />
            )}
            <TextInput
              type="email"
              label={t.email}
              name="email"
              autoComplete="email"
              maxLength={254}
              required
            />
            <TextInput
              type="password"
              label={t.password}
              description={t.passwordHint}
              autoComplete={register ? 'new-password' : 'current-password'}
              name="password"
              minLength={8}
              maxLength={128}
              required
            />
          </fieldset>
          {error != null && <p role="alert">{errorText(error)}</p>}
          <Button type="submit" loading={busy}>
            {register ? t.register : t.login}
          </Button>
        </form>
        <footer>
          <Link to={register ? '/login' : '/register'}>{register ? t.login : t.register}</Link>
        </footer>
      </main>
    </div>
  )
}

export function Callback() {
  const { t, errorText } = useLang()
  const result = useQuery({
    queryKey: ['callback'],
    retry: false,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const params = new URLSearchParams(location.search)
      const code = params.get('code'),
        state = params.get('state')
      if (!code || !state) throw new ApiError(401, 'oauth')
      await api.callback(code, state)
      location.replace('/')
      return true
    },
  })
  return (
    <div className={s.page}>
      <title>{t.loginTitle + ' · Larn'}</title>
      <main>
        <h1>{t.loginTitle}</h1>
        {result.error ? (
          <>
            <p role="alert">{errorText(result.error)}</p>
            <Link to="/login">{t.login}</Link>
          </>
        ) : (
          <p role="status">{t.callback}</p>
        )}
      </main>
    </div>
  )
}
