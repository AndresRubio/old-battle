import type { EquipmentOption, MagicItem } from '../../data/types'
import type { MagicLore, Spell } from '../../data/lores'
import type { RuleDef } from '../../data/rules'
import { CATEGORY_LABEL, loreName, magicItemDesc, magicItemName, optionInfo, optionText, spellDesc, spellName, t, useLang } from '../../i18n/lang'
import { InfoDialog } from '../InfoDialog'
import { LoreDialog } from '../LoreDialog'
import { RuleDialog } from '../RuleDialog'

/** What an entry's popup is explaining. An entry shows one popup at a time. */
export type PopupContent =
  | { kind: 'rule'; rule: RuleDef }
  | { kind: 'item'; item: MagicItem }
  | { kind: 'option'; option: EquipmentOption }
  | { kind: 'lore'; lore: MagicLore }
  | { kind: 'spell'; spell: Spell; lore: MagicLore }

export type OpenPopup = (content: PopupContent) => void

interface Props {
  content: PopupContent
  onClose: () => void
}

export function EntryPopup({ content, onClose }: Props) {
  const [lang] = useLang()
  const noDescription = lang === 'es' ? 'Sin descripción.' : 'No description.'
  switch (content.kind) {
    case 'rule':
      return <RuleDialog rule={content.rule} lang={lang} onClose={onClose} />
    case 'lore':
      return <LoreDialog lore={content.lore} lang={lang} onClose={onClose} />
    case 'item':
      return (
        <InfoDialog
          kicker={CATEGORY_LABEL[lang][content.item.category]}
          title={magicItemName(content.item, lang)}
          body={magicItemDesc(content.item, lang) ?? noDescription}
          onClose={onClose}
        />
      )
    case 'spell':
      return (
        <InfoDialog
          kicker={loreName(content.lore, lang)}
          title={spellName(content.spell, lang)}
          body={spellDesc(content.spell, lang)}
          onClose={onClose}
        />
      )
    case 'option': {
      const info = optionInfo(content.option, lang)
      const title = optionText(content.option.name, lang)
      // The article title, unless it just repeats the option's own name.
      const kicker = info?.kicker && info.kicker.toLowerCase() !== title.toLowerCase() ? info.kicker : t('options', lang)
      return <InfoDialog kicker={kicker} title={title} body={info?.body ?? noDescription} onClose={onClose} />
    }
  }
}
