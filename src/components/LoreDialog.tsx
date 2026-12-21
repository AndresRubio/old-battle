import type { MagicLore } from '../data/lores'
import { Modal } from './Modal'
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
    <Modal kicker={t('loreOfMagic', lang)} title={loreName(lore, lang)} className="modal-rule modal-lore" onClose={onClose}>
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
    </Modal>
  )
}
