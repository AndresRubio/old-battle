import { useState } from 'react'
import { t, useLang } from '../../i18n/lang'

/** The text typed into one magic-item picker's search and max-points fields. */
export interface ItemFilter {
  query: string
  maxPts: string
  setQuery: (v: string) => void
  setMaxPts: (v: string) => void
}

/** Held by EntryRow, so collapsing the entry keeps what was typed. */
export function useItemFilter(): ItemFilter {
  const [query, setQuery] = useState('')
  const [maxPts, setMaxPts] = useState('')
  return { query, maxPts, setQuery, setMaxPts }
}

export function ItemFilterFields({ filter }: { filter: ItemFilter }) {
  const [lang] = useLang()
  return (
    <div className="mi-filter">
      <input
        type="search"
        className="mi-filter-search"
        placeholder={t('searchItems', lang)}
        value={filter.query}
        onChange={(e) => filter.setQuery(e.target.value)}
        aria-label={t('searchItems', lang)}
      />
      <input
        type="number"
        min={0}
        step={5}
        className="mi-filter-pts"
        placeholder={t('maxPts', lang)}
        value={filter.maxPts}
        onChange={(e) => filter.setMaxPts(e.target.value)}
        aria-label={t('maxPts', lang)}
      />
    </div>
  )
}
