# Project notes

A running log of changes: what changed, why, how to check it by hand, and what is still open.
Newest first. The project brief is `AGENTS.md`; G-code and Mazatrol rules are in `docs/nc-semantics.md`.

## Status (Dec 2026)

- Phases 1–6B were built with Codex (last change 22 Nov 2026). From Dec 2026 Claude builds the project.
- Live site: nc-practice-sim.vercel.app (deploys from `main`). Each pull request gets a Vercel preview.
- Target machine for practice: the Mazak FJV-250 style vertical machining centre (Mazatrol + EIA/ISO G-code).
- Tests: 529 Vitest tests. Run `npm test` and `npm run build` before every pull request.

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
- Pre-CYCLE START setup checklist; glossary search; README screenshot; save programs to a file.
- Reading long FeatureCAM-style programs; drawings and measuring practice.
- RGH CBOR behaviour is not confirmed against a manual yet.
- Other machine models (SVC 2000L long bed, PFH-4800 horizontal), tool wear.
