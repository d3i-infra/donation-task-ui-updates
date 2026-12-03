import { test, expect, Page } from '@playwright/test'
import * as path from 'path'

/**
 * The timeline view (VITE_PLATFORM=e2etest, ADR-0050): the second table of the e2etest config,
 * "Files by date", shows figures.zip's eleven files (2023 to 2025, four of them on 12 March 2024)
 * by year, month and day.
 */

async function openConsentPage (page: Page, width = 1280): Promise<string[]> {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.setViewportSize({ width, height: 1000 })
  await page.goto('http://localhost:3000/')
  await expect(page.getByRole('heading', { name: 'Select your example file' })).toBeVisible({ timeout: 90000 })
  const fileChooserPromise = page.waitForEvent('filechooser')
  await page.getByText('Choose file').click()
  await (await fileChooserPromise).setFiles(path.join(__dirname, 'figures.zip'))
  await page.getByText('Continue').click()
  await expect(page.getByRole('heading', { name: 'Your example data' })).toBeVisible({ timeout: 60000 })
  return errors
}

/** The timeline table's card ("Files by date"), apart from the first table with the same files. */
const timeline = (page: Page) => page.locator('div.rounded-lg').filter({ hasText: 'Files by date' })
const pick = (page: Page, name: string) => timeline(page).getByRole('button', { name, exact: true })
/** The rows listed under the calendar, as their folded text. */
const listed = (page: Page) => timeline(page).locator('li > button[aria-expanded]')

test('opens on the newest day and drills down by year, month and day', async ({ page }) => {
  const errors = await openConsentPage(page)
  await expect(pick(page, '2025 (2 rows)')).toHaveAttribute('aria-pressed', 'true')
  await expect(pick(page, 'June 2025 (1 row)')).toHaveAttribute('aria-pressed', 'true')
  await expect(pick(page, 'June 9, 2025 (1 row)')).toHaveAttribute('aria-pressed', 'true')
  await expect(listed(page)).toHaveText(['18:00c2025_jun.txt'])

  // A year opens on its newest month and day.
  await pick(page, '2024 (6 rows)').click()
  await expect(pick(page, 'July 2024 (1 row)')).toHaveAttribute('aria-pressed', 'true')
  await pick(page, 'March 2024 (5 rows)').click()
  await expect(pick(page, 'March 20, 2024 (1 row)')).toHaveAttribute('aria-pressed', 'true')

  // A day lists its rows, newest first.
  await pick(page, 'March 12, 2024 (4 rows)').click()
  await expect(listed(page)).toHaveText(['20:00b2024_mar12_20.txt', '14:40b2024_mar12_14b.txt', '14:05b2024_mar12_14a.txt', '09:15b2024_mar12_09.txt'])
  // Under the rows, how many of the table's rows they are.
  await expect(timeline(page).getByText('4 rows for this day out of 11 in total')).toBeVisible()
  // Months without rows cannot be picked.
  await expect(pick(page, 'April 2024 (0 rows)')).toBeDisabled()

  // Opening a row shows its other fields.
  await listed(page).first().click()
  await expect(timeline(page).getByText('Size (bytes)', { exact: true })).toBeVisible()

  // The arrows step to the day with rows before, into another year if need be.
  await timeline(page).getByRole('button', { name: 'Previous day with rows' }).click()
  await expect(pick(page, '2023 (3 rows)')).toHaveAttribute('aria-pressed', 'true')
  await expect(listed(page)).toHaveText(['08:00a2023_nov.txt'])
  expect(errors).toEqual([])
})

test('shows a whole month, grouped by day, when the picked day is clicked again', async ({ page }) => {
  await openConsentPage(page)
  await pick(page, '2024 (6 rows)').click()
  await pick(page, 'March 2024 (5 rows)').click()
  // Clicking the picked month again keeps it: there is no view of a whole year.
  await pick(page, 'March 2024 (5 rows)').click()
  await expect(pick(page, 'March 2024 (5 rows)')).toHaveAttribute('aria-pressed', 'true')
  await pick(page, 'March 20, 2024 (1 row)').click()
  await expect(pick(page, 'March 20, 2024 (1 row)')).toHaveAttribute('aria-pressed', 'false')
  await expect(listed(page)).toHaveCount(5)
  await expect(timeline(page).getByRole('group', { name: /^March 12, 2024 4 rows$/ })).toBeVisible()
  await expect(timeline(page).getByText('5 rows for this month out of 11 in total')).toBeVisible()
  // A new month stays whole.
  await pick(page, 'July 2024 (1 row)').click()
  await expect(timeline(page).locator('[aria-pressed="true"]')).toHaveCount(2)
})

test('a search shows where the matches are, and deleting a row updates the counts', async ({ page }) => {
  await openConsentPage(page)
  await timeline(page).getByPlaceholder('Search').fill('jan')
  await expect(pick(page, '2024 (0 rows)')).toBeDisabled({ timeout: 10000 })
  await expect(pick(page, '2025 (1 row)')).toHaveAttribute('aria-pressed', 'true')
  await expect(listed(page)).toHaveText(['09:00c2025_jan.txt'])
  await timeline(page).getByPlaceholder('Search').fill('')

  await pick(page, '2025 (2 rows)').waitFor()
  await timeline(page).getByRole('button', { name: 'Delete row: c2025_jun.txt' }).click()
  await expect(pick(page, '2025 (1 row)')).toHaveAttribute('aria-pressed', 'true')
  await expect(pick(page, 'January 3, 2025 (1 row)')).toHaveAttribute('aria-pressed', 'true')
})

test('works on a phone, with the years and months as rows', async ({ page }) => {
  const errors = await openConsentPage(page, 390)
  await expect(pick(page, '2025 (2 rows)')).toHaveAttribute('aria-pressed', 'true')
  const months = timeline(page).getByRole('group', { name: 'Month' })
  await expect(months).toHaveCSS('overflow-x', 'auto')
  expect(await months.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true)
  await pick(page, 'June 9, 2025 (1 row)').click()
  await expect(listed(page)).toHaveText(['18:00c2025_jun.txt'])
  expect(errors).toEqual([])
})
