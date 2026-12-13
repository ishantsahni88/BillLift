// Canada-only regions (provinces + territories). "State" filters in the UI
// use these subdivisions. Currency is CAD everywhere.

export interface Subdivision {
  code: string
  name: string
  /** Tile-map position (percent-ish grid coords for RegionMap). */
  tile: { x: number; y: number }
}

export const SUBDIVISIONS: Subdivision[] = [
  { code: 'YT', name: 'Yukon', tile: { x: 0, y: 0 } },
  { code: 'NT', name: 'Northwest Territories', tile: { x: 1, y: 0 } },
  { code: 'NU', name: 'Nunavut', tile: { x: 2, y: 0 } },
  { code: 'BC', name: 'British Columbia', tile: { x: 0, y: 1 } },
  { code: 'AB', name: 'Alberta', tile: { x: 1, y: 1 } },
  { code: 'SK', name: 'Saskatchewan', tile: { x: 2, y: 1 } },
  { code: 'MB', name: 'Manitoba', tile: { x: 3, y: 1 } },
  { code: 'ON', name: 'Ontario', tile: { x: 4, y: 1 } },
  { code: 'QC', name: 'Quebec', tile: { x: 5, y: 1 } },
  { code: 'NL', name: 'Newfoundland and Labrador', tile: { x: 6, y: 0 } },
  { code: 'NB', name: 'New Brunswick', tile: { x: 6, y: 1 } },
  { code: 'NS', name: 'Nova Scotia', tile: { x: 6, y: 2 } },
  { code: 'PE', name: 'Prince Edward Island', tile: { x: 5, y: 2 } },
]

export const SUBDIVISION_CODES = SUBDIVISIONS.map(s => s.code)
export const SUBDIVISION_BY_CODE: Record<string, Subdivision> = Object.fromEntries(
  SUBDIVISIONS.map(s => [s.code, s])
)

export function isSubdivisionCode(v: unknown): v is string {
  return typeof v === 'string' && SUBDIVISION_CODES.includes(v.toUpperCase())
}

/** Normalize user input to a subdivision code, or null if not a Canadian province/territory. */
export function normalizeProvince(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const code = v.trim().toUpperCase()
  return SUBDIVISION_CODES.includes(code) ? code : null
}

export function provinceName(code: string | null | undefined): string | null {
  if (!code) return null
  return SUBDIVISION_BY_CODE[code.toUpperCase()]?.name ?? null
}
