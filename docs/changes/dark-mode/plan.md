# Plan: dark mode

Builds `docs/changes/dark-mode/intent.md`. The requirements are already in `docs/spec.md`: G8, G11, G12, Concern 16, acceptance criteria 7 to 9 and the color table under Colors. The change is in the frontend only, with no API or database change and no new dependency.

## Approach

- **One definition per token.** Each token in `frontend/src/styles/index.css` holds both values: `--color-page: light-dark(#f0f4f5, #04232e)`. `:root` has `color-scheme: light`, and `:root[data-theme="dark"]` has `color-scheme: dark`. Switching the attribute changes every token and the browser's own controls (date pickers, checkboxes, scrollbars).
- **Components use tokens only.** Every hex and `rgba` value in a component becomes a token: a Tailwind class, or `var(--color-…)` in styles, SVG attributes and `lib/stages.ts`. The theme block becomes `@theme static`, so Tailwind also emits tokens that only TypeScript refers to.
- **The mode is set before the first paint.** A short inline script in `index.html` reads local storage (key `accountable-theme`) and sets `data-theme`. The stylesheet moves from an import in `main.tsx` to a `<link>` in `index.html`, because the dev server otherwise adds CSS from JavaScript, after a white first paint.
- **The switch** is a `<button role="switch" aria-checked>` labeled "Dark mode".

### Tokens to add

Existing names stay (`sea`, `sea-ink` and so on). `midnight` and `mist` stay the same in both modes.

| Token | Light | Dark | Replaces |
| --- | --- | --- | --- |
| `negotiation` | `#073b4c` | `#cdd8db` | the Negotiation fill and dot |
| `on-negotiation` | white | `#073b4c` | text on that fill |
| `negotiation-ink` | `#073b4c` | `#cdd8db` | Negotiation pill and header text |
| `negotiation-tint` | `#e1e8ea` | `#2b3d44` | `midnight-tint` |
| `danger` | `#c9284f` | same | `raspberry-ink` as the Delete button fill |
| `on-fill` | white | same | the literal white in stage styles (New, Lost) |
| `inverse` | `#073b4c` | `#cdd8db` | tooltips (table and revenue chart), selected filter pill |
| `on-inverse` | white | `#073b4c` | their text |
| `on-inverse-muted` | `#cdd8db` | `#073b4c` | the pill's count, the chart tooltip's month |
| `backdrop` | Midnight at 32% | black at 60% | the dialog overlay |
| `menu` | `#ffffff` | `#10252e` | the searchable select's list |
| `menu-hover` | `#f4f7f8` | `#1c2e36` | its highlighted option |

The other tokens take their dark values from the spec's color table and tint list. Fills (`sea`, `sea-hover`, `marigold`, `marigold-pale`, `coral`, `cerulean`, `raspberry`, `slate`) are the same in both modes. The Lost ink is `#53707a` in light and `#93a9b1` in dark. Shadows stay as they are.

## Files that change

New:

| File | What it holds |
| --- | --- |
| `frontend/src/lib/theme.ts` | The current mode (read from `data-theme`), setting it and saving it, and a `useTheme()` hook. If local storage can't be used, the switch still works for the visit. |
| `frontend/src/lib/theme.test.ts` | Unit tests, under [Proof](#proof). |
| `frontend/src/components/layout/ThemeSwitch.tsx` | The labeled switch. |
| `frontend/src/components/layout/ThemeSwitch.test.tsx` | Unit tests. |
| `frontend/src/styles/tokens.test.ts` | Contrast and "no colors outside the tokens" tests. |
| `e2e/sc9-dark-mode.spec.ts` | Acceptance criterion 9, and the four screenshots. |
| `docs/changes/dark-mode/{dashboard,pipeline}-{light,dark}.png` | Screenshots (success criterion 3). |

Changed:

| File | Change |
| --- | --- |
| `frontend/index.html` | Inline script and stylesheet link. |
| `frontend/src/main.tsx` | Drop the CSS import. |
| `frontend/src/styles/index.css` | Two-value tokens, the new tokens, `color-scheme`. |
| `frontend/src/lib/stages.ts` | Stage, status and activity styles use `var(--color-…)`. |
| `frontend/src/App.tsx` | Pass the mode to the toaster and give it token colors. |
| `components/layout/Sidebar.tsx` | The switch, below the Today card. |
| `components/ui/Button.tsx` | Primary text `text-midnight` (`ink` would turn Sea Mist on Sea Green). Delete button uses `danger`. |
| `components/ui/Dialog.tsx` | `backdrop`. |
| `components/ui/Field.tsx`, `SearchBox.tsx` | Focus and error rings. |
| `components/ui/SearchableSelect.tsx` | `menu` and `menu-hover`. |
| `components/ui/SegmentedFilter.tsx` | `inverse` tokens. |
| `components/dashboard/RevenueChart.tsx` | Grid, axis labels, hover band, dots and tooltip. |
| `components/dashboard/PipelineRing.tsx` | Track and center text. |
| `components/dashboard/Sparkline.tsx`, `HeadlineFigures.tsx` | Dot outline in `panel`, line colors, dividers. |
| `components/dashboard/DealsWonChart.tsx` | Count inside the bar `text-midnight`. A zero stays muted. |
| `components/pipeline/BoardColumn.tsx` | Focus ring and drop gap. |
| `components/forms/ActivityForm.tsx` | Error ring and checkbox accent. |
| `components/timeline/ActivityEntry.tsx`, `Timeline.tsx` | Checkbox accent and row lines. |
| `components/table/DataTable.tsx`, `components/layout/RecordParts.tsx` | Row lines. |
| `pages/DealsPage.tsx` | Lost reason tooltip in `inverse`. |
| `e2e/sc7-look.spec.ts` | Full-page screenshots in both modes. |
| `docs/STATUS.md` | What was built. |

Paths starting `components/` or `pages/` are under `frontend/src/`. `docs/spec.md` needs no change unless the build settles something differently from it.

## Order of work

Each phase ends with `npm run check:quick` passing.

**Phase 1: tokens, with no visible change.**
1. Before touching code, screenshot every page in sc7's list, plus an open dialog, select, tooltip and toast, into `tmp/light-before/` (git-ignored) with a temporary spec.
2. Add the new tokens with their light values only, and replace every color written in a component.
3. Add the "no colors outside the tokens" test.
4. Compare against the screenshots on the same day, since the sample dates move with it. Any difference is a bug.

**Phase 2: dark values and remembering the mode.**
1. Turn the tokens into `light-dark()` pairs and set `color-scheme`.
2. Write `theme.ts`, the inline script and the stylesheet link.
3. Add the theme and contrast tests.
4. Check in Chrome, under `npm run dev`, that a dark reload shows no white and that editing `index.css` still hot reloads.

**Phase 3: the switch.**
1. Add `ThemeSwitch` to the sidebar and pass the mode to the toaster.
2. Write its unit tests and `sc9-dark-mode.spec.ts`.

**Phase 4: check every screen in dark mode.**
1. By eye, at 1440px and 1280px: all eight pages, every form and confirmation, the select inside a dialog, the date picker, tooltips, toasts, hover and focus states, a card mid-drag, empty states and "Not found".
2. Compare the revenue chart, funnel, ring and board with the brand skill.
3. Fix what's wrong in the tokens. Add a token if one is missing.

**Phase 5: finish.**
1. Extend sc7 to both modes and save the four screenshots in this folder.
2. Repeat the light comparison (only the switch should differ), then delete the temporary spec.
3. Update `docs/STATUS.md` and run `npm run check`.

Review and `docs/IMPROVE.md` follow at Deploy.

## Risks

| Risk | What we do about it |
| --- | --- |
| Light mode changes by accident while colors move into tokens. | Phase 1 changes no values and is compared against screenshots. |
| Text on a filled color inherits `ink` and turns Sea Mist in dark mode, unreadable on Sea Green or Marigold. | Text on fills always names a fixed token. sc9 checks the primary button and the deals-won count. |
| A flash of light mode on reload. | Inline script and linked stylesheet, tested in sc9 with the app's script held back. |
| The build tooling rewrites `light-dark()` and it stops following `color-scheme` on a subtree, or the linked stylesheet stops hot reloading. | Check both in Phase 2, in dev and in `npm run build`. The fallback for the first is a `:root[data-theme="dark"]` block of overrides beside `@theme`, still in the one file. |
| A color attribute on an SVG (Recharts, the ring) doesn't resolve `var()`. | sc9 reads the computed colors of the chart and ring. Move any that fail to `style`. |
| Sonner's own styles win over ours. | Pass its `theme` prop and check success and error toasts in Phase 4. |
| In dark mode a `soft` list over a dialog has the same color as its `soft` highlight. | The `menu-hover` token. |
| The inline script and `theme.ts` both name the storage key and could drift apart. | sc9 sets the mode with the switch and reloads, which covers both. |
| The sidebar is short of room on a low screen. | It already scrolls. Check at 1280 by 720. |

### Choices this plan makes

- Placeholder text stays `ink-muted` at 70%. It is 3.88:1 in dark mode, better than light mode's 2.78:1, but below 4.5:1. Changing it would change light mode. Say if placeholders should count as text for the contrast rule.
- Two tabs open at once don't sync. The other tab follows on its next reload.
- The favicon stays the same in both modes.

## Proof

`npm run check` passes, including the frontend's 80% coverage.

### Unit tests (Vitest)

| File | Tests |
| --- | --- |
| `lib/theme.test.ts` | Light when nothing is set. Setting dark puts `data-theme` on the page and saves it. Setting light does the same. When local storage throws, the mode still changes. |
| `components/layout/ThemeSwitch.test.tsx` | It is a switch named "Dark mode", off by default. Click, Space and Enter each toggle it, and `aria-checked` follows. It shows on when the page is already dark. |
| `App.test.tsx` (add) | The switch is in the sidebar after the Today card, and is still there after moving to another page. |
| `styles/tokens.test.ts` | In both modes, each ink and `ink-muted` is at least 4.5:1 on `page`, `panel`, `soft` and every tint, and the text on `inverse`, `menu`, `danger` and `negotiation` is too. No `.ts` or `.tsx` file outside tests contains a hex or `rgb` color. |

The backend has no new tests because it doesn't change.

### End-to-end tests (Playwright)

`e2e/sc9-dark-mode.spec.ts`, each failing on any console error:

1. The app starts light, even when Chrome is set to prefer dark.
2. Turning the switch on changes the page, sidebar and panel colors to the spec's values. After a reload it is still on and dark. Turning it off and reloading gives light.
3. The keyboard alone reaches and toggles the switch.
4. The mode holds on every section and on a record page.
5. With the app's script replaced by an empty one, a reload in dark mode still paints the dark page color (no flash).
6. In dark mode, these have the expected colors: a dialog and its backdrop, the select's list inside it, the lost reason tooltip, a toast, the revenue chart's tooltip, the ring's center text, the Negotiation funnel step, the primary button's text and the Delete button.
7. Screenshots of the dashboard and pipeline in both modes are saved to `docs/changes/dark-mode/`, only when `SAVE_SCREENSHOTS=1` is set, so a normal test run doesn't change tracked files.

`e2e/sc7-look.spec.ts`: full-page screenshots of every section at 1440px and 1280px in both modes, with no sideways overflow.

The existing tests pass unchanged, which shows light mode still behaves as before.

### By hand

Phase 4's screen check, and the light mode comparison from Phases 1 and 5.
