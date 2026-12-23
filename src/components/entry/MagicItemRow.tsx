import type { ReactNode } from 'react'
import type { MagicItem } from '../../data/types'
import type { CarriedMagicItem } from '../../rules/points'
import { magicItemName, t, useLang } from '../../i18n/lang'
import type { OpenPopup } from './EntryPopup'
import { InfoButton } from './InfoButton'

interface BodyProps {
  item: MagicItem
  price: string
  fixed?: boolean
  onInfo: OpenPopup
}

/** An item's name, ⓘ, tags and price: the same in every picker. */
export function MagicItemBody({ item, price, fixed, onInfo }: BodyProps) {
  const [lang] = useLang()
  return (
    <span className="mi-body">
      <span className="mi-head">
        <span className="mi-name-wrap">
          <span className="mi-name">{magicItemName(item, lang)}</span>
          <InfoButton
            label={lang === 'es' ? 'Ver texto del objeto' : 'View item text'}
            onClick={() => onInfo({ kind: 'item', item })}
          />
          {item.special && (
            <span className="mi-special-tag">{lang === 'es' ? 'personaje especial' : 'special character'}</span>
          )}
          {fixed && <span className="mi-special-tag mi-fixed-tag">{t('fixedItem', lang)}</span>}
        </span>
        <span className="mi-pts">{price}</span>
      </span>
    </span>
  )
}

interface Props {
  item: MagicItem
  /** Set when the character's page puts the item on every entry (OLD-63). */
  fixed?: CarriedMagicItem
  picked: boolean
  /** The player may leave a `fixed` item out (`fixedItemsOptional`). */
  optional?: boolean
  /** Why this holder may not carry the item, if so. */
  blockedReason?: string
  onToggle: (itemId: string) => void
  onInfo: OpenPopup
}

export function MagicItemRow({ item, fixed, picked, optional, blockedReason, onToggle, onInfo }: Props) {
  const [lang] = useLang()
  // A fixed item is checked, locked, tagged, and priced at this character's page
  // price ("included" when the headline already contains it).
  const price = fixed?.included ? t('includedInCost', lang) : `${fixed ? fixed.points : item.points} ${t('pts', lang)}`
  const locked = Boolean(fixed) && !optional
  const body = <MagicItemBody item={item} price={price} fixed={locked} onInfo={onInfo} />
  if (locked) {
    return (
      <label className="mi-item mi-item-fixed">
        <input type="checkbox" checked disabled readOnly />
        {body}
      </label>
    )
  }
  // Special-character items: consultable (ⓘ) but not freely selectable.
  if (item.special && !fixed) {
    const title = lang === 'es' ? 'Objeto de personaje especial — no seleccionable' : 'Special-character item — not selectable'
    return <UnavailableItem className="mi-item-special" title={title}>{body}</UnavailableItem>
  }
  // A blocked item is greyed out like a special one. A saved roster that already
  // picked it keeps it tickable so the user can drop it; the Muster Check explains why.
  if (blockedReason && !picked) {
    return <UnavailableItem className="mi-item-not-allowed" title={blockedReason}>{body}</UnavailableItem>
  }
  return (
    <label className="mi-item">
      <input type="checkbox" checked={picked} onChange={() => onToggle(item.id)} />
      {body}
    </label>
  )
}

function UnavailableItem({ className, title, children }: { className: string; title: string; children: ReactNode }) {
  return (
    <div className={`mi-item ${className}`} title={title}>
      <span className="mi-checkbox-spacer" aria-hidden="true" />
      {children}
    </div>
  )
}
