# AGENTS.md

This file provides guidance to AI coding agents (Claude Code, Codex, …) when working with code in this repository. It is the single source of project rules; `CLAUDE.md` only imports it.

## What this is

"Old Battle" — a **Warhammer Fantasy Battle 5th Edition (1996)** army builder. Pick an army, set a
points limit, add units/characters/magic items, and a live **Muster Check** validates the roster
against the 5th-edition percentage-based composition rules. React + TypeScript + Vite SPA, **no
backend** — rosters persist in `localStorage`. The build is wrapped into a native Android app via
Capacitor. The UI and all army data are **bilingual (English / Spanish)**.

Unofficial fan project; not affiliated with Games Workshop.

## Commands

```bash
npm run dev          # Vite dev server (http://localhost:5173)
npm run check        # the gate: lint + typecheck + full suite; CI and every deploy run it too
npm run lint         # Oxlint: likely bugs, function length and complexity
npm run typecheck    # tsc -b: app, tests and Vite config
npm test             # vitest run — full suite (rules engine + data integrity + state)
npm run test:watch   # vitest watch mode
npm run build        # tsc -b && vite build (type-check THEN bundle → dist/)
npm run preview      # serve the production build

# Run a single test file / single test:
npx vitest run src/rules/validate.test.ts
npx vitest run src/rules/validate.test.ts -t "characters over 50%"

# Android (Capacitor) — builds web first, then syncs/opens the native project:
npm run android      # build + cap sync android + cap open android
```

The linter is **Oxlint** (`.oxlintrc.json`), not ESLint. A function may have at most 100 lines and
complexity 20, with no exceptions outside the tests: split a function that goes over. This IS a git repo
(GitHub remote `old-battle`; work in feature branches, merge to `main`). Vitest skips
`.claude/**`, so the suite at the root ignores agent worktrees.

## Architecture

Data flows one way: **typed army data → pure rules engine → React components**. The rules engine is
the heart of the app and is fully unit-tested; keep it pure (no React, no DOM, no `localStorage`).

- **`src/data/`** — the domain.
  - `types.ts` — all domain types (`Army`, `UnitProfile`, `Roster`, `RosterEntry`, `RuleViolation`,
    `MagicItem`) **plus** the composition constant `STANDARD_5E_COMPOSITION` (the magic-item
    constants live in `rules/magicItems.ts`). Read this first: everything else builds on it.
  - `armies/*.ts` — one file per army (16 total: Empire, Orcs & Goblins, High Elves, Dwarfs,
    Bretonnia, Wood/Dark Elves, Skaven, Undead, Vampire Counts, Chaos, Chaos Dwarfs, Lizardmen,
    Dogs of War, Halflings, Norse). Each exports a single `Army` constant.
  - `armies/index.ts` — **assembly point**. `ARMIES` runs every army through `withCommandGroups`
    (auto-adds a standard bearer + musician to multi-model regiments — each priced at 2× a **fully
    equipped** rank-and-file model, so the cost moves with the kit the entry buys and can only be
    read via `unitOptionCost`, never off `pointsPerModel`; chariots get no command group, their cost
    is expressly not doubled; no generic unit-champion option exists, champions are separate
    character entries, except where a book gives a unit its own non-character officer (the Chaos
    Marauders', Horsemen's and Hounds' `officer`, OLD-76); do NOT hand-add command options per
    unit: a regiment whose army list prints another price declares it as `commandGroup`, e.g.
    Chaos Warriors at one model, and `commandOptions` in `unitOptions.ts` builds the options from
    it; a monster the book makes form units carries `formsUnits` and gets a size and a command
    group too, so ask `hasUnitSize(unit)` in `unitSize.ts`, never `role === 'regiment'`, whether
    an entry has a size)
    `withMagicStandards` (flags regiments/chariots whose special rules allow a magic standard),
    and `withMagicItems` (each army's pool = `COMMON_MAGIC_ITEMS` + `ARMY_MAGIC_ITEMS[army.id]`).
    Use `getArmy(id)` / `ARMY_OPTIONS`. **New armies must be imported and added to the `ARMIES`
    array here**, or they won't exist to the app.
  - `magicItems.ts` — `COMMON_MAGIC_ITEMS` (all armies) and `ARMY_MAGIC_ITEMS` (race-restricted,
    Dwarf runes, special-character items keyed by army id).
  - `unitOptions.ts` — shared `EquipmentOption`s (command group, wizard levels, BSB, shield).
- **`src/rules/`** — pure functions only.
  - `validate.ts` — `validateRoster(roster, army, lang): RuleViolation[]`. The core. Checks points
    limit, General, the four percentage caps, 0-X unit limits, `unitGroupCaps`, unit size, and all
    magic-item rules. It only lists the checks, in display order; they live in `armyChecks.ts`
    (points, leaders, composition), `selectionChecks.ts` (0-X, group and ratio caps, dependencies),
    `entryChecks.ts` (one entry on its own) and `magicItems.ts`. Rule logic is language-free: each
    check returns typed findings and `messages.ts` renders the prose.
  - `messages.ts` — ALL bilingual violation messages, keyed by rule id with typed params
    (`RuleParams`, `Finding`, `toViolation`). New rule = new key here + a check that returns `finding(...)`,
    listed in `validate.ts` or `ENTRY_CHECKS`.
  - `magicItems.ts` — the whole magic-item concept: `MAGIC_ITEM_ALLOWANCE` chart (with the
    Wight/Slann special-case doc), `RESTRICTED_CATEGORIES`, `magicItemAllowance`, and the
    per-entry / army-wide item checks. EntryRow and validate consume the same interface.
  - `champions.ts`: one regiment per champion. It pairs every character with `leads` with a unit of
    his own. A new regiment champion declares `leads`; don't write a ratioCap or a dependency for it.
  - `championKit.ts`: a champion carries his regiment's kit and pays list prices for it. The player
    picks the regiment (`leadsEntryId`), so `entryPoints` needs the whole list of entries. A champion
    declares `takesRegimentKit`; every regiment he may lead declares `championKit` (empty when there
    is none), in terms of `src/data/equipmentList.ts`.
  - `warbands.ts`: each Chaos warlord (`warband` on the unit) needs a host of his own.
  - `points.ts` — points maths (`entryPoints`, `rosterTotalPoints`, `pointsByRole`)
    and the `findUnit`/`findMagicItem` lookups.
  - `summary.ts` — `summarize()` owns the four composition caps (`CapStatus`); `validateRoster`
    and `SummaryPanel` both consume it, so display and enforcement can't diverge.
  - `entryView.ts` — pure per-entry derivations for EntryRow (magic-standard eligibility,
    rider+mount profile pairing). `exportText.ts` — plaintext list render.
  - (`equipment.ts` was an unwired dead seam — deleted 2026-08; recover from git history if a
    combination validator is ever actually integrated.)
- **`src/state/`** — `rosterOps.ts` (pure roster transforms), `storage.ts` (localStorage CRUD —
  shape-validates on load: damaged entries are left out, the original text is
  copied to `whfb5e.rosters.v1.damaged` and App shows a banner; with no room for that copy,
  `useRosters` holds every save until the user agrees to lose the damaged part, and it never saves when the stored text could not be read at all (`unreadable`); `saveRosters` returns success and App shows a banner on failure),
  `backup.ts` (the backup file: writes it, reads it with the same shape checks as `storage.ts`, and
  plans a restore, which only ever adds lists; its format is in players' files, so raise `VERSION`
  only when an older app would misread it), `saveFile.ts` (browser download; the Android web view has
  none, so saving is hidden there),
  `useRosters.ts` (React hook owning the roster collection — the single source of truth the
  editor commits to via its functional `update(id, fn)`; persists via `storage.ts` on change).
- **`src/i18n/lang.ts`** — bilingual layer. `useLang()` hook + `t(key, lang)` for UI strings,
  `unitName`/`armyName`/`magicItemName`/`optionText`/`ruleText` resolvers (all fall back to the
  English value), and label maps (`ROLE_LABEL`, `STAT_LABEL`, `CATEGORY_LABEL`). `rulePhrases.ts`
  holds Spanish translations of special-rule tags.
- **`src/components/`**: `App.tsx` switches between home / new / editor; `state/useView.ts` keeps the
  view in the browser history (Back works, a reload stays put; no router library). Every popup is a
  `Modal` and every whole-number field a `NumberInput`. `EntryRow.tsx` holds one entry's state; the
  parts of its card (profiles, options, magic-item pickers, popup) live in `entry/`. `Editor.tsx` is the main screen and `EntryList.tsx` its rows by section; `SummaryPanel.tsx` shows the live
  Muster Check.

## Domain rules (5th edition) you must preserve

5th edition uses **percentage composition**, not 6th-edition slots:
- Characters ≤ **50%**, Regiments ≥ **25%**, War machines + chariots ≤ **25%**, Monsters ≤ **25%**
  (war machines and monsters are *separate* caps), exactly **one General** (required).
- Several armies override these in their `composition` (e.g. Bretonnia 75% characters / 0 war
  machines; Dogs of War 35% characters, 65% regiments; Lizardmen 0 war machines). Per-army values in
  the army file win over `STANDARD_5E_COMPOSITION`.
- **Magic items are limited by COUNT, not points**: allowance by character rank (Champion / Wizard
  L1 = 1, Hero / L2 = 2, Lord / L3 = 3, Wizard L4 = 4); wizard-level and BSB options adjust it via
  `magicItemSlotsDelta`. At most one item per *restricted* category (weapon/armour/ward/banner/
  bound spell). Each magic item is **unique per army** unless flagged `duplicable` (Dispel Scrolls,
  Familiars, Chaos Armour, and the items the books print as several: Runefangs, Runes of Stone).
  A Dwarf special character may leave his own items out (`fixedItemsOptional`, `leftOutIds`).

## Conventions

- **Bilingual everywhere.** Any new user-facing string needs both `en` and `es` (add to `STRINGS`
  in `lang.ts`). Data objects carry `nameEs`/`descEs`/`nameEs` that fall back to English. Validation
  messages are keyed by rule in `rules/messages.ts`.
- **Movement is stored in inches and shown in cm in Spanish.** The Spanish army books print M in
  centimetres; the data files hold it converted to inches, and `statCell` converts it back for the
  Spanish UI. Both directions use `MOVEMENT_CM` (`src/data/movement.ts`), the books' own table —
  not a ×2.5 formula (5"→12, 7"→18) — and `assertArmyIntegrity` rejects any M missing from it.
  English-source books already print inches. Spanish stat columns map
  M/HA/HP/F/R/H/I/A/L → M/WS/BS/S/T/W/I/A/Ld.
- Army data is **transcribed from the Spanish 4th/5th-edition Games Workshop army books** (see the
  header comment in each `armies/*.ts` for the exact book/page citation). The **rules engine is
  exact**. The data follows the books, so a mismatch with the page is a transcription error to fix;
  the values known not to be from the page (Halfling costs cut off in the scan, random
  characteristics) are marked in the code. See "Army data" in `CITATIONS.md`.
- Points may be **fractional** (e.g. shield at 0.5/model) — don't assume integers.
- `armies/integrity.ts` enforces the mechanical data-format invariants (unique ids, mount-option
  namespace collisions, dangling selection-rule references, leaked army-restricted items) at
  **module load** — a malformed new army throws the moment `ARMIES` is imported, anywhere.
  A new invariant is a small named check there, listed in `checkUnit` or `assertArmyIntegrity`.
  `armies.test.ts` keeps the domain-semantic checks (a possible General, book-accurate statlines…).
- Vitest runs in **jsdom** (`localStorage` always exists — stub it `undefined` to test absence).
  There is **no @testing-library**; hook tests use a `react-dom` `act` harness — don't add the
  dependency without asking. Four engine test files hard-code Empire `emp-*` ids and points —
  changing Empire data means updating those expected values in lockstep.

## Reference docs

`CODING_STANDARDS.md` (review rules: give it to every reviewer of a diff, and read it before
reviewing one yourself), `README.md`, `SPEC.md`, `PROGRESS.md` (build log — **one short line per change**; the full
story belongs in the commit body and the Linear issue, don't restate it here),
`CITATIONS.md` (sources + data-accuracy note — every corrected game value gets an entry with
its book page; this is the provenance index, keep it thorough),
`research/` (sourced rules/army notes), and `docs/superpowers/{plans,specs}/` (design docs for
recent rules-fidelity work; git ignores them, so a fresh clone doesn't have them).
