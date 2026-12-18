import type { MagicLore } from '../data/lores'
import { t, type Lang, loreName, spellName, spellDesc } from '../i18n/lang'

interface Props {
  lore: MagicLore
  lang: Lang
  onClose: () => void
}

/** Popup listing every spell of a lore, opened from the ⓘ beside the lore's radio. */
export function LoreDialog({ lore, lang, onClose }: Props) {
  const cvLabel = lang === 'es' ? 'Valor de lanzamiento' : 'Casting value'
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal modal-rule modal-lore" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <span className="rule-kicker">{t('loreOfMagic', lang)}</span>
            <h3>{loreName(lore, lang)}</h3>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        <ul className="lore-spells">
          {lore.spells.map((spell, i) => (
            <li key={i} className="lore-spell">
              <div className="lore-spell-head">
                <span className="lore-spell-name">{spellName(spell, lang)}</span>
                {spell.castingValue != null && (
                  <span className="spell-cv" title={cvLabel}>
                    {spell.castingValue}
                  </span>
                )}
              </div>
              <p className="rule-body">{spellDesc(spell, lang)}</p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
