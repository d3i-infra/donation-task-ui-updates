import { CHATGPT_COLUMNS, conversationData, TimeReading } from './conversation_data'
import { PropsUITableRow } from '../../types'

const HEAD = Object.values(CHATGPT_COLUMNS)

interface Msg { id: string, conv: string, title?: string, role?: string, text?: string, time?: number, parent?: string, hidden?: boolean }

function row ({ id, conv, title = conv, role = 'user', text = id, time = 0, parent = 'client-created-root', hidden = false }: Msg): PropsUITableRow {
  const values: Record<string, string> = {
    'conversation id': conv,
    'conversation title': title,
    role,
    message: text,
    'content type': 'text',
    model: role === 'assistant' ? 'gpt-6' : '',
    time: String(time),
    'message id': id,
    'reaction to': parent,
    hidden: hidden ? 'True' : 'False',
    'content references': '[]',
    search_result_groups: '[]',
  }
  return { id: `row-${id}`, cells: HEAD.map((name) => values[name]) }
}

const readTime = (raw: string): TimeReading => ({ shown: `t${raw}`, interpretation: { status: 'instant', epochMs: Number(raw) * 1000 } })

function build (rows: PropsUITableRow[], { deleted = [], matched, words = [] }: { deleted?: string[], matched?: string[], words?: string[] } = {}) {
  return conversationData({
    head: HEAD,
    allRows: rows,
    presentIds: new Set(rows.map((r) => r.id).filter((id) => !deleted.includes(id))),
    matchedIds: matched === undefined ? undefined : new Set(matched),
    searchWords: words,
    readTime,
  })
}

const ROWS = [
  row({ id: 'a1', conv: 'A', title: 'New chat', time: 10 }),
  row({ id: 'a2', conv: 'A', title: 'New chat', role: 'assistant', time: 11, parent: 'a1' }),
  row({ id: 'b1', conv: 'B', title: 'New chat', time: 20 }),
  row({ id: 'b2', conv: 'B', title: 'New chat', role: 'assistant', time: 21, parent: 'b1' }),
  row({ id: 'b0', conv: 'B', title: 'New chat', role: 'assistant', time: 22, parent: 'b1', hidden: true }),
]

describe('conversationData', () => {
  it('groups by conversation id, not title, newest conversation first', () => {
    const conversations = build(ROWS)
    expect(conversations.map((c) => c.key)).toEqual(['B', 'A'])
    expect(conversations.map((c) => c.title)).toEqual(['New chat', 'New chat'])
    expect(conversations[1].date).toBe('t10')
  })

  it('orders messages along the reply chain, with the shown branch first and branches numbered', () => {
    const b = build(ROWS)[0]
    expect(b.messages.map((m) => m.messageId)).toEqual(['b1', 'b2', 'b0'])
    expect(b.messages[1].branchCount).toBe(2)
    expect(b.messages[2].hidden).toBe(true)
  })

  it('keeps a deleted message as a placeholder, and leaves out a conversation with nothing left', () => {
    const one = build(ROWS, { deleted: ['row-a2'] })
    expect(one.find((c) => c.key === 'A')?.messages.map((m) => m.removed)).toEqual([false, true])
    const all = build(ROWS, { deleted: ['row-a1', 'row-a2'] })
    expect(all.map((c) => c.key)).toEqual(['B'])
  })

  it('while filtering, lists the conversations with a matching message, whole, the matches marked', () => {
    const conversations = build(ROWS, { matched: ['row-a2'] })
    expect(conversations.map((c) => c.key)).toEqual(['A'])
    expect(conversations[0].messages.map((m) => m.matched)).toEqual([false, true])
  })

  it('marks a hit only when the search words are in the message itself, not only in its title', () => {
    const rows = [
      row({ id: 'q', conv: 'S', title: 'Sourdough tips', text: 'How do I keep it alive?' }),
      row({ id: 'r', conv: 'S', title: 'Sourdough tips', role: 'assistant', text: 'Feed your sourdough weekly.', parent: 'q', time: 1 }),
    ]
    const [conversation] = build(rows, { matched: ['row-q', 'row-r'], words: ['SOURDOUGH'] })
    expect(conversation.messages.map((m) => m.inFilter)).toEqual([true, true])
    expect(conversation.messages.map((m) => m.matched)).toEqual([false, true])
  })

  it('does not list a conversation whose only match is a deleted message', () => {
    expect(build(ROWS, { deleted: ['row-a2'], matched: ['row-a2'] })).toEqual([])
  })

  it('reads the references and sources from their JSON cells', () => {
    const r = row({ id: 'x', conv: 'X' })
    r.cells[HEAD.indexOf('content references')] = '[{"type":"hidden"}]'
    r.cells[HEAD.indexOf('search_result_groups')] = 'not json'
    const [message] = build([r])[0].messages
    expect(message.references).toEqual([{ type: 'hidden' }])
    expect(message.sources).toBeUndefined()
  })

  it('gives nothing for a table without the explorer columns', () => {
    expect(conversationData({ head: ['a'], allRows: [], presentIds: new Set(), readTime })).toEqual([])
  })
})
