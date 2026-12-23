import type { ReactNode } from 'react'
import type { Army, CompanionMagicItems, MagicItem, RosterEntry, UnitProfile } from '../../data/types'
import { STANDARD_BEARER_ID } from '../../data/unitOptions'
import { eligibleMagicStandards, filterMagicItems, magicStandardNeedsBearer } from '../../rules/entryView'
import { canCarryMagicBanner, isMagicItemAllowed, magicItemAllowance, usedMagicItemSlots } from '../../rules/magicItems'
import { carriedMagicItems, companionCarriedItems, magicStandardPoints, pageItems } from '../../rules/points'
import type { EntryActions } from '../../state/rosterOps'
import { CATEGORY_LABEL, CATEGORY_ORDER, companionName, t, useLang } from '../../i18n/lang'
import type { OpenPopup } from './EntryPopup'
import { ItemFilterFields, type ItemFilter } from './itemFilter'
import { MagicItemBody, MagicItemRow } from './MagicItemRow'

interface Props {
  entry: RosterEntry
  unit: UnitProfile
  army: Army
  filter: ItemFilter
  actions: EntryActions
  onInfo: OpenPopup
}

function NoItemsMatch() {
  const [lang] = useLang()
  return <p className="muted small">{t('noItemsMatch', lang)}</p>
}

/** The army's items that pass the filter, under their category titles. */
function ItemsByCategory({ army, filter, renderItem }: { army: Army; filter: ItemFilter; renderItem: (item: MagicItem) => ReactNode }) {
  const [lang] = useLang()
  const matching = filterMagicItems(army.magicItems, filter.query, filter.maxPts)
  const groups = CATEGORY_ORDER.map((category) => ({ category, items: matching.filter((i) => i.category === category) }))
    .filter((g) => g.items.length > 0)
  if (groups.length === 0) return <NoItemsMatch />
  return (
    <>
      {groups.map(({ category, items }) => (
        <div key={category} className="mi-group">
          <div className="mi-group-title">{CATEGORY_LABEL[lang][category]}</div>
          {items.map(renderItem)}
        </div>
      ))}
    </>
  )
}

/** A character's own magic items: what is carried, then the whole pool. */
export function CharacterItemPicker({ entry, unit, army, filter, actions, onInfo }: Props) {
  const [lang] = useLang()
  // Fixed items (OLD-63) first, then the user's picks: what the entry carries.
  const carried = carriedMagicItems(entry, unit, army)
  const allowance = magicItemAllowance(entry, unit)
  // A character with no slots gets no list, only what he still holds, to take it off.
  if (allowance <= 0 && carried.length === 0) return null

  // A Dwarf's own items stay listed when he leaves them out, to take them back.
  const own = pageItems(entry, unit, army)
  const fixedItems = new Map(own.map((c) => [c.item.id, c]))
  const listed = [...own, ...carried.filter((c) => !c.fixed)]
  // Blocked: an item the character's page does not allow (OLD-69), or a magic
  // banner on anyone but the Battle Standard Bearer (FAQ v2.20 §23.2).
  const blockedReason = (item: MagicItem) => {
    if (!isMagicItemAllowed(unit, item.id)) return t('itemNotForCharacter', lang)
    if (item.category === 'banner' && !canCarryMagicBanner(entry, unit)) return t('bannerBsbOnly', lang)
    return undefined
  }
  const renderItem = (item: MagicItem) => (
    <MagicItemRow
      key={item.id}
      item={item}
      fixed={fixedItems.get(item.id)}
      picked={carried.some((c) => c.item.id === item.id)}
      optional={unit.fixedItemsOptional}
      blockedReason={blockedReason(item)}
      onToggle={actions.toggleMagicItem}
      onInfo={onInfo}
    />
  )
  return (
    <div className="opt-group">
      <span className="opt-label">
        {t('magicItems', lang)}{' '}
        {/* Slots in use: carried items plus runic items such as a Dwarf rune group (OLD-69). */}
        <span className="muted small">({usedMagicItemSlots(entry, unit, army, carried)}/{allowance})</span>
      </span>
      {listed.length > 0 && (
        <div className="mi-selected">
          <div className="mi-group-title">{t('selectedItems', lang)}</div>
          {listed.map((c) => renderItem(c.item))}
        </div>
      )}
      {allowance > 0 && (
        <>
          <ItemFilterFields filter={filter} />
          <div className="magic-items">
            <ItemsByCategory army={army} filter={filter} renderItem={renderItem} />
          </div>
        </>
      )}
    </div>
  )
}

/** The fixed companion's own item slot (Niblit, OLD-72). */
export function CompanionItemPicker({ entry, unit, army, companion, filter, actions, onInfo }: Props & { companion: CompanionMagicItems }) {
  const [lang] = useLang()
  const picked = entry.companionMagicItemIds ?? []
  return (
    <div className="opt-group companion-items">
      <span className="opt-label">
        {companionName(companion, lang)}: {t('magicItems', lang)}{' '}
        <span className="muted small">({companionCarriedItems(entry, unit, army).length}/{companion.slots})</span>
      </span>
      <ItemFilterFields filter={filter} />
      <div className="companion-mi-list">
        <ItemsByCategory
          army={army}
          filter={filter}
          renderItem={(item) => (
            <MagicItemRow
              key={item.id}
              item={item}
              picked={picked.includes(item.id)}
              blockedReason={item.category === 'banner' && !companion.isBSB ? t('bannerBsbOnly', lang) : undefined}
              onToggle={actions.toggleCompanionMagicItem}
              onInfo={onInfo}
            />
          )}
        />
      </div>
    </div>
  )
}

/** A regiment the army list allows may take one banner, carried by its standard bearer. */
export function MagicStandardPicker({ entry, unit, army, filter, actions, onInfo }: Props) {
  const [lang] = useLang()
  if (!unit.magicStandard) return null
  // A unit that has a standard bearer to buy must buy it before it can carry a
  // banner; one that carries the standard itself (a howdah, a farm machine)
  // picks straight from the list.
  const hasBearer = !magicStandardNeedsBearer(unit) || entry.optionIds.includes(STANDARD_BEARER_ID)
  const price = (item: MagicItem) => magicStandardPoints(unit, item)
  const standards = filterMagicItems(eligibleMagicStandards(unit, army), filter.query, filter.maxPts, price)
  const radio = (id: string | null) => (
    <input
      type="radio"
      name={`${entry.id}-std`}
      checked={id === null ? !entry.magicStandardId : entry.magicStandardId === id}
      onChange={() => actions.selectMagicStandard(id)}
    />
  )
  return (
    <div className="opt-group">
      <span className="opt-label">{t('magicStandard', lang)}</span>
      {!hasBearer ? (
        <p className="muted small">{t('magicStandardNeedsBearer', lang)}</p>
      ) : (
        <>
          <ItemFilterFields filter={filter} />
          <div className="magic-items">
            <label className="mi-item">
              {radio(null)}
              <span className="mi-body">
                <span className="mi-head">
                  <span className="mi-name-wrap">
                    <span className="mi-name">{t('magicStandardNone', lang)}</span>
                  </span>
                </span>
              </span>
            </label>
            {standards.length === 0 && <NoItemsMatch />}
            {standards.map((item) => (
              <label key={item.id} className="mi-item">
                {radio(item.id)}
                <MagicItemBody item={item} price={`${price(item)} ${t('pts', lang)}`} onInfo={onInfo} />
              </label>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
