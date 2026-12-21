import { useState } from 'react'
import type { Army, EquipmentOption, MagicItem, RosterEntry, StatLine, StatNotes } from '../data/types'
import { MAGIC_LORES, getLore, type MagicLore, type Spell } from '../data/lores'
import { carriedMagicItems, companionCarriedItems, countedOptionCount, effectiveStatLine, entryPoints, findUnit, magicStandardPoints, mountOptionCost, unitOptionCost, unmetRequirement } from '../rules/points'
import { canCarryMagicBanner, isMagicItemAllowed, magicItemAllowance, usedMagicItemSlots } from '../rules/magicItems'
import {
  availableLores,
  companionMountProfile,
  eligibleMagicStandards,
  filterMagicItems,
  hasAnyOptions,
  magicStandardNeedsBearer,
  partitionOptions,
  resolveStatNotes,
  shownProfiles,
  signedPoints,
  statCell,
} from '../rules/entryView'
import type { EntryActions } from '../state/rosterOps'
import { useLang, t, type Lang, unitName, profileName, fixedExtraName, companionName, CATEGORY_LABEL, CATEGORY_ORDER, STAT_LABEL, ruleText, optionText, optionInfo, magicItemName, magicItemDesc, loreName, spellName, spellDesc, wizardLevelLabel } from '../i18n/lang'
import { STANDARD_BEARER_ID } from '../data/unitOptions'
import { hasUnitSize } from '../data/unitSize'
import { findRule, type RuleDef } from '../data/rules'
import { RuleDialog } from './RuleDialog'
import { InfoDialog } from './InfoDialog'
import { LoreDialog } from './LoreDialog'
import { NumberInput } from './NumberInput'
import { MountSelector } from './MountSelector'

/** One M/WS/BS/S/T/W/I/A/Ld row, optionally labelled (mount / chariot profile).
 *  Accepts partial profiles (a chariot chassis only has T/W); absent stats show "–".
 *  `notes` prints the book's own token ("5D6", "1D6", "2-10", "Especial") in the
 *  columns the book does not give as a number, INSTEAD of the numeric value. */
function StatLineRow({
  statLine,
  lang,
  label,
  notes,
}: {
  statLine: Partial<StatLine>
  lang: Lang
  label?: string
  notes?: StatNotes
}) {
  return (
    <div className="statline-wrap">
      {label && <span className="stat-profile-label">{label}</span>}
      <div className="statline">
        {(['M', 'WS', 'BS', 'S', 'T', 'W', 'I', 'A', 'Ld'] as const).map((k) => (
          <span key={k} className="stat">
            <span className="stat-k">{STAT_LABEL[lang][k]}</span>
            <span className="stat-v">{statCell(k, statLine, lang, notes)}</span>
          </span>
        ))}
      </div>
    </div>
  )
}

/** Special-rule tags as a compact inline list (used for mount/profile blocks). */
function RuleTags({ rules, lang }: { rules: string[]; lang: Lang }) {
  return (
    <ul className="rule-tags rule-tags-inline">
      {rules.map((rule) => (
        <li key={rule}>
          <span className="rule-tag">{ruleText(rule, lang)}</span>
        </li>
      ))}
    </ul>
  )
}

interface Props {
  entry: RosterEntry
  army: Army
  /** The entry's whole write interface — see rosterOps.entryActions. */
  actions: EntryActions
  canMoveUp: boolean
  canMoveDown: boolean
}

export function EntryRow({ entry, army, actions, canMoveUp, canMoveDown }: Props) {
  const [lang] = useLang()
  const unit = findUnit(army, entry.unitId)
  const [open, setOpen] = useState(false)
  const [activeRule, setActiveRule] = useState<RuleDef | null>(null)
  const [activeItem, setActiveItem] = useState<MagicItem | null>(null)
  const [activeOption, setActiveOption] = useState<EquipmentOption | null>(null)
  const [activeSpell, setActiveSpell] = useState<{ spell: Spell; loreName: string } | null>(null)
  const [activeLore, setActiveLore] = useState<MagicLore | null>(null)
  const [itemQuery, setItemQuery] = useState('')
  const [maxPts, setMaxPts] = useState('')
  // Niblit's picker (OLD-72) narrows on its own, apart from the unit's.
  const [companionQuery, setCompanionQuery] = useState('')
  const [companionMaxPts, setCompanionMaxPts] = useState('')

  // The entry references a unit that no longer exists in the army data (e.g. a
  // saved roster after a data update). Render an explicit, removable row rather
  // than vanishing — otherwise the entry still counts toward points/validation
  // but the user has no way to see or delete it.
  if (!unit) {
    return (
      <li className="entry entry-unknown">
        <div className="entry-main">
          <span className="entry-name">
            <span className="v-icon">✖</span> {t('unknownUnit', lang)} “{entry.unitId}”
          </span>
          <span className="entry-pts">—</span>
          <button className="btn btn-ghost btn-sm btn-danger" onClick={actions.remove} title={t('remove', lang)}>
            ✕
          </button>
        </div>
      </li>
    )
  }

  const sized = hasUnitSize(unit)
  const pts = entryPoints(entry, army)
  // Some options (e.g. O&G shaman wizard levels) replace the whole statLine.
  const statLine = effectiveStatLine(unit, entry.optionIds)
  const { levelOptions, toggleOptions, countedOptions } = partitionOptions(unit)
  const currentLevel = entry.optionIds.find((id) => levelOptions.some((o) => o.id === id)) ?? ''
  const loreIds = availableLores(unit, entry.optionIds)
  const selectedLore = entry.loreId ? getLore(entry.loreId) : undefined
  const allowance = unit.isCharacter ? magicItemAllowance(entry, unit) : 0
  // Fixed items (OLD-63) first, then the user's picks: what the entry carries.
  const carried = unit.isCharacter ? carriedMagicItems(entry, unit, army) : []
  const fixedItems = new Map(carried.filter((c) => c.fixed).map((c) => [c.item.id, c]))
  // Slots in use: carried items plus runic items such as a Dwarf rune group (OLD-69).
  const usedSlots = unit.isCharacter ? usedMagicItemSlots(entry, unit, army, carried) : 0
  const fixedExtras = unit.fixedExtras ?? []
  // The fixed companion's own item slot (Niblit, OLD-72).
  const companion = unit.isCharacter ? unit.companionMagicItems : undefined
  const companionIds = entry.companionMagicItemIds ?? []
  const companionUsed = companionCarriedItems(entry, unit, army).length
  const mounts = unit.mounts ?? []
  const selectedMount = mounts.find((m) => m.id === entry.mountId)
  // Cavalry: pair the rider's own statLine with a mount profile shown as a
  // second row directly beneath it (top = rider, bottom = mount).
  const companionMount = companionMountProfile(unit, selectedMount)
  // Unit magic standard: a regiment the army list allows may take one banner,
  // carried by its standard bearer.
  const standardOptions = eligibleMagicStandards(unit, army)
  const filteredStandards = filterMagicItems(standardOptions, itemQuery, maxPts, (item) => magicStandardPoints(unit, item))
  // A unit that has a standard bearer to buy must buy it before it can carry a
  // banner; one that carries the standard itself (a howdah, a farm machine)
  // picks straight from the list.
  const hasStandardBearer =
    !magicStandardNeedsBearer(unit) || entry.optionIds.includes(STANDARD_BEARER_ID)
  const hasOptions = hasAnyOptions(unit)

  /** One magic-item row: shared by the selected block and the category list. */
  const renderMagicItem = (item: MagicItem, forCompanion = false) => {
    // A fixed item (OLD-63) is carried on every entry: checked, locked, tagged,
    // and priced at this character's page price ("included" when the headline
    // already contains it). The companion's slot (OLD-72) has none.
    const fixed = forCompanion ? undefined : fixedItems.get(item.id)
    const info = (
      <span className="mi-body">
        <span className="mi-head">
          <span className="mi-name-wrap">
            <span className="mi-name">{magicItemName(item, lang)}</span>
            <button
              type="button"
              className="mi-info"
              onClick={(e) => {
                e.preventDefault()
                e.stopPropagation()
                setActiveItem(item)
              }}
              title={lang === 'es' ? 'Ver texto del objeto' : 'View item text'}
              aria-label={lang === 'es' ? 'Ver texto del objeto' : 'View item text'}
            >
              ⓘ
            </button>
            {item.special && (
              <span className="mi-special-tag">
                {lang === 'es' ? 'personaje especial' : 'special character'}
              </span>
            )}
            {fixed && <span className="mi-special-tag mi-fixed-tag">{t('fixedItem', lang)}</span>}
          </span>
          <span className="mi-pts">
            {fixed?.included ? t('includedInCost', lang) : `${fixed ? fixed.points : item.points} ${t('pts', lang)}`}
          </span>
        </span>
      </span>
    )
    if (fixed) {
      return (
        <label key={item.id} className="mi-item mi-item-fixed">
          <input type="checkbox" checked disabled readOnly />
          {info}
        </label>
      )
    }
    // Special-character items: consultable (ⓘ) but not freely selectable.
    if (item.special) {
      return (
        <div
          key={item.id}
          className="mi-item mi-item-special"
          title={lang === 'es' ? 'Objeto de personaje especial — no seleccionable' : 'Special-character item — not selectable'}
        >
          <span className="mi-checkbox-spacer" aria-hidden="true" />
          {info}
        </div>
      )
    }
    // An item this holder may not carry is greyed out like a special one: one
    // the character's page does not allow (OLD-69), or a magic banner on anyone
    // but the Battle Standard Bearer (FAQ v2.20 §23.2). A saved roster that
    // already picked it keeps it tickable so the user can drop it; the Muster
    // Check explains why.
    const picked = (forCompanion ? companionIds : entry.magicItemIds).includes(item.id)
    const bannerBlocked = item.category === 'banner' && !(forCompanion ? companion?.isBSB : canCarryMagicBanner(entry, unit))
    const pageBlocked = !forCompanion && !isMagicItemAllowed(unit, item.id)
    if ((pageBlocked || bannerBlocked) && !picked) {
      return (
        <div
          key={item.id}
          className="mi-item mi-item-not-allowed"
          title={t(pageBlocked ? 'itemNotForCharacter' : 'bannerBsbOnly', lang)}
        >
          <span className="mi-checkbox-spacer" aria-hidden="true" />
          {info}
        </div>
      )
    }
    return (
      <label key={item.id} className="mi-item">
        <input
          type="checkbox"
          checked={picked}
          onChange={() => (forCompanion ? actions.toggleCompanionMagicItem(item.id) : actions.toggleMagicItem(item.id))}
        />
        {info}
      </label>
    )
  }

  const selectedItems = carried.map((c) => c.item)

  // Search + max-points filter, shared by a character's magic items and a
  // regiment's magic standard so both pickers narrow the same way.
  const renderItemFilter = (
    query: string,
    setQuery: (v: string) => void,
    max: string,
    setMax: (v: string) => void,
  ) => (
    <div className="mi-filter">
      <input
        type="search"
        className="mi-filter-search"
        placeholder={t('searchItems', lang)}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        aria-label={t('searchItems', lang)}
      />
      <input
        type="number"
        min={0}
        step={5}
        className="mi-filter-pts"
        placeholder={t('maxPts', lang)}
        value={max}
        onChange={(e) => setMax(e.target.value)}
        aria-label={t('maxPts', lang)}
      />
    </div>
  )
  const itemFilter = renderItemFilter(itemQuery, setItemQuery, maxPts, setMaxPts)

  return (
    <li className={`entry ${entry.isGeneral ? 'entry-general' : ''}`}>
      <div className="entry-main">
        <button className="entry-expand" onClick={() => setOpen((o) => !o)} title={unitName(unit, lang)}>
          <span className="entry-caret">{open ? '▾' : '▸'}</span>
          <span className="entry-name">
            {entry.isGeneral && <span className="general-star" title={t('general', lang)}>★</span>}
            {entry.isBSB && <span className="general-star" title={t('battleStandard', lang)}>⚑</span>}
            {sized ? `${entry.size}× ` : ''}
            {unitName(unit, lang)}
          </span>
        </button>
        <span className="entry-pts">{pts} {t('pts', lang)}</span>
        <div className="entry-actions">
          <button
            className="btn btn-ghost btn-sm entry-btn"
            onClick={actions.moveUp}
            disabled={!canMoveUp}
            title={t('moveUp', lang)}
            aria-label={t('moveUp', lang)}
          >
            ▲
          </button>
          <button
            className="btn btn-ghost btn-sm entry-btn"
            onClick={actions.moveDown}
            disabled={!canMoveDown}
            title={t('moveDown', lang)}
            aria-label={t('moveDown', lang)}
          >
            ▼
          </button>
          <button
            className="btn btn-ghost btn-sm entry-btn"
            onClick={actions.duplicate}
            title={t('duplicate', lang)}
            aria-label={t('duplicate', lang)}
          >
            ⧉
          </button>
          <button
            className="btn btn-ghost btn-sm entry-btn btn-danger"
            onClick={actions.remove}
            title={t('remove', lang)}
            aria-label={t('remove', lang)}
          >
            ✕
          </button>
        </div>
      </div>

      {open && (
        <div className="entry-detail">
          {/* Cavalry shows two labelled rows: the rider's statLine on top and
              the mount's profile directly beneath it. Non-cavalry keeps a single
              unlabelled row. */}
          {statLine && (
            <StatLineRow
              statLine={statLine}
              lang={lang}
              label={companionMount ? t('rider', lang) : undefined}
              notes={resolveStatNotes(unit, lang)}
            />
          )}
          {companionMount && (
            <div className="profile-block">
              <StatLineRow
                statLine={companionMount.statLine}
                lang={lang}
                label={profileName(companionMount, lang)}
                notes={resolveStatNotes(companionMount, lang)}
              />
              {companionMount.specialRules && companionMount.specialRules.length > 0 && (
                <RuleTags rules={companionMount.specialRules} lang={lang} />
              )}
            </div>
          )}

          {/* Extra profiles: chariot crew/chassis/draught, a fixed mount or a
              companion, then those of the options bought (Orion's hounds). */}
          {shownProfiles(unit, entry).map((p, i) => (
            <div key={i} className="profile-block">
              <StatLineRow statLine={p.statLine} lang={lang} label={profileName(p, lang)} notes={resolveStatNotes(p, lang)} />
              {p.specialRules && p.specialRules.length > 0 && <RuleTags rules={p.specialRules} lang={lang} />}
            </div>
          ))}

          {/* The chosen mount's own profiles (a chariot mount's crew / draught
              beasts / chassis), beneath the rider like a chariot unit's. */}
          {selectedMount?.profiles?.map((p, i) => (
            <div key={i} className="profile-block">
              <StatLineRow statLine={p.statLine} lang={lang} label={profileName(p, lang)} notes={resolveStatNotes(p, lang)} />
              {p.specialRules && p.specialRules.length > 0 && <RuleTags rules={p.specialRules} lang={lang} />}
            </div>
          ))}

          {unit.specialRules && unit.specialRules.length > 0 && (
            <div className="special-rules">
              <span className="opt-label">{t('specialAbilities', lang)}</span>
              <ul className="rule-tags">
                {unit.specialRules.map((rule) => {
                  const def = findRule(rule)
                  return (
                    <li key={rule}>
                      {def ? (
                        <button
                          type="button"
                          className="rule-tag rule-tag-link"
                          onClick={() => setActiveRule(def)}
                          title={lang === 'es' ? 'Ver regla' : 'View rule'}
                        >
                          {ruleText(rule, lang)} <span className="rule-info">ⓘ</span>
                        </button>
                      ) : (
                        <span className="rule-tag">{ruleText(rule, lang)}</span>
                      )}
                    </li>
                  )
                })}
              </ul>
            </div>
          )}

          {sized && (
            <div className="size-stepper">
              <span>{t('models', lang)}</span>
              <button className="btn btn-sm" aria-label={t('fewerModels', lang)} onClick={() => actions.changeSize(Math.max(1, entry.size - 1))}>
                −
              </button>
              <NumberInput min={1} value={entry.size} label={t('models', lang)} onChange={actions.changeSize} />
              <button className="btn btn-sm" aria-label={t('moreModels', lang)} onClick={() => actions.changeSize(entry.size + 1)}>
                +
              </button>
              {unit.minSize && <span className="muted small">{t('min', lang)} {unit.minSize}</span>}
            </div>
          )}

          {unit.isCharacter && !entry.isGeneral && unit.canBeGeneral !== false && (
            <button className="btn btn-sm" onClick={actions.setGeneral}>
              {t('makeGeneral', lang)}
            </button>
          )}

          {unit.isCharacter && unit.canBeBSB && unit.bsbPoints !== undefined && (
            <button className="btn btn-sm bsb-toggle" onClick={actions.toggleBSB}>
              {entry.isBSB ? t('removeBSB', lang) : `${t('makeBSB', lang)} (+${unit.bsbPoints})`}
            </button>
          )}

          {levelOptions.length > 0 && (
            <div className="opt-group">
              <span className="opt-label">{t('wizardLevel', lang)}</span>
              <div className="opt-radios">
                <label>
                  <input
                    type="radio"
                    name={`${entry.id}-lvl`}
                    checked={currentLevel === ''}
                    onChange={() => actions.selectWizardLevel(null)}
                  />
                  {t('level1', lang)}
                </label>
                {levelOptions.map((o) => (
                  <label key={o.id}>
                    <input
                      type="radio"
                      name={`${entry.id}-lvl`}
                      checked={currentLevel === o.id}
                      onChange={() => actions.selectWizardLevel(o.id)}
                    />
                    {wizardLevelLabel(o.id, lang)} (+{o.pointsPerModel})
                  </label>
                ))}
              </div>
            </div>
          )}

          {loreIds.length > 0 && (
            <div className="opt-group">
              <span className="opt-label">{t('loreOfMagic', lang)}</span>
              <div className="opt-radios">
                {loreIds.map((id) => {
                  const lore = MAGIC_LORES[id]
                  if (!lore) return null
                  const spellsLabel = `${t('spells', lang)} ${lang === 'es' ? 'de' : 'of'} ${loreName(lore, lang)}`
                  return (
                    <span key={id} className="lore-choice">
                      <label>
                        <input
                          type="radio"
                          name={`${entry.id}-lore`}
                          checked={entry.loreId === id}
                          onChange={() => actions.selectLore(id)}
                        />
                        {loreName(lore, lang)}
                      </label>
                      <button
                        type="button"
                        className="mi-info"
                        onClick={() => setActiveLore(lore)}
                        title={spellsLabel}
                        aria-label={spellsLabel}
                      >
                        ⓘ
                      </button>
                    </span>
                  )
                })}
              </div>

              {selectedLore && (
                <div className="spell-list">
                  <span className="opt-label">{t('spells', lang)}</span>
                  <ul className="spell-rows">
                    {selectedLore.spells.map((spell, i) => (
                      <li key={i} className="spell-row">
                        <span className="spell-name-wrap">
                          <span className="spell-name">{spellName(spell, lang)}</span>
                          <button
                            type="button"
                            className="mi-info"
                            onClick={() => setActiveSpell({ spell, loreName: loreName(selectedLore, lang) })}
                            title={lang === 'es' ? 'Ver hechizo' : 'View spell'}
                            aria-label={lang === 'es' ? 'Ver hechizo' : 'View spell'}
                          >
                            ⓘ
                          </button>
                        </span>
                        {spell.castingValue != null && (
                          <span className="spell-cv" title={lang === 'es' ? 'Valor de lanzamiento' : 'Casting value'}>
                            {spell.castingValue}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {(toggleOptions.length > 0 || countedOptions.length > 0) && (
            <div className="opt-group">
              <span className="opt-label">{t('options', lang)}</span>
              {toggleOptions.length > 0 && (
                <div className="opt-checks">
                  {toggleOptions.map((o) => (
                    <label key={o.id}>
                      <input
                        type="checkbox"
                        checked={entry.optionIds.includes(o.id)}
                        disabled={!entry.optionIds.includes(o.id) && Boolean(unmetRequirement(unit, o, entry.optionIds, entry.optionCounts))}
                        onChange={() => actions.toggleOption(o.id)}
                      />
                      {optionText(o.name, lang)}
                      {/* A free option shows no price (OLD-73): "(+0)" says nothing. */}
                      {(() => {
                        const cost = unitOptionCost(unit, o, entry.optionIds, entry.optionCounts)
                        return cost === 0 ? '' : ` (${signedPoints(cost)}${sized && !o.flat && !o.perCrewman ? t('perModel', lang) : ''})`
                      })()}
                      {optionInfo(o, lang) && (
                        <button
                          type="button"
                          className="mi-info"
                          onClick={(e) => {
                            e.preventDefault()
                            e.stopPropagation()
                            setActiveOption(o)
                          }}
                          title={lang === 'es' ? 'Ver efecto' : 'View effect'}
                          aria-label={lang === 'es' ? 'Ver efecto' : 'View effect'}
                        >
                          ⓘ
                        </button>
                      )}
                    </label>
                  ))}
                </div>
              )}
              {/* Counted options (OLD-63): bought N times, each priced once
                  per entry, e.g. Orion's hounds at +5 per hound. */}
              {countedOptions.length > 0 && (
                <div className="opt-counts">
                  {countedOptions.map((o) => {
                    const n = countedOptionCount(o, entry)
                    return (
                      <label key={o.id} className="counted-option">
                        <span className="counted-name">{optionText(o.name, lang)}</span>
                        <span className="counted-each">(+{o.pointsPerModel} {t('each', lang)})</span>
                        <NumberInput
                          min={0}
                          empty={0}
                          max={o.maxCount}
                          value={n}
                          disabled={n === 0 && Boolean(unmetRequirement(unit, o, entry.optionIds, entry.optionCounts))}
                          onChange={(count) => actions.setOptionCount(o.id, count)}
                        />
                        <span className="counted-subtotal">{o.pointsPerModel * n} {t('pts', lang)}</span>
                        {optionInfo(o, lang) && (
                          <button
                            type="button"
                            className="mi-info"
                            onClick={(e) => {
                              e.preventDefault()
                              e.stopPropagation()
                              setActiveOption(o)
                            }}
                            title={lang === 'es' ? 'Ver efecto' : 'View effect'}
                            aria-label={lang === 'es' ? 'Ver efecto' : 'View effect'}
                          >
                            ⓘ
                          </button>
                        )}
                      </label>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          {unit.magicStandard && (
            <div className="opt-group">
              <span className="opt-label">{t('magicStandard', lang)}</span>
              {!hasStandardBearer ? (
                <p className="muted small">{t('magicStandardNeedsBearer', lang)}</p>
              ) : (
                <>
                {itemFilter}
                <div className="magic-items">
                  <label className="mi-item">
                    <input
                      type="radio"
                      name={`${entry.id}-std`}
                      checked={!entry.magicStandardId}
                      onChange={() => actions.selectMagicStandard(null)}
                    />
                    <span className="mi-body">
                      <span className="mi-head">
                        <span className="mi-name-wrap">
                          <span className="mi-name">{t('magicStandardNone', lang)}</span>
                        </span>
                      </span>
                    </span>
                  </label>
                  {filteredStandards.length === 0 && (
                    <p className="muted small">{t('noItemsMatch', lang)}</p>
                  )}
                  {filteredStandards.map((item) => (
                    <label key={item.id} className="mi-item">
                      <input
                        type="radio"
                        name={`${entry.id}-std`}
                        checked={entry.magicStandardId === item.id}
                        onChange={() => actions.selectMagicStandard(item.id)}
                      />
                      <span className="mi-body">
                        <span className="mi-head">
                          <span className="mi-name-wrap">
                            <span className="mi-name">{magicItemName(item, lang)}</span>
                            <button
                              type="button"
                              className="mi-info"
                              onClick={(e) => {
                                e.preventDefault()
                                e.stopPropagation()
                                setActiveItem(item)
                              }}
                              title={lang === 'es' ? 'Ver texto del objeto' : 'View item text'}
                              aria-label={lang === 'es' ? 'Ver texto del objeto' : 'View item text'}
                            >
                              ⓘ
                            </button>
                          </span>
                          <span className="mi-pts">{magicStandardPoints(unit, item)} {t('pts', lang)}</span>
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
                </>
              )}
            </div>
          )}

          {mounts.length > 0 && (
            <div className="opt-group">
              <span className="opt-label" id={`${entry.id}-mount-label`}>{t('mount', lang)}</span>
              <MountSelector
                mounts={mounts}
                selectedId={entry.mountId}
                required={unit.mountRequired}
                onSelect={actions.selectMount}
                lang={lang}
                name={entry.id}
                labelId={`${entry.id}-mount-label`}
              />
              {/* The chosen mount's profile is shown as the rider's second stat
                  row at the top of the entry (see companionMount above). */}
              {/* Nested options of the selected mount (e.g. a chariot's extra
                  crew, crew shields or scythed wheels). perCrewman costs show
                  the computed total for the mount's current crew count. */}
              {selectedMount?.options && selectedMount.options.length > 0 && (
                <div className="opt-checks mount-opt-checks">
                  {selectedMount.options.map((o) => {
                    const cost = mountOptionCost(selectedMount, o, entry.optionIds)
                    return (
                      <label key={o.id}>
                        <input
                          type="checkbox"
                          checked={entry.optionIds.includes(o.id)}
                          onChange={() => actions.toggleOption(o.id)}
                        />
                        {optionText(o.name, lang)}{cost === 0 ? '' : ` (${signedPoints(cost)})`}
                        {optionInfo(o, lang) && (
                          <button
                            type="button"
                            className="mi-info"
                            onClick={(e) => {
                              e.preventDefault()
                              e.stopPropagation()
                              setActiveOption(o)
                            }}
                            title={lang === 'es' ? 'Ver efecto' : 'View effect'}
                            aria-label={lang === 'es' ? 'Ver efecto' : 'View effect'}
                          >
                            ⓘ
                          </button>
                        )}
                      </label>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          {fixedExtras.length > 0 && (
            <div className="opt-group fixed-extras">
              <span className="opt-label">{t('fixedEquipment', lang)}</span>
              <ul className="fixed-extra-list">
                {fixedExtras.map((x) => (
                  <li key={x.id}>
                    {fixedExtraName(x, lang)} (+{x.points})
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* A character with no slots gets no list, only what he still holds, to take it off. */}
          {unit.isCharacter && (allowance > 0 || selectedItems.length > 0) && (
            <div className="opt-group">
              <span className="opt-label">
                {t('magicItems', lang)} <span className="muted small">({usedSlots}/{allowance})</span>
              </span>
              {selectedItems.length > 0 && (
                <div className="mi-selected">
                  <div className="mi-group-title">{t('selectedItems', lang)}</div>
                  {selectedItems.map((item) => renderMagicItem(item))}
                </div>
              )}
              {allowance > 0 && (
                <>
                  {itemFilter}
                  <div className="magic-items">
                    {(() => {
                      const groups = CATEGORY_ORDER.map((cat) => {
                      const items = filterMagicItems(
                        army.magicItems.filter((i) => i.category === cat),
                        itemQuery,
                        maxPts,
                      )
                      if (items.length === 0) return null
                      return (
                        <div key={cat} className="mi-group">
                          <div className="mi-group-title">{CATEGORY_LABEL[lang][cat]}</div>
                          {items.map((item) => renderMagicItem(item))}
                        </div>
                      )
                      })
                      return groups.some(Boolean)
                        ? groups
                        : <p className="muted small">{t('noItemsMatch', lang)}</p>
                    })()}
                  </div>
                </>
              )}
            </div>
          )}

          {companion && (
            <div className="opt-group companion-items">
              <span className="opt-label">
                {companionName(companion, lang)}: {t('magicItems', lang)}{' '}
                <span className="muted small">({companionUsed}/{companion.slots})</span>
              </span>
              {renderItemFilter(companionQuery, setCompanionQuery, companionMaxPts, setCompanionMaxPts)}
              <div className="companion-mi-list">
                {(() => {
                  const groups = CATEGORY_ORDER.map((cat) => {
                    const items = filterMagicItems(
                      army.magicItems.filter((i) => i.category === cat),
                      companionQuery,
                      companionMaxPts,
                    )
                    if (items.length === 0) return null
                    return (
                      <div key={cat} className="mi-group">
                        <div className="mi-group-title">{CATEGORY_LABEL[lang][cat]}</div>
                        {items.map((item) => renderMagicItem(item, true))}
                      </div>
                    )
                  })
                  return groups.some(Boolean) ? groups : <p className="muted small">{t('noItemsMatch', lang)}</p>
                })()}
              </div>
            </div>
          )}

          {!hasOptions && <p className="muted small">{t('noOptions', lang)}</p>}
        </div>
      )}

      {activeRule && <RuleDialog rule={activeRule} lang={lang} onClose={() => setActiveRule(null)} />}
      {activeItem && (
        <InfoDialog
          kicker={CATEGORY_LABEL[lang][activeItem.category]}
          title={magicItemName(activeItem, lang)}
          body={magicItemDesc(activeItem, lang) ?? (lang === 'es' ? 'Sin descripción.' : 'No description.')}
          onClose={() => setActiveItem(null)}
        />
      )}
      {activeOption && (
        <InfoDialog
          kicker={(() => {
            // The article title, unless it just repeats the option's own name.
            const k = optionInfo(activeOption, lang)?.kicker
            return k && k.toLowerCase() !== optionText(activeOption.name, lang).toLowerCase() ? k : t('options', lang)
          })()}
          title={optionText(activeOption.name, lang)}
          body={optionInfo(activeOption, lang)?.body ?? (lang === 'es' ? 'Sin descripción.' : 'No description.')}
          onClose={() => setActiveOption(null)}
        />
      )}
      {activeLore && <LoreDialog lore={activeLore} lang={lang} onClose={() => setActiveLore(null)} />}
      {activeSpell && (
        <InfoDialog
          kicker={activeSpell.loreName}
          title={spellName(activeSpell.spell, lang)}
          body={spellDesc(activeSpell.spell, lang)}
          onClose={() => setActiveSpell(null)}
        />
      )}
    </li>
  )
}
