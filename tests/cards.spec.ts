import type { Page } from '@playwright/test'
import { test, expect, type App } from './support/app'
import * as path from 'path'

/**
 * The cards view (VITE_PLATFORM=e2etest, ADR-0052): the third table of the e2etest config,
 * "Notes", shows the text of cards.zip's twelve notes with five more columns, as the phone's cards
 * at every width. The newest note is long, in four paragraphs; the next has three lines.
 */

async function openConsentPage (page: Page, app: App, width = 1280): Promise<string[]> {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.setViewportSize({ width, height: 1000 })
  await app.goto('/')
  await expect(app.ui.getByRole('heading', { name: 'Select your example file' })).toBeVisible({ timeout: 90000 })
  const fileChooserPromise = page.waitForEvent('filechooser')
  await app.ui.getByText('Choose file').click()
  await (await fileChooserPromise).setFiles(path.join(__dirname, 'cards.zip'))
  await app.ui.getByText('Continue').click()
  await expect(app.ui.getByRole('heading', { name: 'Your example data' })).toBeVisible({ timeout: 60000 })
  return errors
}

/** The "Notes" table's card, apart from the other tables of the same files. */
const notes = (app: App) => app.ui.locator('div.rounded-lg').filter({ hasText: 'The text of each file' })
const cards = (app: App) => notes(app).locator('li > button[aria-expanded]')

test('on a wide screen, a card is one line with its date on the right, ten to a page', async ({ page, app }) => {
  const errors = await openConsentPage(page, app)
  await expect(cards(app)).toHaveCount(10)
  await expect(notes(app).locator('table')).toHaveCount(0)
  // The heading row names the two columns shown.
  await expect(notes(app).getByText('Date modified', { exact: true })).toBeVisible()
  // The long note, folded, is one line: title and date side by side.
  const first = cards(app).first()
  expect((await first.boundingBox())?.height ?? 0).toBeLessThan(50)
  await expect(first).toContainText('Mar 1, 2025')

  await notes(app).getByRole('button', { name: 'Next page' }).click()
  await expect(cards(app)).toHaveCount(2)
  expect(errors).toEqual([])
})

test('an open card cuts a long title after six lines, with Read more, and keeps line breaks', async ({ page, app }) => {
  await openConsentPage(page, app)
  await cards(app).first().click()
  // Every other field, the path among them.
  await expect(notes(app).getByText('notes/note_long.txt', { exact: true })).toBeVisible()
  const title = cards(app).first().locator('[data-cell-text]')
  const lineHeight = await title.evaluate((el) => parseFloat(getComputedStyle(el).lineHeight))
  expect((await title.boundingBox())?.height ?? 0).toBeLessThanOrEqual(lineHeight * 6 + 1)
  await notes(app).getByRole('button', { name: 'Read more: Text' }).click()
  await expect(app.ui.getByRole('dialog')).toContainText('FINAL-SENTENCE')
  await page.keyboard.press('Escape')

  // A title with line breaks shows them when open.
  await cards(app).nth(1).click()
  const lines = cards(app).nth(1).locator('[data-cell-text]')
  expect(await lines.evaluate((el) => (el as HTMLElement).innerText)).toBe('First line\nSecond line\nThird line')
})

test('on a phone the cards are as in the table, the date under the title', async ({ page, app }) => {
  const errors = await openConsentPage(page, app, 390)
  await expect(cards(app)).toHaveCount(7)
  await expect(notes(app).getByText('Date modified', { exact: true })).toHaveCount(0)
  await cards(app).first().click()
  await expect(notes(app).getByRole('button', { name: 'Read more: Text' })).toBeVisible()
  expect(errors).toEqual([])
})

test('a table without phone_view stays a table on a phone', async ({ page, app }) => {
  await openConsentPage(page, app, 390)
  // "Files in the zip" sets no view at all: the table on every screen.
  const files = app.ui.locator('div.rounded-lg').filter({ hasText: 'Files in the zip' })
  await expect(files.locator('table')).toHaveCount(1)
})

test('deleting a card by keyboard moves focus to the next card\'s delete button', async ({ page, app }) => {
  await openConsentPage(page, app)
  const bins = notes(app).getByRole('button', { name: /^Delete row/ })
  const second = await bins.nth(1).getAttribute('aria-label')
  await bins.first().focus()
  await page.keyboard.press('Enter')
  await expect(notes(app).getByRole('button', { name: second ?? '' })).toBeFocused()
})
