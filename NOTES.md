# Project notes

A running log of changes: what changed, why, how to check it by hand, and what is still open.
Newest first. The project brief is `AGENTS.md`; G-code and Mazatrol rules are in `docs/nc-semantics.md`.

## Status (Dec 2026)

- Phases 1–6B were built with Codex (last change 22 Nov 2026). From Dec 2026 Claude builds the project.
- Live site: nc-practice-sim.vercel.app (deploys from `main`). Each pull request gets a Vercel preview.
- Target machine for practice: the Mazak FJV-250 style vertical machining centre (Mazatrol + EIA/ISO G-code).
- Tests: 578 Vitest tests after the study hub work (529 before). Run `npm test`, `npm run test:coverage` and `npm run build` before every pull request.
- Dec 2026 study-hub pull requests #9–#18 were merged together on Dec 23 (through #18).


## 2026-12-23 · First full test run of the study hub (after merging #18)

**What:** the packages were installed and every test ran on `main` for the first time since the study-hub work. Three
problems were in the tests and setup only, not in the site:
- `src/test/setup.ts` wrote to `localStorage` in every test file, but files marked `@vitest-environment node` have no
  `localStorage`, so 13 core test files failed to start. It now seeds only when `localStorage` exists.
- `Study.test.tsx` pressed the drill list's Start button, but a lesson's drill button opens the drill straight away; and
  it looked for "9 left" as the whole text of a line that also shows the group and box. Both checks now match the screen.
- With coverage on, the long Mazatrol UI test (about 4 s alone) passed the 5 s limit when all files ran at once.
  `testTimeout` is now 15 s in `vite.config.ts`.

**Result:** `npm test` 578 passed; `npm run test:coverage` 578 passed twice, all thresholds met (lines 99.2%, branches
95.4% on `src/nc`); `npm run build` passes.

## 2026-12-23 · Practice tool length error in TOOL DATA (PR 10 of the study series)

**What:** TOOL DATA has a new column, **実長との差（練習用）/ Real − stored (practice)**. Type how much longer (+) or shorter
(−) the real tool is than its stored LENGTH (−50 to 50 mm). The control still compensates with LENGTH for G43 H, but the
stock, hole depths and vise collision use the real length (LENGTH + error), so a 0.5 mm setup mistake now cuts 0.5 mm too
deep in a real run, not only in the offset drill. A cell with an error is shaded and a note above the table names the
tools. 0 or empty means no error; **Reset to default setup** clears it. Lessons use their own default tools, so a practice
error never changes a lesson check. Roadmap 1.6's practice text now suggests trying it.

**Code:** `lengthError?` on `ToolData` (`src/setup.ts`, validated in `restoreSetup`: kept only if finite, non-zero and
within ±50) and on `CuttingTool` with `realLength()` (`src/nc/stock.ts`); `physicalTip` and the vise check in
`src/nc/safety.ts` use the real length. UI in `ToolDataScreen` (`SetupScreens.tsx`). Tests: `src/nc/lengthError.test.ts`.
Core pure tests (interpreter, machine, stock, safety, Mazatrol) give the same results as on `main` with the stand-in runner.

**How to check by hand:** TOOL DATA → T1 → Real − stored 0.5 → MEMORY → run the drilling sample → the holes in the 3D
stock and hole list are 0.5 mm deeper than programmed.

## 2026-12-23 · Drawing-reading drill with a made-up practice plate (PR 9 of the study series)

**What:** a tenth drill, **図面全体を読む / Reading a whole drawing** (roadmap 1.13, week 6). Each question draws a new
made-up plate (never a company drawing) in Japanese drawing style and asks one thing about it: material, surface
treatment (白/黒アルマイト), general-tolerance limits of the length or thickness, the ±0.02 hole pitch, φ8H7 limits
(8.000–8.015), the note 4-6.6キリ 11ザグリ深さ6.5 (drill, counterbore Ø, depth), total hole count, hole spacing, and the
projection symbol. The drawing text stays Japanese in both languages; the questions follow the language switch.

**Facts and sources:** H7 over 6 up to 10 mm = +0.015/0 (ISO 286, OSG fit table). M6 socket head screw hole 6.6,
counterbore Ø11, depth 6.5 (JIS B 1176 reference table in the MISUMI catalogue, deeper of the two depths). General
tolerances from the existing JIS B 0405 table. Third-angle symbol: the truncated cone narrows toward the circles
(worked out from the projection rule; no text source found that states it in words).

**Code:** `drawing` generator, `practicePlate`, `plateHoles`, `H7_8` in `src/study/drills.ts`; `src/study/DrawingPicture.tsx`
(SVG: top view, front view with hidden lines, title block, symbol); texts and screen-reader description in
`drillMessages.ts`; `.dwg-*` styles; `plan.ts` links it from 1.13 and week 6. Tests: `src/study/drawing.test.ts`.

**How to check by hand:** 学習ハブ → ドリル → 図面全体を読む → 始める.

## 2026-12-23 · Running pure tests without packages

Packages are not installed in the Claude session that built PRs 7–9 (it waits for Neritan's yes). To still run the
pure-module tests, it compiled them with a global `tsc` and ran them with a small stand-in for `vitest` and `zustand`
(kept outside the repository). That found two real test bugs, now fixed: `plan.test.ts` compared the whole restored study
state (later PRs added fields) and `drills.test.ts` read code-drill choices from the shared choice table. All pure tests
pass this way except 7 old ones that need `toContainEqual` and similar features the stand-in lacks (same count on
`main`). UI tests (`*.test.tsx`) still need the real packages: run `npm ci && npm test` before merging.

## 2026-12-23 · Phone run bar (PR 8 of the study series)

**What:** at 650 px wide or less (where the control panel drops far below the machine screen), a bar stays fixed at the
bottom of the screen: mode and status, work X/Y/Z, and CYCLE START, FEED HOLD, RESET and EMERGENCY STOP, plus a link to
the full panel. It is only shown while the machine console is visible (not over the study hub, lessons or guide).

**Code:** `src/components/RunBar.tsx` (`useNarrowScreen` with `matchMedia`, `RunBar`). `cycleKeys(machine)` in
`ControlPanel.tsx` now decides which cycle keys are enabled for both the panel and the bar. `App.tsx` names the shared
handlers `pressStart` (which still opens the pre-start checklist), `pressHold`, `pressReset`, `pressEmergency`.
`.run-bar*` styles at the end of `styles.css`; `.has-run-bar` adds bottom padding so the bar never covers the page end.

**Tests:** jsdom has no `matchMedia`, so the bar is off in every older test and CYCLE START stays a single button there.
`src/RunBar.test.tsx` stubs `matchMedia` for the phone case. Not run yet (packages not installed).

**How to check by hand:** open the preview on a phone, or narrow a desktop window below 650 px. The dark bar appears at
the bottom; MEMORY → CYCLE START in the bar runs the program (the checklist opens first if it is on).

## 2026-12-23 · Caliper and micrometer pictures in the measuring drill (PR 7 of the study series)

**What:** the measuring drill's caliper and micrometer questions now show a drawn scale instead of describing it in words.
- **Caliper:** a 0.05 mm vernier (20 divisions over 39 mm, so each is 1.95 mm) under a 1 mm main scale whose numbers are
  centimetres (3 = 30 mm), as on a real caliper. The picture is drawn from the reading, so the right vernier line lines
  up exactly and its neighbours are 0.05 mm off, as on the real tool. It is 22 px per mm and scrolls sideways on a phone.
- **Micrometer:** sleeve with whole millimetres above the line and half millimetres below, the thimble edge at the
  reading, and 50 thimble divisions around the sleeve line (numbers every 5). A half-millimetre line is shown only when
  the thimble has uncovered it.
- The old words are kept as the picture's description for screen readers, and the explanation after an answer now says
  which vernier line lines up or which thimble line sits on the sleeve line.

**Code:** `src/study/scales.ts` (pure geometry, tested in `scales.test.ts`), `src/study/ScalePicture.tsx` (SVG),
`hasPicture` and the optional `picture` text in `drillMessages.ts`, `.scale-*` styles in `styles.css`.

**Not checked:** I could not open the preview (Vercel login), so the pictures were checked with a line-only render of
the same geometry, not in a browser. Thimble numbers increase upward in the picture; real micrometers are drawn both
ways in guides, so that direction is a choice, not a rule.

**How to check by hand:** 学習ハブ → ドリル → ノギスとマイクロメータの読み方 → 始める. A caliper or micrometer picture
appears; answer, then the explanation names the line you should have found.

## 2026-12-23 · Backup file and program files (PR 6 of the study series)

**What:**
- Study hub → **バックアップ / Backup** tab: **Save backup file** downloads `nc-practice-backup-YYYY-MM-DD.json` with all
  four saved stores (settings and setup, programs, lesson results and drafts, study data). **Restore** reads a file,
  shows what it contains (date, programs, lesson results, ticks, cards) and replaces the data only after a second
  press. The tab also shows whether the browser keeps this site's data (`navigator.storage.persisted()`) and offers a
  button that asks it to (`navigator.storage.persist()`).
- The Today card shows the last backup date and, after 7 days, a reminder.
- PROGRAM → Program list: **Save program as file** (G-code as `.nc` text, Mazatrol as `.mazatrol.json`) and **Open
  program file** (adds a new list entry; Mazatrol files from older versions are migrated, other JSON is refused).

**Why:** browser storage is "best effort" and can be cleared (the roadmap's study-hub section ranked a backup second).
Lesson export saved results only, not programs or setup.

**How it works:** `src/backup.ts` takes each store's own `partialize`, `version`, `migrate` and `merge` from its persist
options, so a restored file is checked exactly like a page load. Settings are restored first, because older Mazatrol
programs are migrated with the restored G54. Format `{ format: "nc-practice-backup", version: 1, savedAt, parts }`,
max 5 MB. `usePrograms.add` takes an optional starting source for EIA documents.

**How to check by hand:** tick a lesson, save a backup, untick it, restore the file: the tick returns. Save a program as
a file and open it again: a second list entry appears with the same content.

**Not done:** no automatic or cloud backup (no accounts by design).

## 2026-12-23 · Pre-CYCLE START checklist (PR 5 of the study series)

**What:** pressing CYCLE START for a new MEMORY run (machine idle or complete, not a resume) opens a **CYCLE STARTの前に /
Before CYCLE START** dialog (`src/components/PreStartCheck.tsx`):
- the work zero that will be used (Mazatrol WPC, or the first G54–G59 in the program) in machine coordinates;
- the tools the program calls, from TOOL DATA (type, Ø, length), and any T number that is not in TOOL DATA;
- warnings from `src/nc/precheck.ts`: a G43 H that does not match the tool in the spindle (classic crash cause,
  roadmap lesson 1.6), cutting without any G43, decimal-point warnings, and a program that does not parse;
- first-run buttons: SINGLE BLOCK on, rapid override 25%;
- two hand checks (work zero checked; hands clear, door closed, coolant ready) that must be ticked before its
  CYCLE START is enabled, as in point-and-call (指差呼称 shisa koshō).
"Show this check before every new run" is saved as `preStartCheck` (default on) in `nc-practice-phase1`. MDI runs,
resumes after FEED HOLD or single-block stops, and lessons are not affected.

**Tests:** `src/nc/precheck.test.ts`, `src/PreStart.test.tsx`. Older UI tests press CYCLE START directly, so
`src/test/setup.ts` seeds saved settings with the checklist off before each test file (the store is not imported
there, so `vi.mock('../setup')` in legacy tests still works).

**How to check by hand:** load sample 03 (tapping), MEMORY, CYCLE START: the checklist lists T2, T3 and their lengths.
Change a G43 H2 to H1 after T2 M06 and try again: a warning names the line.

**Not done:** the check reads the program text only. It does not know the stock size or fixture, and the real-machine
version of this list must come from the shop.

## 2026-12-23 · Study hub: drills for measuring, speeds and feeds, codes and tolerances (PR 4 of the study series)

**What:** five more drills, linked from roadmap lessons 1.8–1.13 and weeks 3–6:
- **Measuring (1.8–1.9):** read a 0.05 mm vernier caliper and a 0.01 mm micrometer from a described scale; keep the
  largest reading for a bore and the smallest for a groove width or depth (Mitutoyo guidance quoted in the roadmap).
- **Temperature (1.10):** growth = length × α × ΔT with α ≈ 23 × 10⁻⁶/°C (aluminium) and 11.5 × 10⁻⁶ (steel), within 3%.
- **Speeds and feeds (1.11):** n from vc and D, vc from n and D, vf = fz × z × n, Mazatrol FR (mm/rev) × rpm = F, and a G84
  tap's F = S × pitch (coarse pitches M3–M12). Within 2%.
- **G and M codes (1.12):** 29 codes both ways (code → meaning, meaning → code), Fanuc-style meanings as in this simulator.
- **Tolerances (1.13):** JIS B 0405 linear general tolerances (classes f, m, c, v; same values as ISO 2768-1, checked
  against the Miki Pulley JIS table), range, ± value, pass/fail of a measured size, and drawing marks φ, R, C, M,
  キリ (kiri), ザグリ深さ (zaguri fukasa).
Choices whose text depends on the question (codes) use the optional `choice` function in `drillMessages.ts`.
**Source check (Dec 23):** caliper max/min matches Mitutoyo's Quick Guide (E11003) word for word; spindle-speed questions
now stay at or below 20 000 min⁻¹; the speeds intro quotes one real OSG catalogue example (Ø10 carbide 3-flute end mill in
A5052: vc 200 m/min, fz 0.08 mm → about 6370 min⁻¹, 1530 mm/min). The simulator's own aluminium defaults (end mill
220 m/min, tap 15 m/min) sit inside OSG's ranges (tap A-SFT-AL 5–50 m/min).

**How to check by hand:** 学習ハブ → ドリル → 普通公差と図面の記号 → answer 5. Try "JIS B 0405-m, 30 mm": ±0.2 (30 belongs
to "over 6 up to 30").

**Not done:** caliper and micrometer pictures (the questions describe the scales in words); 6キリ "through" and the
M6 coarse pitch are general knowledge from the roadmap, to confirm against the shop's drawings.

## 2026-12-23 · Study hub: drills for roadmap lessons 1.4–1.7 (PR 3 of the study series)

**What:** a **ドリル / Drills** tab in the study hub with four drills of 5 questions each, made fresh every round:
- **Axes (1.4):** table moves left → tool moves +X relative to the part; spindle head up → +Z; which jog key to press.
- **Work zero (1.5):** work ↔ machine coordinates with G54, machine Z with G43 H, and the new G54 when the zero moves to
  the block centre. Uses this simulator's rule: machine = G54 + work (+ tool length in Z).
- **Offsets (1.6):** a tool longer or shorter than stored, the wrong H number, and which way to change a wear value.
- **G90/G91 (1.7):** write a move both ways, where an incremental move ends, strict decimals (X25 = 0.025 mm), microns.
Each question asks "sure / not sure" before checking; the summary counts confident wrong answers, as the roadmap's
check method suggests. Results (rounds, best, last) are saved. Roadmap lessons 1.4–1.7 and weeks 2–3 link to them.

**Code:** `src/study/drills.ts` (seeded generators, `check`, `readNumber` that accepts −, full-width digits and a comma),
`drillMessages.ts` (ja/en prompts, field labels, explanations), `Drills.tsx`. Stats in `nc-practice-study-v1` → `drills`.

**Accuracy notes:** axis directions follow the usual machine-tool convention (tool motion relative to the part; ISO 841
style). Which unit moves on the FJV-250 (table in X, head in Y?) is not confirmed from a Mazak source, so the drills
ask about "the table" and "the spindle head" in general. Wear-offset sign rules differ between controls; the
explanation says to follow the shop's sheet.

**How to check by hand:** 学習ハブ → 1.5 → ドリル：機械原点とワーク原点 → 5問はじめる. Answer, choose 自信あり, 答え合わせ:
the result and the working are shown. After 5 questions the score is saved and shown in the list.

**Not done:** speeds and feeds, G/M codes, tolerances and thermal growth come in the next PR.

## 2026-12-23 · Study hub: word cards and word list (PR 2 of the study series)

**What:** two new tabs in the study hub.
- **単語カード / Word cards:** the 155 words of the roadmap's vocabulary table (`src/study/vocab.ts`, 12 groups) with spaced
  review (`src/study/srs.ts`). A card shows the Japanese; the learner says the meaning out loud, then shows the answer
  (romaji, English, a one-line note) and presses 覚えていた / Got it or もう一度 / Again. Got it moves the card up one box and
  brings it back after 1, 3, 7, 14, then 30 days; Again brings it back in the same session. When a word reaches box 2,
  a reverse card (English → say the Japanese) is added. New words per day: 5–30 (default 10). Cards can be limited to
  one group; roadmap lessons open the matching group (1.8 → measuring, 1.13 → drawings, and so on).
- **用語検索 / Word list:** search the 155 words and the 50 simulator glossary terms in Japanese, romaji (accents optional:
  "kogucho" finds kōguchō) or English, with a group filter.
- The Today tab shows how many cards are due.

**Why:** the roadmap's study-hub section asked for vocabulary with spaced repetition; the simulator glossary had only 50
machine terms and no search.

**Data:** card state is saved with the study ticks in `nc-practice-study-v1`: `cards` (key `"<word id>:ja"` or `":en"`
→ `{ box, due, reviews, lapses }`), `newToday`, `newLimit`. Word ids (`tools-03`) are stable; edit text freely but keep
ids. 7 words are marked `unsure` because no public source confirmed their reading or Mazatrol screen label (mostly
Japanese Mazatrol screen names). Dec 23 source check: Mitutoyo quick guide (caliper max/min), MONOist on φ (JIS reads
まる or ファイ), TRUSCO (パラレルブロック = 平行台), Ozaki PEACOCK (ピクテスト), OSG (aluminium speeds) and 労働新聞 (ご安全に).

**How to check by hand:** 学習ハブ → 単語カード → カードを始める. 町工場 shows; 答えを見る shows machi-kōba; 覚えていた moves on.
Reload: the next session shows the remaining new words; the first card returns tomorrow. 用語検索: type "kikai genten".

**Not done:** no audio, no kana for the roadmap words (the table has kanji, romaji and English only), no CSV export for
Anki yet.

## 2026-12-23 · Study hub: Today page (PR 1 of the study series)

**What:** a new **学習ハブ / Study hub** button in the header opens `src/study/StudyScreen.tsx`. It shows today's local
date and the days left until 1 March 2027, the roadmap week that contains today (11 weeks from 14 Dec 2026), the next
Stage 1 lesson that is not ticked, and all 14 Stage 1 lessons (1.1–1.14) with a tick box. Each lesson has buttons that open
the place on this site where it is practised: a machine screen (optionally switching to JOG, EDIT or MEMORY), one of the 7
lessons, or a guide chapter. `LessonsScreen` gained a `start` prop so the hub can open a chosen lesson.

**Why:** the learner studies from the Claude Doc "CNC learning roadmap for Neritan" (lessons in the chat, practice on this
site). The site had no link between the roadmap and the simulator, so there was no clear "what do I do today".

**Data:** ticks are saved in localStorage key `nc-practice-study-v1` (version 1) as `{ done: { "1.4": "2026-12-25" } }`.
`restoreStudy` drops unknown ids and bad dates. Calendar and links live in `src/study/plan.ts`; text in
`src/study/messages.ts` (ja/en). Dates use the browser's local calendar day.

**How to check by hand:** header → 学習ハブ. Tick 1.1: the count says 1 of 14, and the tick survives a reload. On 1.4 press
"POSITION in JOG": the hub closes, POSITION is selected and JOG is pressed. On 1.11 press the lesson button: lesson 2 opens.

**Not done:** later PRs in this series add word cards, drills and a backup file. The calendar is a guide; nothing is locked.

## 2026-12-12 · Review fixes (8 changes)

These came from a review of the site against Mazak sources and tool-maker cutting data.
The full review is the Claude Doc "NC practice sim review".

1. **FR is now mm/rev.** On a real Mazatrol tool sequence, FR is feed per spindle revolution (mm/rev),
   not mm/min. The editor column now reads "FR (mm/rev)". The generated G-code still uses G94, so
   F = rpm × FR (mm/min). A tap's FR is its pitch (M8 × 1.25 → FR 1.25). An FR above 2 on a non-tap row
   shows a "feedPerRev" warning, because it is almost always an old mm/min value.
   - Saved programs and lesson drafts migrate once from data version 2 to version 3: each FR is divided
     by that row's rpm, so the tool moves exactly as before.
   - Code: `src/nc/mazatrol/model.ts` (`rowRpm`, `migrateFeedPerRev`), `expand.ts`, `src/programs.ts`,
     `src/lessons/store.ts`.
2. **Realistic aluminium starting values.** `cuttingData` in `model.ts`: carbide tools and HSS taps in
   A5052, in the middle-to-low part of catalogue ranges. Spot drill 80 m/min, 0.1 mm/rev; drill 100, 0.15;
   tap 15, FR = pitch; reamer 40, 0.2; face mill Ø50 500, 0.4; end mill Ø6 220, 0.12; ball 200, 0.08;
   chamfer 150, 0.1. Spindle is capped at 12 000 rpm. Other materials scale speed and FR with
   `materialFactors`. These are practice values; real values come from the tool maker and the shop.
   Reference used: Haas carbide drill chart (wrought aluminium ≈ 200 m/min, 0.17–0.28 mm/rev with
   coolant through the tool), so the drill values here are deliberately gentler.
3. **Spot drill name.** Tool type shows as "CTR-DR (SPOT DRILL)" in English and "スポットドリル (CTR-DR)"
   (supotto doriru) in Japanese, instead of CENTER DRILL / センタドリル. The internal kind is still
   `centerDrill`, so saved data did not change.
4. **Strict decimal input is on by default**, like a real control: X10 = 0.010 mm, X10. = 10 mm.
   Old saved settings are switched on once (store version 1). The user can still turn it off.
   Lessons start with it on. All samples and lesson programs already use decimal points.
5. **Contour sample 01 fixed.** It now starts outside the stock (X−10 Y7), feeds down in the air and
   follows the tool-centre path (part edge + 3 mm radius, corner R13). D1 was removed, because there
   is no G41; the comments explain why. Speeds are S8000, F960.
6. **FCE MILL.** The face-milling unit is shown as "FCE MILL", the real Mazatrol unit name. Data still
   stores `"FACE MILL"`, so saved programs did not change. The tool name FACE MILL is unchanged.
7. **非常停止 (hijō teishi) emergency stop button** on the control panel. It stops motion, spindle and
   coolant at once and cancels the run. RESET does nothing while it is pressed. Press it again to
   release (a real one twists to release), then press RESET. New alarm code `emergencyStop`.
8. **Header label.** "Phase 6B · Lessons" is replaced by "Mazak FJV-250 style · Mazatrol + G-code".

Also updated: guide chapters 1, 3, 5, 6 and the alarm table (and `docs/guide-*.md` exports), glossary
entries for feed, facing and spot drill, README, `docs/nc-semantics.md`, and `AGENTS.md`.

### How to check by hand

- PROGRAM → Load Mazatrol sample → a tool row: FR column says mm/rev; the tap row shows 1.25.
  View as G-code: F values are rpm × FR.
- Type 300 in an end mill's FR: a warning says FR is mm/rev.
- TOOL DATA: T6 shows CTR-DR / スポットドリル. Mazatrol unit list shows FCE MILL.
- G-code: `G0 X10` warns and moves 0.010 mm (strict input is ticked).
- Load sample 01: it runs with no alarms and cuts a rounded outside contour.
- MEMORY → CYCLE START → press 非常停止: everything stops, RESET is greyed out. Press it again, RESET,
  then CYCLE START works.

## Open items and ideas

- Lathe / INTEGREX mode (phase 7): waits on which machine the user starts on.
- G41/G42 cutter compensation with D wear offsets.
- Setup lessons: work origin with a touch probe, tool length (the shop uses a WASP-40 presetter).
- README screenshot. (Pre-CYCLE START checklist, glossary search and program files were built in Dec 2026.)
- A separate "real" tool length to practise setup mistakes (tool longer than stored) in a run, not only in drills.
- Reading long FeatureCAM-style programs; drawings and measuring practice.
- RGH CBOR behaviour is not confirmed against a manual yet.
- Other machine models (SVC 2000L long bed, PFH-4800 horizontal), tool wear.
