import { PropsUITableRow } from '../../types'
import { Interpretation } from '../../visualizations/visualizationDataFunctions/interpretTimestamp'
import { ContentReference, Conversation, ConversationMessage, SearchResultGroup } from './types'

/**
 * The columns of ChatGPT's conversations table that the explorer reads: the headers
 * `conversations_to_df` writes (packages/python/port/platforms/chatgpt.py). A test keeps the two
 * equal (test_chatgpt_explorer_columns_match_typescript.py). The explorer is made for this one
 * table; a table without these columns is shown as a plain table (chatgpt_explorer.tsx).
 */
export const CHATGPT_COLUMNS = {
  conversationId: 'conversation id',
  title: 'conversation title',
  role: 'role',
  message: 'message',
  contentType: 'content type',
  model: 'model',
  time: 'time',
  messageId: 'message id',
  reactionTo: 'reaction to',
  hidden: 'hidden',
  references: 'content references',
  sources: 'search_result_groups',
} as const

type ColumnKey = keyof typeof CHATGPT_COLUMNS

/** Where each explorer column sits in the table, or undefined when one is missing. */
export function chatgptColumns (head: readonly string[]): Record<ColumnKey, number> | undefined {
  const positions = {} as Record<ColumnKey, number>
  for (const [key, name] of Object.entries(CHATGPT_COLUMNS) as Array<[ColumnKey, string]>) {
    const index = head.indexOf(name)
    if (index < 0) return undefined
    positions[key] = index
  }
  return positions
}

export interface TimeReading {
  /** The time as the consent page shows it (cell_display.ts), '' when absent. */
  shown: string
  /** The interpreter's reading, for ordering and the conversation's date. */
  interpretation: Interpretation
}

interface Input {
  head: readonly string[]
  /** Every row, deleted ones too: a deleted message stays as a placeholder that can be restored. */
  allRows: readonly PropsUITableRow[]
  /** The ids of the rows not deleted. */
  presentIds: ReadonlySet<string>
  /** The ids of the rows the search and the figures' chips leave; undefined when nothing filters. */
  matchedIds?: ReadonlySet<string>
  /** The search's words (search_rows.ts searchTerms); empty without a search. */
  searchWords?: readonly string[]
  readTime: (raw: string) => TimeReading
}

/**
 * The table's rows as conversations (ADR-0050: the explorer restructures the rows, it never
 * hides one). A conversation is shown whole, deleted messages as placeholders; one whose every
 * message is deleted is left out (its rows come back with Undo). While a search or chip filters,
 * only the conversations holding a matching row are shown, still whole. A message is marked as a
 * hit only when the search's words are in the message itself (its text, references or sources),
 * not when the row matched through its conversation's title. Conversations come newest first,
 * their messages along the reply chain.
 */
export function conversationData ({ head, allRows, presentIds, matchedIds, searchWords = [], readTime }: Input): Conversation[] {
  const col = chatgptColumns(head)
  if (col === undefined) return []
  const byKey = new Map<string, Conversation>()
  const words = searchWords.map((w) => w.toLowerCase())

  for (const row of allRows) {
    const cell = (key: ColumnKey): string => row.cells[col[key]] ?? ''
    const title = cell('title')
    // Grouped by the export's conversation id: titles repeat ("New chat").
    const key = cell('conversationId') !== '' ? cell('conversationId') : `title:${title}`
    const time = readTime(cell('time'))
    const message: ConversationMessage = {
      id: row.id,
      role: cell('role'),
      message: cell('message'),
      model: cell('model') !== '' ? cell('model') : undefined,
      timestamp: time.shown !== '' ? time.shown : undefined,
      sortTime: instantOf(time.interpretation),
      references: parseList<ContentReference>(cell('references')),
      sources: parseList<SearchResultGroup>(cell('sources')),
      messageId: cell('messageId'),
      reactionTo: cell('reactionTo'),
      hidden: isTrue(cell('hidden')),
      contentType: cell('contentType') !== '' ? cell('contentType') : undefined,
      removed: !presentIds.has(row.id),
      inFilter: matchedIds?.has(row.id) ?? false,
      matched: (matchedIds?.has(row.id) ?? false) &&
        words.every((w) => [cell('message'), cell('references'), cell('sources')].some((c) => c.toLowerCase().includes(w))),
    }
    let conversation = byKey.get(key)
    if (conversation === undefined) {
      conversation = { key, title, rowIds: [], messages: [] }
      byKey.set(key, conversation)
    }
    conversation.rowIds.push(row.id)
    conversation.messages.push(message)
  }

  const conversations: Conversation[] = []
  for (const conversation of byKey.values()) {
    if (conversation.messages.every((m) => m.removed === true)) continue
    if (matchedIds !== undefined && !conversation.messages.some((m) => m.inFilter === true && m.removed !== true)) continue
    conversation.messages = orderByReactionChain(conversation.messages)
    const first = conversation.messages.reduce<ConversationMessage | undefined>(
      (best, m) => m.sortTime !== undefined && (best?.sortTime === undefined || m.sortTime < best.sortTime) ? m : best,
      undefined
    )
    conversation.date = first?.timestamp
    conversation.sortTime = first?.sortTime
    conversations.push(conversation)
  }
  // Newest first, as ChatGPT lists them; conversations without a time last.
  conversations.sort((a, b) => (b.sortTime ?? -Infinity) - (a.sortTime ?? -Infinity))
  return conversations
}

function instantOf (interpretation: Interpretation): number | undefined {
  if (interpretation.status === 'instant') return interpretation.epochMs
  if (interpretation.status === 'local') return interpretation.wallClockMs
  return undefined
}

// The hidden column arrives as the DataFrame's boolean in its text form.
function isTrue (cell: string): boolean {
  return cell === 'true' || cell === 'True'
}

function parseList<T> (cell: string): T[] | undefined {
  if (cell === '') return undefined
  try {
    const parsed: unknown = JSON.parse(cell)
    return Array.isArray(parsed) && parsed.length > 0 ? parsed as T[] : undefined
  } catch {
    return undefined
  }
}

function compareByTime (a: ConversationMessage, b: ConversationMessage): number {
  return (a.sortTime ?? -Infinity) - (b.sortTime ?? -Infinity)
}

// Reconstructs conversation order by following the messageId/reactionTo reply
// chain, rather than sorting by timestamp. A message whose reactionTo isn't
// the messageId of another message in this conversation (e.g. it points at
// the synthetic "client-created-root") is treated as a root. Any message the
// traversal can't reach (malformed or cyclic data) is appended at the end so
// nothing silently disappears.
//
// Sibling branches - several replies to the same message, e.g. a regenerated
// reply, a reply to an edited prompt, or the two replies ChatGPT offers to
// compare - stay together right under their parent: first the branch the
// conversation continues on, then each other branch with everything that
// followed on it, and only then the continuation. The continuing branch is
// the one not marked hidden; without hidden flags (or among hidden
// branches), the one with the most messages below it.
export function orderByReactionChain (messages: ConversationMessage[]): ConversationMessage[] {
  const byMessageId = new Map<string, ConversationMessage>()
  for (const msg of messages) {
    if (msg.messageId != null && msg.messageId !== '') byMessageId.set(msg.messageId, msg)
  }

  const childrenOf = new Map<string, ConversationMessage[]>()
  const roots: ConversationMessage[] = []

  for (const msg of messages) {
    const parentId = msg.reactionTo
    if (parentId != null && byMessageId.has(parentId)) {
      const siblings = childrenOf.get(parentId) ?? []
      siblings.push(msg)
      childrenOf.set(parentId, siblings)
    } else {
      roots.push(msg)
    }
  }
  roots.sort(compareByTime)
  for (const siblings of childrenOf.values()) siblings.sort(compareByTime)

  // Label sibling branches with their position, so the message list can show
  // "Version i of N" instead of flattening alternates into one sequence.
  for (const siblings of childrenOf.values()) {
    if (siblings.length <= 1) continue
    siblings.forEach((msg, i) => {
      msg.branchIndex = i + 1
      msg.branchCount = siblings.length
    })
  }

  const childrenOfMsg = (msg: ConversationMessage): ConversationMessage[] => childrenOf.get(msg.messageId ?? '') ?? []

  const sizes = new Map<ConversationMessage, number>()
  const subtreeSize = (msg: ConversationMessage): number => {
    const known = sizes.get(msg)
    if (known != null) return known
    // Provisional entry, so a cycle in malformed data can't recurse forever.
    sizes.set(msg, 1)
    const size = childrenOfMsg(msg).reduce((sum, child) => sum + subtreeSize(child), 1)
    sizes.set(msg, size)
    return size
  }

  // Ties go to the earliest sibling (the list is sorted by time).
  const continuingBranch = (siblings: ConversationMessage[]): ConversationMessage => {
    const shown = siblings.filter(msg => !(msg.hidden ?? false))
    const candidates = shown.length > 0 ? shown : siblings
    return candidates.reduce((best, msg) => subtreeSize(msg) > subtreeSize(best) ? msg : best)
  }

  const ordered: ConversationMessage[] = []
  const visited = new Set<ConversationMessage>()

  const visit = (msg: ConversationMessage): void => {
    if (visited.has(msg)) return
    visited.add(msg)
    ordered.push(msg)
    visitReplies(msg)
  }

  const visitReplies = (parent: ConversationMessage): void => {
    const replies = childrenOfMsg(parent)
    if (replies.length === 0) return
    const main = continuingBranch(replies)
    const mainIsNew = !visited.has(main)
    if (mainIsNew) {
      visited.add(main)
      ordered.push(main)
    }
    for (const reply of replies) {
      if (reply !== main) visit(reply)
    }
    if (mainIsNew) visitReplies(main)
  }

  for (const root of roots) visit(root)
  for (const msg of messages) {
    if (!visited.has(msg)) ordered.push(msg)
  }

  return ordered
}
