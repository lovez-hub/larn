import './tokens.css'
import '@mantine/core/styles.layer.css'
import '@fontsource-variable/inter/standard.css'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { App } from './App'
import { checkConfig } from './api'
import { LanguageProvider, useLang } from './i18n'
import { theme } from './theme'

const root = createRoot(document.body)

async function start() {
  checkConfig()
  if ((import.meta.env.VITE_DATA_MODE ?? 'mock') === 'mock') {
    try {
      localStorage.getItem('larn.mock.v1')
      sessionStorage.getItem('larn.mock.failOnce')
    } catch {
      root.render(
        <LanguageProvider>
          <StartupError storage />
        </LanguageProvider>,
      )
      return
    }
    const { startMocks } = await import('./mocks/browser')
    await startMocks()
  }
  // Let the API report connection failures instead of queuing writes until reconnect.
  const client = new QueryClient({
    defaultOptions: {
      queries: { networkMode: 'always' },
      mutations: { networkMode: 'always' },
    },
  })
  root.render(
    <MantineProvider theme={theme}>
      <LanguageProvider>
        <QueryClientProvider client={client}>
          {/* Commit each history entry before the next keystroke or Back action. */}
          <BrowserRouter useTransitions={false}>
            <App />
          </BrowserRouter>
        </QueryClientProvider>
      </LanguageProvider>
    </MantineProvider>,
  )
}

function StartupError({ storage = false }: { storage?: boolean }) {
  const { t, locale } = useLang()
  return (
    <main lang={locale}>
      <title>Larn</title>
      <h1>Larn</h1>
      <p role="alert">{storage ? t.errors.storage : t.startup}</p>
      <button type="button" onClick={() => location.reload()}>
        {t.retry}
      </button>
    </main>
  )
}

start().catch(() =>
  root.render(
    <LanguageProvider>
      <StartupError />
    </LanguageProvider>,
  ),
)
