import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4191'

export default defineConfig({
  testDir: './e2e',
  use: {
    baseURL,
    channel: process.env.PLAYWRIGHT_CHANNEL,
    locale: 'ru-RU',
  },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4191 --strictPort',
    url: baseURL,
  },
})
