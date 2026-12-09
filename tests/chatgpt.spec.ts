import type { Page } from '@playwright/test'
import { test, expect, type App } from './support/app'
import { expectA11yBaseline } from './support/axe'
import * as path from 'path'

/**
 * The ChatGPT conversation explorer (VITE_PLATFORM=chatgpt, ADR-0054) on tests/chatgpt.zip, the
 * fictive export built by tests/build_chatgpt_zip.py: 15 readable conversations in two parts,
 * one damaged message entry and one conversation without messages (ADR-0053).
 */

async function openConsentPage (page: Page, app: App, width = 1280): Promise<string[]> {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.setViewportSize({ width, height: 1000 })
  await app.goto('/')
  await expect(app.ui.getByRole('heading', { name: 'Select your ChatGPT file' })).toBeVisible({ timeout: 90000 })
  const fileChooserPromise = page.waitForEvent('filechooser')
  await app.ui.getByText('Choose file').click()
  await (await fileChooserPromise).setFiles(path.join(__dirname, 'chatgpt.zip'))
  await app.ui.getByText('Continue').click()
  await expect(app.ui.getByRole('heading', { name: 'Your ChatGPT data' })).toBeVisible({ timeout: 60000 })
  return errors
}

const list = (app: App) => app.ui.getByRole('button', { name: /^Delete conversation: / })
const openConversation = async (app: App, title: string) =>
  await app.ui.getByRole('button', { name: new RegExp(`^${title}`) }).first().click()

test('the explorer lists every conversation and names what could not be read', async ({ page, app }) => {
  const errors = await openConsentPage(page, app)
  await expect(app.ui.getByRole('note')).toContainText('Conversations: 1')
  await expect(app.ui.getByRole('note')).toContainText('Messages: 1')
  await expect(app.ui.getByText('Your data contains 15 conversations')).toBeVisible()
  await expect(list(app)).toHaveCount(15)
  // Two conversations with the same title stay apart.
  await expect(app.ui.getByRole('button', { name: 'Delete conversation: New chat' })).toHaveCount(2)
  expect(errors).toEqual([])
})

test('a conversation shows its thoughts, a hidden reply and its sources', async ({ page, app }) => {
  await openConsentPage(page, app)
  await openConversation(app, 'Sourdough starter on holiday')
  await expect(app.ui.getByText('Considering fridge storage')).toBeVisible()
  await expect(app.ui.getByText('Put it in the freezer.')).toBeVisible()
  await expect(app.ui.getByText('Hidden', { exact: true })).toBeVisible()
  await app.ui.getByRole('button', { name: 'Sources' }).first().click()
  await expect(app.ui.getByText('Storing a starter').first()).toBeVisible()
})

test('a content type the extractor does not read says so', async ({ page, app }) => {
  await openConsentPage(page, app)
  await openConversation(app, 'What plant is this?')
  await expect(app.ui.getByText('Content not shown: code')).toBeVisible()
})

test('the search lists whole conversations with a matching message, marked', async ({ page, app }) => {
  await openConsentPage(page, app)
  await app.ui.getByRole('searchbox').fill('umbrella')
  await expect(app.ui.getByText('1 of 15 conversations has messages that match your search or filters')).toBeVisible()
  await expect(list(app)).toHaveCount(1)
  // The whole conversation, its question too.
  await expect(app.ui.getByText('Plan a rainy Saturday in Utrecht')).toBeVisible()
})

test('a removed message can be restored, a deleted conversation undone, and neither is donated', async ({ page, app }) => {
  await openConsentPage(page, app)
  await openConversation(app, 'Sourdough starter on holiday')
  await app.ui.getByRole('button', { name: 'Remove message' }).last().click()
  await expect(app.ui.getByText('<message removed>')).toBeVisible()
  await app.ui.getByRole('button', { name: 'Restore message' }).click()
  await expect(app.ui.getByText('<message removed>')).toHaveCount(0)

  await app.ui.getByRole('button', { name: 'Delete conversation: Partly damaged' }).click()
  await expect(list(app)).toHaveCount(14)
  await app.ui.getByRole('button', { name: 'Undo' }).click()
  await expect(list(app)).toHaveCount(15)

  // Removed for good this time: a message and a whole conversation.
  await app.ui.getByRole('button', { name: 'Remove message' }).last().click()
  await app.ui.getByRole('button', { name: 'Delete conversation: Partly damaged' }).click()
  const submitted = new Promise<string | null>((resolve) => {
    void page.route('/data-submission', async (route) => {
      await route.fulfill({ json: { ok: true } })
      resolve(route.request().postData())
    })
  })
  await app.ui.getByText('Yes, share for research', { exact: true }).click()
  const tables = JSON.parse(JSON.parse((await submitted)!).data)
  const conversations = tables.find((t: any) => 'chatgpt_conversations' in t)
  const messages = conversations.chatgpt_conversations.map((row: any) => row.message)
  expect(messages).not.toContain('Is this message kept?')
  expect(messages).not.toContain('Yes: spread a thin layer on baking paper, let it dry fully, crumble it and keep it in a closed jar.')
  expect(conversations['deleted row count']).toEqual('3')
  expect(conversations['extraction errors']).toEqual({ SkippedConversation: 1, SkippedMessage: 1 })
})

test('the tiles describe the whole table: a deletion changes them, the search does not', async ({ page, app }) => {
  const errors = await openConsentPage(page, app)
  await expect(app.ui.getByRole('heading', { name: 'Your ChatGPT use at a glance' })).toBeVisible()
  const conversations = app.ui.getByRole('region', { name: 'Conversations', exact: true })
  const count = conversations.locator('p').first()
  await expect(count).toHaveText('15')
  await expect(app.ui.getByRole('region', { name: 'A conversation usually has' })).toContainText('messages')

  await app.ui.getByRole('searchbox').fill('umbrella')
  await expect(list(app)).toHaveCount(1)
  await expect(count).toHaveText('15')
  await app.ui.getByRole('searchbox').fill('')

  await app.ui.getByRole('button', { name: 'Delete conversation: Partly damaged' }).click()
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

test('on a phone the list and the open conversation take turns', async ({ page, app }) => {
  const errors = await openConsentPage(page, app, 390)
  await app.ui.getByRole('button', { name: 'Open conversation: Weekend in Utrecht' }).click()
  await expect(app.ui.getByText('Plan a rainy Saturday in Utrecht')).toBeVisible()
  await app.ui.getByRole('button', { name: 'Back' }).click()
  await expect(list(app)).toHaveCount(15)
  expect(errors).toEqual([])
})

for (const { width, step } of [{ width: 1280, step: 'chatgpt-explorer' }, { width: 390, step: 'chatgpt-explorer-phone' }]) {
  test(`axe: ${step}`, async ({ page, app, embedded }, testInfo) => {
    test.skip(!embedded, 'axe scans run in the embedded project (see tests/support/axe.ts)')
    await openConsentPage(page, app, width)
    // A conversation with a map, news and product cards, entity chips and sources.
    await openConversation(app, width < 640 ? 'Open conversation: Weekend in Utrecht' : 'Weekend in Utrecht')
    await expect(app.ui.getByText('Plan a rainy Saturday in Utrecht')).toBeVisible()
    await expectA11yBaseline(page, step, testInfo)
  })
}

test('links that open a new tab say so to screen readers', async ({ page, app }) => {
  await openConsentPage(page, app)
  await openConversation(app, 'Weekend in Utrecht')
  await expect(app.ui.getByRole('link', { name: /Canal festival moves indoors.*\(opens in a new tab\)$/ })).toBeVisible()
})
