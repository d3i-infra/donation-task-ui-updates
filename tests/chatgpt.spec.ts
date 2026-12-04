import { test, expect, Page } from '@playwright/test'
import * as path from 'path'

/**
 * The ChatGPT conversation explorer (VITE_PLATFORM=chatgpt, ADR-0054) on tests/chatgpt.zip, the
 * fictive export built by tests/build_chatgpt_zip.py: 15 readable conversations in two parts,
 * one damaged message entry and one conversation without messages (ADR-0053).
 */

async function openConsentPage (page: Page, width = 1280): Promise<string[]> {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.setViewportSize({ width, height: 1000 })
  await page.goto('http://localhost:3000/')
  await expect(page.getByRole('heading', { name: 'Select your ChatGPT file' })).toBeVisible({ timeout: 90000 })
  const fileChooserPromise = page.waitForEvent('filechooser')
  await page.getByText('Choose file').click()
  await (await fileChooserPromise).setFiles(path.join(__dirname, 'chatgpt.zip'))
  await page.getByText('Continue').click()
  await expect(page.getByRole('heading', { name: 'Your ChatGPT data' })).toBeVisible({ timeout: 60000 })
  return errors
}

const list = (page: Page) => page.getByRole('button', { name: /^Delete conversation: / })
const openConversation = async (page: Page, title: string) =>
  await page.getByRole('button', { name: new RegExp(`^${title}`) }).first().click()

test('the explorer lists every conversation and names what could not be read', async ({ page }) => {
  const errors = await openConsentPage(page)
  await expect(page.getByRole('note')).toContainText('Conversations: 1')
  await expect(page.getByRole('note')).toContainText('Messages: 1')
  await expect(page.getByText('Your data contains 15 conversations')).toBeVisible()
  await expect(list(page)).toHaveCount(15)
  // Two conversations with the same title stay apart.
  await expect(page.getByRole('button', { name: 'Delete conversation: New chat' })).toHaveCount(2)
  expect(errors).toEqual([])
})

test('a conversation shows its thoughts, a hidden reply and its sources', async ({ page }) => {
  await openConsentPage(page)
  await openConversation(page, 'Sourdough starter on holiday')
  await expect(page.getByText('Considering fridge storage')).toBeVisible()
  await expect(page.getByText('Put it in the freezer.')).toBeVisible()
  await expect(page.getByText('Hidden', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Sources' }).first().click()
  await expect(page.getByText('Storing a starter').first()).toBeVisible()
})

test('a content type the extractor does not read says so', async ({ page }) => {
  await openConsentPage(page)
  await openConversation(page, 'What plant is this?')
  await expect(page.getByText('Content not shown: code')).toBeVisible()
})

test('the search lists whole conversations with a matching message, marked', async ({ page }) => {
  await openConsentPage(page)
  await page.getByRole('searchbox').fill('umbrella')
  await expect(page.getByText('1 of 15 conversations has messages that match your search or filters')).toBeVisible()
  await expect(list(page)).toHaveCount(1)
  // The whole conversation, its question too.
  await expect(page.getByText('Plan a rainy Saturday in Utrecht')).toBeVisible()
})

test('a removed message can be restored, a deleted conversation undone, and neither is donated', async ({ page }) => {
  await openConsentPage(page)
  await openConversation(page, 'Sourdough starter on holiday')
  await page.getByRole('button', { name: 'Remove message' }).last().click()
  await expect(page.getByText('<message removed>')).toBeVisible()
  await page.getByRole('button', { name: 'Restore message' }).click()
  await expect(page.getByText('<message removed>')).toHaveCount(0)

  await page.getByRole('button', { name: 'Delete conversation: Partly damaged' }).click()
  await expect(list(page)).toHaveCount(14)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(list(page)).toHaveCount(15)

  // Removed for good this time: a message and a whole conversation.
  await page.getByRole('button', { name: 'Remove message' }).last().click()
  await page.getByRole('button', { name: 'Delete conversation: Partly damaged' }).click()
  const submitted = new Promise<string | null>((resolve) => {
    void page.route('/data-submission', async (route) => {
      await route.fulfill({ json: { ok: true } })
      resolve(route.request().postData())
    })
  })
  await page.getByText('Yes, share for research', { exact: true }).click()
  const tables = JSON.parse(JSON.parse((await submitted)!).data)
  const conversations = tables.find((t: any) => 'chatgpt_conversations' in t)
  const messages = conversations.chatgpt_conversations.map((row: any) => row.message)
  expect(messages).not.toContain('Is this message kept?')
  expect(messages).not.toContain('Yes: spread a thin layer on baking paper, let it dry fully, crumble it and keep it in a closed jar.')
  expect(conversations['deleted row count']).toEqual('3')
  expect(conversations['extraction errors']).toEqual({ SkippedConversation: 1, SkippedMessage: 1 })
})

test('the tiles describe the whole table: a deletion changes them, the search does not', async ({ page }) => {
  const errors = await openConsentPage(page)
  await expect(page.getByRole('heading', { name: 'Your ChatGPT use at a glance' })).toBeVisible()
  const conversations = page.getByRole('region', { name: 'Conversations', exact: true })
  const count = conversations.locator('p').first()
  await expect(count).toHaveText('15')
  await expect(page.getByRole('region', { name: 'A conversation usually has' })).toContainText('messages')

  await page.getByRole('searchbox').fill('umbrella')
  await expect(list(page)).toHaveCount(1)
  await expect(count).toHaveText('15')
  await page.getByRole('searchbox').fill('')

  await page.getByRole('button', { name: 'Delete conversation: Partly damaged' }).click()
  await expect(count).toHaveText('14')

  // The explanation takes the statistic's place: by the "i", closed with Escape; or by a tap
  // anywhere on the tile, and back.
  const explanation = conversations.getByText('How is this counted?')
  await conversations.getByRole('button', { name: 'About: Conversations' }).click()
  await expect(explanation).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(explanation).toHaveCount(0)
  await count.click()
  await expect(explanation).toBeVisible()
  await explanation.click()
  await expect(explanation).toHaveCount(0)
  expect(errors).toEqual([])
})

test('on a phone the list and the open conversation take turns', async ({ page }) => {
  const errors = await openConsentPage(page, 390)
  await page.getByRole('button', { name: 'Open conversation: Weekend in Utrecht' }).click()
  await expect(page.getByText('Plan a rainy Saturday in Utrecht')).toBeVisible()
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(list(page)).toHaveCount(15)
  expect(errors).toEqual([])
})
