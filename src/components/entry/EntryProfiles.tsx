import type { MountOption, ProfileBlock, RosterEntry, StatLine, StatNotes, UnitProfile } from '../../data/types'
import { findRule } from '../../data/rules'
import { companionMountProfile, resolveStatNotes, shownProfiles, statCell } from '../../rules/entryView'
import { effectiveStatLine } from '../../rules/points'
import { profileName, ruleText, STAT_LABEL, t, useLang } from '../../i18n/lang'
import type { OpenPopup } from './EntryPopup'

/** One M/WS/BS/S/T/W/I/A/Ld row, optionally labelled (mount / chariot profile).
 *  Accepts partial profiles (a chariot chassis only has T/W); absent stats show "–".
 *  `notes` prints the book's own token ("5D6", "1D6", "2-10", "Especial") in the
 *  columns the book does not give as a number, INSTEAD of the numeric value. */
function StatLineRow({ statLine, label, notes }: { statLine: Partial<StatLine>; label?: string; notes?: StatNotes }) {
  const [lang] = useLang()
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

/** A named profile beneath the entry's own row, with its rules as a compact inline list. */
function ProfileRow({ profile }: { profile: ProfileBlock }) {
  const [lang] = useLang()
  const rules = profile.specialRules ?? []
  return (
    <div className="profile-block">
      <StatLineRow statLine={profile.statLine} label={profileName(profile, lang)} notes={resolveStatNotes(profile, lang)} />
      {rules.length > 0 && (
        <ul className="rule-tags rule-tags-inline">
          {rules.map((rule) => (
            <li key={rule}>
              <span className="rule-tag">{ruleText(rule, lang)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

interface Props {
  unit: UnitProfile
  entry: RosterEntry
  selectedMount: MountOption | undefined
}

/**
 * Every stat row of an entry. Cavalry shows two labelled rows: the rider's on
 * top and the mount's directly beneath it. Other units have a single unlabelled one.
 */
export function EntryProfiles({ unit, entry, selectedMount }: Props) {
  const [lang] = useLang()
  // Some options (e.g. O&G shaman wizard levels) replace the whole statLine.
  const statLine = effectiveStatLine(unit, entry.optionIds)
  const mount = companionMountProfile(unit, selectedMount)
  return (
    <>
      {statLine && (
        <StatLineRow statLine={statLine} label={mount ? t('rider', lang) : undefined} notes={resolveStatNotes(unit, lang)} />
      )}
      {mount && <ProfileRow profile={mount} />}
      {/* Extra profiles: chariot crew/chassis/draught, a fixed mount or a
          companion, then those of the options bought (Orion's hounds). */}
      {shownProfiles(unit, entry).map((p, i) => <ProfileRow key={i} profile={p} />)}
      {/* The chosen mount's own profiles (a chariot mount's crew / draught
          beasts / chassis), beneath the rider like a chariot unit's. */}
      {selectedMount?.profiles?.map((p, i) => <ProfileRow key={i} profile={p} />)}
    </>
  )
}

/** The unit's special rules; a tag with a glossary article opens it. */
export function SpecialRules({ rules, onInfo }: { rules: string[]; onInfo: OpenPopup }) {
  const [lang] = useLang()
  if (rules.length === 0) return null
  return (
    <div className="special-rules">
      <span className="opt-label">{t('specialAbilities', lang)}</span>
      <ul className="rule-tags">
        {rules.map((text) => {
          const rule = findRule(text)
          return (
            <li key={text}>
              {rule ? (
                <button
                  type="button"
                  className="rule-tag rule-tag-link"
                  onClick={() => onInfo({ kind: 'rule', rule })}
                  title={lang === 'es' ? 'Ver regla' : 'View rule'}
                >
                  {ruleText(text, lang)} <span className="rule-info">ⓘ</span>
                </button>
              ) : (
                <span className="rule-tag">{ruleText(text, lang)}</span>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
