'use client'

import { SUBDIVISIONS } from '@/lib/regions'

interface RegionMapProps {
  /** Approved-bill count per province code */
  counts: Record<string, number>
  selected: string | null
  onSelect: (code: string | null) => void
}

/**
 * Tile-grid map of Canada's provinces/territories.
 * One labeled tile per subdivision; tap a tile to filter by that province.
 * Fill intensity grows with approved-bill count. An "All Canada" tile clears.
 */
export function RegionMap({ counts, selected, onSelect }: RegionMapProps) {
  const max = Math.max(1, ...Object.values(counts))
  const maxX = Math.max(...SUBDIVISIONS.map(s => s.tile.x)) + 1
  const maxY = Math.max(...SUBDIVISIONS.map(s => s.tile.y)) + 1

  return (
    <div>
      <div
        className="grid gap-1.5"
        style={{
          gridTemplateColumns: `repeat(${maxX}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${maxY}, minmax(0, 1fr))`,
        }}
        role="group"
        aria-label="Filter by province or territory"
      >
        {SUBDIVISIONS.map(s => {
          const count = counts[s.code] ?? 0
          const intensity = count === 0 ? 0 : 0.25 + 0.75 * (count / max)
          const isActive = selected === s.code
          return (
            <button
              key={s.code}
              onClick={() => onSelect(isActive ? null : s.code)}
              aria-pressed={isActive}
              title={`${s.name} — ${count} bill${count === 1 ? '' : 's'}`}
              className={`rounded-lg border px-1 py-2 min-h-[52px] flex flex-col items-center justify-center transition ${
                isActive
                  ? 'bg-primary text-white border-primary'
                  : 'bg-surface border-subtle text-slate-700 hover:border-primary/50'
              }`}
              style={{
                gridColumnStart: s.tile.x + 1,
                gridRowStart: s.tile.y + 1,
                opacity: isActive ? 1 : 0.55 + 0.45 * intensity,
              }}
            >
              <span className="text-xs font-black leading-none">{s.code}</span>
              <span className={`text-[10px] leading-tight mt-1 ${isActive ? 'text-white/80' : 'text-slate-500'}`}>
                {count}
              </span>
            </button>
          )
        })}
      </div>
      <div className="mt-2 flex items-center justify-between">
        <p className="text-[11px] text-slate-500">Tap a province to filter. Numbers = approved bills.</p>
        {selected && (
          <button
            onClick={() => onSelect(null)}
            className="text-[11px] font-bold text-primary underline"
          >
            All Canada
          </button>
        )}
      </div>
    </div>
  )
}
