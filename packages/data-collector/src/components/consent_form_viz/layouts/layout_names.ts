// Names of the consent-page layouts and how one is chosen (ADR-0047). Kept free
// of component imports so it can be unit-tested and read by the Python test
// that pins it to CONSENT_LAYOUTS in packages/python/port/api/d3i_props.py.

export const CONSENT_LAYOUT_NAMES = ['single_page', 'compact', 'paged'] as const
export type ConsentLayoutName = typeof CONSENT_LAYOUT_NAMES[number]

export const DEFAULT_CONSENT_LAYOUT: ConsentLayoutName = 'single_page'

/** The platform's choice, as Python sends it (platform_info.consent_layout). */
export interface ConsentLayoutConfig {
  default?: string
  smallScreen?: string
}

export function isConsentLayoutName (name: unknown): name is ConsentLayoutName {
  return (CONSENT_LAYOUT_NAMES as readonly unknown[]).includes(name)
}

/**
 * The layout to use: the small-screen one on a small screen when configured,
 * otherwise the default. An unknown name falls back to the default layout, so
 * a bad config never blocks a participant.
 */
export function pickLayoutName (config: ConsentLayoutConfig | undefined, smallScreen: boolean): ConsentLayoutName {
  const name = (smallScreen ? config?.smallScreen : undefined) ?? config?.default ?? DEFAULT_CONSENT_LAYOUT
  if (isConsentLayoutName(name)) return name
  console.error(`consent_form_viz: unknown consent layout ${JSON.stringify(name)}, using ${DEFAULT_CONSENT_LAYOUT}`)
  return DEFAULT_CONSENT_LAYOUT
}
