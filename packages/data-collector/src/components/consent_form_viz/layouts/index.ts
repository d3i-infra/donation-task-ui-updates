import { ComponentType } from 'react'
import { ConsentLayoutConfig, ConsentLayoutName } from './layout_names'
import { ConsentLayoutProps } from './types'
import { SinglePageLayout } from './single_page'
import { CompactLayout } from './compact'
import { PagedLayout } from './paged'

// The consent-page layouts (ADR-0047). To add one: a component taking
// ConsentLayoutProps, its name in CONSENT_LAYOUT_NAMES (layout_names.ts) and in
// CONSENT_LAYOUTS (packages/python/port/api/d3i_props.py), and an entry here;
// the Record type makes a missing entry a compile error.
export const consentLayouts: Record<ConsentLayoutName, ComponentType<ConsentLayoutProps>> = {
  single_page: SinglePageLayout,
  compact: CompactLayout,
  paged: PagedLayout
}

/**
 * Whether the frame is narrower than 640 px (Tailwind's sm). The frame is as
 * wide as the host's column, so this follows the space the task actually has.
 * Checked once, when the consent page opens.
 */
export function isSmallScreen (): boolean {
  return window.matchMedia('(max-width: 639.98px)').matches
}

/**
 * Dev builds only: `?consent_layout=<name>` replaces the platform's layout on
 * every screen size, to preview a layout locally and in the e2e suite (like
 * the `?locale=` override in App.tsx). Production builds ignore it.
 */
export function devLayoutOverride (): ConsentLayoutConfig | undefined {
  if (!import.meta.env.DEV) return undefined
  const name = new URLSearchParams(window.location.search).get('consent_layout')
  return name != null ? { default: name } : undefined
}
