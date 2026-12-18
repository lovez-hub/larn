import { expect, test } from '@playwright/test'

test('keyboard creation survives reload and Escape closes the editor', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  const add = page.getByRole('button', { name: 'Новая задача' })
  await add.press('Enter')
  const title = page.getByRole('textbox', { name: 'Название' })
  await expect(title).toBeFocused()
  await title.fill('Проверить сборку')
  await page.getByRole('button', { name: 'Создать задачу' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.reload()
  await page.getByText('Проверить сборку', { exact: true }).first().click()
  await expect(title).toHaveValue('Проверить сборку')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
})

test('an invalid task acknowledgement keeps the draft for a safe retry', async ({ page }) => {
  await page.addInitScript(() => {
    const original = window.fetch
    let dropped = false
    window.fetch = async (...args) => {
      const result = await original(...args)
      if (!dropped && args[1]?.method === 'PUT' && result.ok) {
        dropped = true
        return Response.json({ id: 'wrong' })
      }
      return result
    }
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Новая задача' }).click()
  const modal = page.getByRole('dialog')
  await modal.getByRole('textbox', { name: 'Название' }).fill('Сохранить один раз')
  const submit = modal.getByRole('button', { name: 'Создать задачу' })
  await submit.click()
  await expect(modal.getByRole('alert')).toContainText('некорректные данные')
  await submit.click()
  await expect(modal).toHaveCount(0)
  await page.reload()
  await expect(page.getByText('Сохранить один раз', { exact: true })).toHaveCount(1)
})

test('corrupt local data can be backed up and recovered', async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('larn.mock.v1', '{')
      sessionStorage.setItem('seeded', '1')
    }
  })
  await page.goto('/')
  await expect(page.getByRole('alert')).toContainText('повреждены')
  await page.getByRole('button', { name: 'Сохранить копию и восстановить' }).click()
  await expect(page.getByRole('button', { name: 'Новая задача' })).toBeVisible()
  expect(
    await page.evaluate(() =>
      Object.entries(localStorage).some(
        ([key, value]) => key.startsWith('larn.mock.v1.backup.') && value === '{',
      ),
    ),
  ).toBe(true)
})

test('blocked storage offers an explanation instead of a blank screen', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Storage denied', 'SecurityError')
      },
    })
  })
  await page.goto('/')
  await expect(page.getByRole('alert')).toContainText('хранилищ')
})

test('two editors cannot silently overwrite one another', async ({ context, page }) => {
  const second = await context.newPage()
  for (const tab of [page, second]) {
    await tab.goto('/')
    await tab.getByText('Собрать кейс для портфолио', { exact: true }).first().click()
    await tab
      .getByRole('textbox', { name: 'Название' })
      .fill(tab === page ? 'Первая правка' : 'Вторая правка')
  }
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await second.getByRole('button', { name: 'Сохранить', exact: true }).click()
  await expect(second.getByRole('dialog').getByRole('alert')).toContainText('уже изменена')
  await expect(second.getByRole('textbox', { name: 'Название' })).toHaveValue('Вторая правка')
  await second.reload()
  await expect(second.getByText('Первая правка', { exact: true }).first()).toBeVisible()
})

test('a failed backup leaves the original data untouched', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('larn.mock.v1', '{"tasks":42}')
    const write = Storage.prototype.setItem
    Storage.prototype.setItem = function (key, value) {
      if (key.startsWith('larn.mock.v1.backup.')) throw new DOMException('Full', 'QuotaExceededError')
      write.call(this, key, value)
    }
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Сохранить копию и восстановить' }).click()
  await expect(page.getByRole('alert')).toContainText('хранилищ')
  expect(await page.evaluate(() => localStorage.getItem('larn.mock.v1'))).toBe('{"tasks":42}')
})
