import { test, expect, Page } from '@playwright/test'
import * as path from 'path'

/**
 * The cards view (VITE_PLATFORM=e2etest, ADR-0052): the third table of the e2etest config,
 * "Notes", shows the text of cards.zip's twelve notes with five more columns, as the phone's cards
 * at every width. The newest note is long, in four paragraphs; the next has three lines.
 */

async function openConsentPage (page: Page, width = 1280): Promise<string[]> {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.setViewportSize({ width, height: 1000 })
  await page.goto('http://localhost:3000/')
  await expect(page.getByRole('heading', { name: 'Select your example file' })).toBeVisible({ timeout: 90000 })
  const fileChooserPromise = page.waitForEvent('filechooser')
  await page.getByText('Choose file').click()
  await (await fileChooserPromise).setFiles(path.join(__dirname, 'cards.zip'))
  await page.getByText('Continue').click()
  await expect(page.getByRole('heading', { name: 'Your example data' })).toBeVisible({ timeout: 60000 })
  return errors
}

/** The "Notes" table's card, apart from the other tables of the same files. */
const notes = (page: Page) => page.locator('div.rounded-lg').filter({ hasText: 'The text of each file' })
const cards = (page: Page) => notes(page).locator('li > button[aria-expanded]')

test('on a wide screen, a card is one line with its date on the right, ten to a page', async ({ page }) => {
  const errors = await openConsentPage(page)
  await expect(cards(page)).toHaveCount(10)
  await expect(notes(page).locator('table')).toHaveCount(0)
  // The heading row names the two columns shown.
  await expect(notes(page).getByText('Date modified', { exact: true })).toBeVisible()
  // The long note, folded, is one line: title and date side by side.
  const first = cards(page).first()
  expect((await first.boundingBox())?.height ?? 0).toBeLessThan(50)
  await expect(first).toContainText('Mar 1, 2025')

  await notes(page).getByRole('button', { name: 'Next page' }).click()
  await expect(cards(page)).toHaveCount(2)
  expect(errors).toEqual([])
})

test('an open card cuts a long title after six lines, with Read more, and keeps line breaks', async ({ page }) => {
  await openConsentPage(page)
  await cards(page).first().click()
  // Every other field, the path among them.
  await expect(notes(page).getByText('notes/note_long.txt', { exact: true })).toBeVisible()
  const title = cards(page).first().locator('[data-cell-text]')
  const lineHeight = await title.evaluate((el) => parseFloat(getComputedStyle(el).lineHeight))
  expect((await title.boundingBox())?.height ?? 0).toBeLessThanOrEqual(lineHeight * 6 + 1)
  await notes(page).getByRole('button', { name: 'Read more: Text' }).click()
  await expect(page.getByRole('dialog')).toContainText('FINAL-SENTENCE')
  await page.keyboard.press('Escape')

  // A title with line breaks shows them when open.
  await cards(page).nth(1).click()
  const lines = cards(page).nth(1).locator('[data-cell-text]')
  expect(await lines.evaluate((el) => (el as HTMLElement).innerText)).toBe('First line\nSecond line\nThird line')
})

test('on a phone the cards are as in the table, the date under the title', async ({ page }) => {
  const errors = await openConsentPage(page, 390)
  await expect(cards(page)).toHaveCount(7)
  await expect(notes(page).getByText('Date modified', { exact: true })).toHaveCount(0)
  await cards(page).first().click()
  await expect(notes(page).getByRole('button', { name: 'Read more: Text' })).toBeVisible()
  expect(errors).toEqual([])
})

test('a table without phone_view stays a table on a phone', async ({ page }) => {
  await openConsentPage(page, 390)
  // "Files in the zip" sets no view at all: the table on every screen.
  const files = page.locator('div.rounded-lg').filter({ hasText: 'Files in the zip' })
  await expect(files.locator('table')).toHaveCount(1)
})
