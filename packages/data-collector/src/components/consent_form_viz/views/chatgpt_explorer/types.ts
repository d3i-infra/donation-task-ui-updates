// The shapes the ChatGPT explorer reads from the conversations table's cells. Content references
// and search result groups are as found in ChatGPT's export (message metadata); only the fields
// the explorer uses are typed, and unknown types fall through to ContentReferenceUnknown.

export interface ContentReferenceEntity {
  type: 'entity'
  name?: string
  prompt_text?: string
  entity_data?: { website_url?: string, rating?: number, address?: string } | null
}

export interface WebpageItem {
  title?: string
  url?: string
  attribution?: string
  snippet?: string
  refs?: Array<{ ref_index: number, ref_type: string, turn_index: number }>
  // Additional webpages ChatGPT folded into this citation (e.g. multiple
  // sources backing the same claim). The main `url`/`title`/`attribution`
  // above are the citation's primary link; these are the rest.
  supporting_websites?: Array<{ title?: string, url?: string, attribution?: string, snippet?: string }>
}

export interface ContentReferenceGroupedWebpages {
  type: 'grouped_webpages' | 'webpage'
  items: WebpageItem[]
}

export interface MapEntity {
  name?: string
  entity?: { name?: string, address?: string, rating?: number } | null
}

export interface ContentReferenceMap {
  type: 'map'
  entities?: MapEntity[]
}

export interface ContentReferenceImageGroup {
  type: 'image_group'
  images?: unknown[]
}

export interface ContentReferenceDil {
  type: 'dil'
  name?: string
}

// Backs "url" markers whose second field is a positional reference key
// (e.g. "turn0search0") rather than an inline href. The real href isn't a
// separate field here - it's embedded as markdown in `alt`, e.g.
// "[Data Donation (D3I)](https://datadonation.eu/data-donation/)".
export interface ContentReferenceUrl {
  type: 'url'
  alt?: string
  title?: string
}

// Backs "video" markers (e.g. a cited news video result), despite its own
// type being "alt_text" rather than "video" - same positional-reference-key
// quirk as ContentReferenceUrl above, with the real destination URL embedded
// as markdown in `alt`, e.g.
// "[Nederlanders vrezen massaal voor escalatie Iranconflict (RTL Nieuws)](https://www.rtl.nl/...)".
export interface ContentReferenceAltText {
  type: 'alt_text'
  alt?: string
}

// Backs "navlist" markers: a row of news article cards. Unlike
// grouped_webpages, its items carry no `refs`, so it's matched by position.
// pub_date is a Unix timestamp in seconds.
export interface ContentReferenceNavList {
  type: 'nav_list'
  items?: Array<{ title?: string, url?: string, attribution?: string, pub_date?: number | null }>
}

// Backs "products" markers: a row of shopping product cards. `cite` is the
// product's ref token (e.g. "turn0product10"), which the marker's own
// selections name. The export has no product link (`url` is empty) and its
// images are hosted by OpenAI, so neither is used.
export interface ProductItem {
  cite?: string
  title?: string
  price?: string | null
  merchants?: string | null
  description?: string | null
  rating?: number | null
  num_reviews?: number | null
  url?: string | null
}

export interface ContentReferenceProducts {
  type: 'products'
  products?: ProductItem[]
}

// Backs an "entity" marker naming a product by its ref token, e.g.
// ["turn0product10","Ferrari drain fitting ..."], rather than a regular
// "entity" entry.
export interface ContentReferenceProductEntity {
  type: 'product_entity'
  alt?: string
  prompt_text?: string
}

export interface ContentReferenceUnknown {
  type: string
  [key: string]: unknown
}

export type ContentReference =
  | ContentReferenceEntity
  | ContentReferenceGroupedWebpages
  | ContentReferenceMap
  | ContentReferenceImageGroup
  | ContentReferenceDil
  | ContentReferenceUrl
  | ContentReferenceAltText
  | ContentReferenceNavList
  | ContentReferenceProducts
  | ContentReferenceProductEntity
  | ContentReferenceUnknown

// Search result group types, as found in ChatGPT export message metadata
// (metadata.search_result_groups). Only the fields we actually use are
// typed; the exact shape of this (currently undocumented) field may vary.

export interface SearchResultEntry {
  url?: string
  title?: string
  snippet?: string
  attribution?: string
}

export interface SearchResultGroup {
  domain?: string
  entries?: SearchResultEntry[]
  items?: SearchResultEntry[]
}

export interface ConversationMessage {
  /** The row's id in the table. */
  id: string
  role: string
  message: string
  model?: string
  /** The time as the consent page shows it (the time column's display). */
  timestamp?: string
  /** The interpreted time in ms, for ordering; undefined when absent or unreadable. */
  sortTime?: number
  references?: ContentReference[]
  sources?: SearchResultGroup[]
  messageId?: string
  reactionTo?: string
  // Set by orderByReactionChain when this message shares its reactionTo with
  // sibling messages (e.g. regenerated replies to the same prompt): 1-based
  // position and total count, so the UI can show "i/N".
  branchIndex?: number
  branchCount?: number
  /** ChatGPT does not show this message: it is on another branch than the one shown. */
  hidden?: boolean
  contentType?: string
  /** The row is deleted from the donated table; shown as a placeholder that can be restored. */
  removed?: boolean
  /** The row is one the search and the figures' chips leave (possibly through its title). */
  inFilter?: boolean
  /** A hit: the row is in the filter and the search's words are in the message itself. */
  matched?: boolean
}

export interface Conversation {
  /** The export's conversation id (titles repeat). */
  key: string
  title: string
  /** When the conversation started, as shown. */
  date?: string
  sortTime?: number
  rowIds: string[]
  messages: ConversationMessage[]
}
