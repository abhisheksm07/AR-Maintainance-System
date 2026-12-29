# Field assistance navigation redesign

## ELI5

Right now IndusXR has two places that look like help: a **Fixes & assists** catalog at `/fixes` and a separate **Quick Assist** page at `/assist`. Quick Assist repeats the scan, machine lookup, live telemetry, problems, guided procedures, and install prompt inside a bare mobile-style page, and links to it appear in the sidebar, topbar, and dashboard. That makes the site feel bigger than it is and leaves a technician unsure which page to open. This plan removes the duplicate Quick Assist page and the leftover browser-app plumbing, then makes **Field assistance** the one obvious starting point. From there a technician can scan a machine QR label or pick a machine, and the machine workspace keeps live telemetry, the 3D twin, fixes, AR, and guided procedures together. The sidebar becomes a short task-based menu, the topbar keeps only the scan shortcut, and the hardcoded `MACHINE-001` demo links are removed from global navigation. Old `/assist` bookmarks and installed browser shortcuts redirect to `/fixes` instead of breaking. All backend APIs and existing working routes stay as they are. Nothing is built until you approve this plan.

## Before → after

| Area | Before | After |
| --- | --- | --- |
| Help entry points | Quick Assist advertised in sidebar nav, sidebar CTA, topbar, and dashboard; real assistance catalog `/fixes` is one more item under Operations | One prominent **Field assistance** sidebar action and dashboard primary action; `/fixes` is the single canonical assistance page |
| `/assist` page | Separate 1,200-line `AssistPage.jsx` with its own lookup, scanner, telemetry socket, faults, fixes, procedures, and install UI | Route redirects to `/fixes` (preserving `?machine=ID`) and preselects that machine's tab; `AssistPage.jsx` and `assist.css` are deleted; old links still work |
| Sidebar | 8 always-visible links across 2 groups (plus Admin console for admins), Quick Assist CTA, and a Field tip card | Primary Field assistance action, then **Operations** (Overview, Machine registry, Scan asset) and **Records** (Maintenance history, Admin console for admins) |
| Topbar | Quick assist + Scan asset buttons | Only the Scan asset shortcut; breadcrumb names the canonical pages |
| Machine-specific shortcuts | Navbar, dashboard, and QR scanner hardcode `MACHINE-001` for telemetry/WebAR | Removed from global chrome; telemetry, 3D twin, and AR are opened from a machine's own workspace/registry card |
| Dashboard | "Open Quick Assist" primary button plus hardcoded `MACHINE-001` telemetry/WebAR card actions | "Field assistance" primary, "Scan machine QR" secondary, and a short scan → open → fix orientation card with real links |
| Assistance page copy | "Fixes & assists catalog" buried under Field tools | "Field assistance" heading, scan-first actions, same `/fixes` route, machine tabs, and `TroubleshootGuidePanel` |
| Browser-app leftovers | PWA manifest, installable `/assist` start URL, PWA icons, offline app-shell service worker, mobile-web-app meta tags | Manifest/install assets removed; one-release cleanup worker clears old cache and unregisters itself; old `/assist` installs still land on `/fixes`; normal site favicon kept |

## Why it matters

A technician on the floor should not have to decide between two similar help pages or guess why "Mobile WebAR" always opens one demo machine. One visible **Field assistance** action, one canonical URL (`/fixes`), and a clear **Scan → open machine → follow fix** path reduce navigation noise and make the real capability easy to find. Removing `/assist` also removes a second copy of safety-gated procedure and telemetry logic that would otherwise drift from the machine workspace. The legacy redirect and cleanup worker keep existing bookmarks and installed browser shortcuts working while retiring the rejected PWA direction.

## What caused this work

The owner's request was: “the frontend looks complex, user dont know how to get to assitance page, redesgin the navigation and the flow, and i think we dont need the quick assitpage, it is just a duplicate of whole website right? /gstack-autoplan”.

A code audit confirmed the duplication: `frontend/src/pages/AssistPage.jsx` is about 1,200 lines and re-implements machine lookup/QR, recent assets, telemetry, faults, fixes, procedure execution, and PWA install UI. Meanwhile `/fixes` (`FixesCatalogPage.jsx` + `TroubleshootGuidePanel.jsx`) already shows the cross-machine problem/fix catalog, and `/machines/:machineId` already combines the 3D twin, live telemetry, guides, AR, and procedure launch. The existing `docs/designs/indusxr-field-mobile-app.md` plan had also already rejected the `/assist` PWA in favor of a separate native field app, and the `feat/indusxr-field-mobile` branch contains that website cleanup but not a navigation redesign. On `main`, Quick Assist still has four entry points, the sidebar still points "Mobile WebAR" and "Fault telemetry" at `MACHINE-001`, and the dashboard repeats those hardcoded links.

## Owner's words

- The owner, 2026-12-29 14:06Z: "the frontend looks complex , user dont know how to get to assitance page , redesgin the navigation and the flow , and i think we dont need the quick assitpage , it is just a duplicate of whole website right? /gstack-autoplan" → does it

## Day one

| Action | Frequency | Source | Feature | Route | First build | Check |
| --- | --- | --- | --- | --- | --- | --- |
| Find help for a symptom from the sidebar or dashboard | Every shift / as needed | owner words 1 | Field assistance catalog | `/fixes` (Field assistance primary action) | This frontend build | Sidebar/dashboard action opens `/fixes` with the Field assistance heading and guide panel. |
| Scan a machine QR label to identify the asset | Each floor inspection | owner words 1 | QR asset scan | `/scan` → `/machines/:machineId` | This frontend build | Topbar Scan asset opens `/scan`; a valid scan opens that machine workspace. |
| Narrow fixes to one machine from the catalog | When diagnosing a known machine | owner words 1 | Machine-specific assistance tab | `/fixes?machine=ID` | This frontend build | Selecting a machine tab loads `/maintenance/assists?machineId=ID`; legacy `/assist?machine=ID` lands on the same tab. |
| Open live telemetry, 3D twin, or WebAR for the selected machine | During diagnosis or repair | owner words 1 | Machine workspace tools | `/machines/:machineId` (telemetry / twin / AR actions) | Existing machine workspace, kept reachable from this build | Machine page actions carry that machine's ID; no global `MACHINE-001` shortcut remains. |
| Open maintenance history or admin records | As needed | owner words 1 | Records navigation | `/history`; `/admin` for admins | This frontend build | Sidebar Records links render; Admin console appears only for admins. |

## Big decisions

1. **What happens to Quick Assist**
   - `d1a` **(recommended):** Delete `AssistPage.jsx` and `assist.css`, redirect `/assist` to `/fixes` with React Router `<Navigate replace />` (keeping `?machine=ID` as `/fixes?machine=ID`), and make `/fixes` the canonical **Field assistance** page. Zero duplicate UI, legacy links still work.
   - `d1b`: Keep `/assist` rendering the catalog itself (duplicate route for the same component). Adds redirect-like aliasing without a second page, but leaves confusing extra URL and route metadata.
   - `d1c`: Keep Quick Assist and only remove its sidebar/topbar links. Still leaves duplicate logic and a reachable dead-end page; not recommended.

2. **How the new navigation is organized**
   - `d2a` **(recommended):** Put one prominent **Field assistance** action at the top of the sidebar (`/fixes`), followed by **Operations** (Overview, Machine registry, Scan asset) and **Records** (Maintenance history, Admin console when admin). Drop Quick Assist links, the separate install CTA, the Field tip card, and hardcoded telemetry/AR links. Global chrome becomes task-based; machine-specific tools live on the machine.
   - `d2b`: Only remove Quick Assist entries and leave the rest of the sidebar structure mostly alone. Smaller diff, but `/fixes` remains one of six "Operations" items and the hardcoded `MACHINE-001` links remain misleading.
   - `d2c`: Merge scanning and the fixes catalog into one new assistance page. More work, duplicates the existing scanner, and mixes two different jobs (identify an asset vs. browse fixes); rejected.

3. **What to do with hardcoded `MACHINE-001` global shortcuts**
   - `d3a` **(recommended):** Remove them from the navbar, dashboard, and QR scanner. Telemetry and AR remain one click away inside the machine workspace and from each machine card in the registry; the dashboard card explains the flow with real `/scan` and `/machines` links.
   - `d3b`: Point the shortcut at the first machine returned by `/api/machines`. Still arbitrary when a plant has multiple assets, and wrong if the list is empty or reordered.
   - `d3c`: Leave them. Easy for the seeded demo, but misleading for every real machine ID; not recommended.

4. **How much of the old PWA removal to include**
   - `d4a` **(recommended):** Remove the manifest, install metadata, and PWA-only icons (keep the normal site favicon), replace `sw.js` with the one-release cleanup worker from the existing mobile plan/branch, and make `main.jsx` update an existing registration but never register a new worker. Pair with the `/assist` redirect.
   - `d4b`: Delete only the manifest link and stop registering the worker. Installed phones can keep the old cached `/assist` shell until the user clears site data.
   - `d4c`: Delete `sw.js` without a cleanup worker. Same stale-cache risk for existing installs.

**Bigger outcome (recommended off):** Turn Field assistance into a context-aware launcher that remembers the last scanned machine and shows live open faults inline. *What it takes:* new persisted client state or backend per-user recent-assets API, plus fault-aware ordering; useful later, but this change only needs the navigation and one canonical help page.

## Implementation plan

### Prior art & build-vs-reuse

- **Q1 — What already exists?** In this repo, `/fixes` already renders the cross-machine troubleshooting catalog through the shared `TroubleshootGuidePanel`, `/machines/:machineId` already holds the machine workspace (3D twin, telemetry, guides, AR), and `docs/designs/indusxr-field-mobile-app.md` already specifies removing the `/assist` PWA plus the one-release cleanup worker; `feat/indusxr-field-mobile` contains that cleanup code. Outside the repo, no new library or service is needed: this is standard React Router navigation and static asset cleanup using packages already installed.
- **Q2 — Reuse / adapt / build / skip:**

  | Candidate | Disposition | Fit, upkeep, security/operations |
  | --- | --- | --- |
  | Existing `/fixes` page + `TroubleshootGuidePanel` | **Reuse** | Already works against `/maintenance/assists`, has loading/error/empty states, filters, 3D/AR/procedure links; in-repo code, no new license or runtime dependency |
  | Existing `/scan` page + `/machines/:machineId` workspace | **Reuse** | Already owns QR lookup and machine-context tools; avoids a second scanner/telemetry implementation |
  | Existing `AssistPage.jsx` + `assist.css` | **Skip and delete** | Duplicates core flows and owns the rejected PWA install UI; keeping it creates maintenance and inconsistent safety behavior |
  | Sidebar/topbar shell and CSS tokens in `shell.css`, `responsive.css` | **Adapt** | Reuse current look, move the primary assistance CTA styling into `shell.css`, delete unused Quick Assist/shortcut styles |
  | One-release `sw.js` cleanup worker from `feat/indusxr-field-mobile` | **Adapt / port** | Same-file replacement for old `/sw.js`, deletes `indusxr-*` caches, unregisters itself, reloads controlled windows; no new dependency, no fetch handler |
  | New navigation library, state manager, or backend changes | **Skip** | Plain React Router links and existing CSS handle this; backend APIs and data models stay unchanged |

- **Q3 — Strongest evidence against this direction:** The old `/assist` setup was an installable, offline-friendly phone experience; removing it removes the browser-installed companion until the separate IndusXR Field app is deployed. That trade-off was already accepted in `indusxr-field-mobile-app.md` (owner rejected the PWA direction), and keeping two field surfaces is exactly what makes the website confusing. The plan keeps the website usable on a phone, preserves a legacy redirect, and leaves the field workflow in the machine workspace where telemetry, guides, and AR already meet.
- **Q4 — What the research changed:**

  | Decision | Changed (yes/no) | Origin | Note |
  | --- | --- | --- | --- |
  | Pick `/fixes` as canonical assistance page; remove `/assist` | yes | brief/baseline | Owner requested removing the duplicate Quick Assist page; code audit confirmed `/fixes` is the existing real catalog |
  | Keep `/assist` redirect instead of deleting the route outright | yes | internal peer/code audit | Existing mobile plan deleted the route; redirect preserves old bookmarks and installed PWA `start_url` |
  | Preserve machine context in legacy `/assist?machine=ID` links | yes | internal peer/code audit | Redirect keeps the query as `/fixes?machine=ID`; the catalog preselects that machine tab and falls back to All machines if the ID is unknown |
  | Replace Quick Assist/sidebar clutter with one prominent Field assistance entry | yes | engineering judgment | Task-based navigation matches the scan → machine → fix flow; avoids promoting a second page |
  | Remove hardcoded `MACHINE-001` link targets | yes | internal peer/code audit | Audit found hardcoded links in Navbar, MainDashboard, and QRScannerPage that bypass the selected machine; QR scanner quick-lookup chips stay intentionally as form aids |
  | Make the PWA cleanup check repeatable and gate follow-up removal | yes | engineering judgment | Production-preview procedure exercises the cleanup build; `sw.js` and its update trigger are removed only after one production release cycle and owner confirmation |
  | Reuse existing `/fixes`, `/scan`, machine workspace, and `TroubleshootGuidePanel` | no | engineering judgment | Unchanged (justified): these already implement the needed flows; no new UI library or API is required |
  | Port one-release PWA cleanup worker instead of only deleting registration | no | brief/baseline | Unchanged (justified): already chosen in `indusxr-field-mobile-app.md` and implemented on the mobile branch; web cleanup is still required for existing installs |

  External decision shifts: 0. Overlay on existing design: yes.

- **Q5 — Where the research stopped:** 1 pass, 3 recorded verification/substantive checks (owner request, frontend route/nav/page code audit, existing mobile plan + branch cleanup audit), 0 external searches, 0 external sources that changed a decision. Invariance check: would another pass flip a disposition, license constraint, or architectural fork? No, because all candidates are in-repo code with no external dependency, and the only product trade-off (losing the rejected PWA) is already settled by the owner's earlier direction and this request.

### Files and steps

The core problem is duplicated help surfaces and too many competing shortcuts. The one idea is **one canonical Field assistance page plus machine-context tools**: keep `/fixes`, delete `/assist`, make Field assistance visually primary in the sidebar and dashboard, and move telemetry/AR access to the machine where a real `machineId` exists. Reuse existing pages, components, API endpoints, and styles; nothing in the backend changes.

1. **Remove the duplicate page and preserve the URL (`frontend/src/App.jsx`, `frontend/src/main.jsx`, delete files)**
   - Remove the `AssistPage` import and `<Route path="/assist" element={<AssistPage />} />`.
   - Replace the route with a small `LegacyAssistRedirect` helper in `App.jsx` (using `useLocation`) that sends `/assist` to `/fixes` and `/assist?machine=ID` to `/fixes?machine=<encodeURIComponent(ID)>` via `<Navigate replace />`. Old bookmarks, docs, installed PWA `start_url` values, and machine-scoped help links then land on the catalog.
   - Change `isBareRoute` to `pathname === '/login' || pathname.startsWith('/ar/')`.
   - Delete `frontend/src/pages/AssistPage.jsx` and `frontend/src/styles/assist.css`; remove the `assist.css` import from `main.jsx`.

2. **Rebuild the sidebar around the field task (`frontend/src/components/Navbar.jsx`, `frontend/src/styles/shell.css`)**
   - At the top of the sidebar navigation, add one primary `NavLink` to `/fixes` labelled **Field assistance** with a short sublabel such as “Fixes, guides & AR help” and an active state. Reuse the visual treatment of the current shortcut CTA, but define its styles in `shell.css`.
   - Reduce the nav sections to:
     - **Operations:** Overview (`/dashboard`), Machine registry (`/machines`), QR asset scan (`/scan`).
     - **Records:** Maintenance history (`/history`), Admin console (`/admin`, admins only).
   - Remove the Quick Assist nav link, the sidebar Quick Assist install CTA, the "Mobile WebAR" and "Fault telemetry" links, and the Field tip card. Remove now-unused icon imports and unused `.sidebar-utility` / `.sidebar-note*` styles.
   - Keep the sidebar footer (API status, user card/sign-in) and existing mobile drawer/backdrop behavior unchanged.

3. **Simplify the topbar (`frontend/src/components/Topbar.jsx`)**
   - Remove the Quick assist button, its `ListChecks` icon import, and the `/assist` route-meta branch.
   - Keep a single right-side action: the existing **Scan asset** button to `/scan`.
   - Update `/fixes` breadcrumb metadata to match the new naming (section “Field help” / page “Field assistance”), and keep all other route metadata unchanged.

4. **Make `/fixes` the obvious Field assistance page (`frontend/src/pages/FixesCatalogPage.jsx`)**
   - Change the header to eyebrow “Field help”, title **Field assistance** with accent on “assistance”, and copy that tells the user to scan a machine QR label or pick a machine tab to find symptoms and fixes.
   - Make `useSearchParams` the single source of truth for the selected machine: derive `selectedMachine` from the `machine` query parameter normalized with `trim().toUpperCase()` (matching the backend's machine-ID convention at `backend/src/routes/machineRoutes.js:40`), defaulting to `ALL`. After `/machines` resolves, if a normalized value other than `ALL` is not in the registry (or the registry request fails), replace the URL with `/fixes` to clear the invalid parameter and fall back to `ALL`. When a `machine` query parameter is present, wait for that registry resolution before fetching guides so an unknown bookmark does not trigger a doomed `/maintenance/assists` request; with no `machine` parameter, fetch guides in parallel with the registry as today. Update the query on tab click (`machine=ID`, removed for All) with `replace` so refresh, sharing, and `/assist?machine=ID` land on the same tab.
   - Make **Scan machine QR** the primary page action and **Machine registry** the secondary action, keeping the existing `/fixes` route, `/maintenance/assists` request, and `TroubleshootGuidePanel` wiring unchanged.

5. **Clean the dashboard and remove hardcoded demo links (`frontend/src/pages/MainDashboard.jsx`, `frontend/src/pages/QRScannerPage.jsx`)**
   - Dashboard header actions: primary **Field assistance** (`/fixes`) and secondary **Scan machine QR** (`/scan`). Drop the extra Machine library button from the header because the sidebar and monitored-machinery section already provide it.
   - Replace the launch card's hardcoded `/monitoring/MACHINE-001` and `/ar/MACHINE-001` actions with the real field flow: title “From scan to fix, in one flow.”, short scan → open machine → follow fix copy, and one action **Browse machines** (`/machines`). Keep the card's visual style; remove unused `Smartphone` import.
   - In `QRScannerPage.jsx`, remove the hardcoded **Open mobile WebAR** link to `/ar/MACHINE-001` and its `Smartphone` import; keep the **Browse assets** link and scanner/manual lookup behavior. The manual input prefill (`MACHINE-001`) and `QUICK_LOOKUPS` chips (`MACHINE-001`–`MACHINE-004`) stay deliberately as seeded-demo form aids that only fill the manual ID field; they are not global machine/AR link targets.

6. **Retire the browser-app shell safely (`frontend/index.html`, `frontend/public/`, `frontend/src/main.jsx`)**
   - Delete `frontend/public/manifest.webmanifest`, `frontend/public/icons/apple-touch-icon.png`, `frontend/public/icons/icon-192.png`, and `frontend/public/icons/icon-512.png`. Keep `frontend/public/icons/favicon-32.png` and its `<link rel="icon">` so the website still has a favicon.
   - Remove `mobile-web-app-capable`, `apple-mobile-web-app-*`, the manifest link, and the apple-touch-icon link from `index.html`.
   - Replace `frontend/public/sw.js` with the one-release cleanup worker (from the existing mobile plan/branch): skip waiting on install; on activate delete `indusxr-*` caches, unregister itself, and reload controlled windows once; no fetch handler and no caching.
   - In `main.jsx`, remove `navigator.serviceWorker.register('/sw.js')`; in production only check for an existing registration and call `registration.update()` so installed browsers pick up the cleanup worker without creating new registrations for clean browsers.
   - Follow-up removal condition: keep `sw.js` and the production existing-registration `update()` block until the cleanup build has been live on the production host for one full release cycle (at least 30 days) **and** the owner has confirmed the production-preview / installed-PWA check passes. Then delete both together in a follow-up change; do not remove the worker earlier.

7. **No operator-doc edits in this plan**
   - Owner constraint: this change is frontend-only, so do not edit `docs/TELEMETRY_AND_DATASETS.md` here. Its stale `/assist` mentions (lines 9 and 31) remain as a NOT-in-scope item for a separate docs-only change. Leave historical design documents and the mobile branch untouched.

Do not touch backend routes/models/seeds, the `feat/indusxr-field-mobile` worktree, or any unrelated PBR/model changes currently in the working tree. Do not add dependencies or commit unless asked after verification.

### Verification

- Run `cd frontend && npm run build`; it must complete with zero errors.
- Source checks (run against `frontend/src`, `frontend/public`, and `frontend/index.html`; exclude generated `dist/` and `node_modules/`):
  - No `AssistPage`, `assist.css`, `manifest.webmanifest`, `/icons/icon-`, or `apple-touch-icon` references remain in those frontend source paths (excluding the intentional `/assist` redirect helper and comment).
  - No `to="/assist"` links remain; only the redirect helper references `/assist`.
  - No hardcoded `to="/ar/MACHINE-001"` or `to="/monitoring/MACHINE-001"` link targets remain anywhere in `frontend/src`; the `QUICK_LOOKUPS` values in `QRScannerPage.jsx` are intentional seeded-demo form aids, not links.
  - Existing routes (`/dashboard`, `/machines`, `/machines/register`, `/machines/:machineId`, `/scan`, `/fixes`, `/monitoring/:machineId`, `/procedures/:procedureCode`, `/history`, `/admin`, `/ar/:machineId`) are still registered.
- Manual browser smoke on `npm run dev` with backend available (or verify static behavior if backend is not running):
  - `/assist` redirects to `/fixes`; `/assist?machine=MACHINE-002` and lowercase `/assist?machine=machine-002` land on `/fixes` and preselect that machine's tab when it is in `/machines`; an unknown `?machine=UNKNOWN` falls back to All machines and clears the query. `/fixes` shows the Field assistance heading, tabs, and guide panel, with readable loading/error/empty states.
  - Clicking a machine tab updates `?machine=` with replace (no extra Back entry); refresh keeps the selected tab.
  - `git status --short` shows no edit to `docs/TELEMETRY_AND_DATASETS.md` or any backend file.
  - Sidebar highlights Field assistance on `/fixes`; admin link appears only for admins; mobile drawer opens/closes and navigates.
  - Topbar shows only Scan asset; breadcrumb reads Field assistance on `/fixes`.
  - Dashboard buttons go to `/fixes` and `/scan`; the launch card goes to `/machines`; no hardcoded telemetry/WebAR links remain.
- Production-preview PWA cleanup check (repeatable; `npm run build && npm run preview` serves the production build, so `import.meta.env.PROD` is true; no browser test runner is installed, so this is a browser DevTools check):
  1. From a clean browser profile on baseline `main` (or a temporary baseline worktree), run `cd frontend && npm run build && npm run preview -- --port 4173`, open `http://localhost:4173/assist`, let the old `/sw.js` activate, and confirm `await caches.keys()` contains `indusxr-quick-assist-v1`.
  2. Stop the preview, rebuild the changed frontend, and serve it on the same origin (`http://localhost:4173`). Open `http://localhost:4173/assist`, wait for the cleanup worker's reload, then assert in DevTools: `(await navigator.serviceWorker.getRegistrations()).length === 0`, `await caches.keys()` contains no `indusxr-*` keys, and the page is on `/fixes`.
- Owner gate before follow-up deletion: do not delete the cleanup worker and `getRegistration().update()` trigger until the production-preview check above passes, and after deployment the owner confirms the same cleanup on the production host; schedule removal only after one full production release cycle. The site favicon still resolves.
- Failure-mode checks: empty machine list still renders `/fixes` tabs/panel and `/machines`; unknown `?machine=` falls back to All machines; API failure shows existing error alert; `/login` and `/ar/:machineId` remain bare routes without shell.

### Alternatives

- **Keep `/assist` and only remove its links:** Less deletion, but the duplicate page and its telemetry/procedure code remain and bookmarks can still open a competing layout.
- **Make `/assist` canonical instead of `/fixes`:** More work because `/fixes` already serves the full cross-machine catalog and is wired into `TroubleshootGuidePanel`; `/assist` is the duplicate.
- **Merge scan + catalog into a new single help route:** Risks duplicating the working QR scanner and adds a new component instead of reusing `/scan` and `/fixes`.
- **Leave the PWA worker alone:** Existing installs would keep old cached `/assist` assets and could show stale navigation after deployment.
- **Point global telemetry/AR links at `machines[0]`:** Works for one seeded asset but silently picks the wrong machine in a real fleet.

### Trade-offs

- The website loses the installable Quick Assist PWA; users rely on the normal responsive site until the separate IndusXR Field app is available. This is intentional per the earlier rejected-PWA decision.
- "Fixes & assists" is renamed **Field assistance** in navigation/copy, while the `/fixes` URL stays stable for links and bookmarks.
- Deleting hardcoded shortcuts means the demo flow now requires a scan or one machine selection before opening telemetry/AR, which is the correct context for those tools.
- The cleanup worker file must stay at `/sw.js` for one full production release cycle (at least 30 days) and may be removed with its `update()` trigger only after the owner-confirmed cleanup check passes; keeping it is temporary technical debt.

### What can't be undone

Nothing is irreversibly destructive to data: code, styles, and icons are git-reversible and no backend data changes. One outside effect is intentional: on the next online visit, browsers with the old Quick Assist PWA installed will unregister its service worker and delete its cached shell; restoring the old installable PWA would require republishing the old manifest/service worker and having users install again.

### What's still uncertain

- A real phone/browser profile with the old PWA installed has not been tested in this environment; the repeatable production-preview procedure is specified, but the end-to-end installed-PWA check on the production host remains an owner gate before the follow-up deletes `sw.js`.
- Exact sidebar spacing on narrow phones may need a small CSS adjustment after a visual check; existing responsive breakpoints and drawer behavior are otherwise preserved.
- If any external bookmark or integration outside this repo uses `/assist`, the redirect covers browser navigation; server-side/deep-link callers that expect the old page DOM are not applicable here.

## Review record

- Outside review: `muse-ember-1.1-free` (Meta family) read the whole plan once and raised 4 findings (2 Medium, 2 Low).
- F1: fixed: `/assist?machine=ID` redirects to `/fixes?machine=ID`; `FixesCatalogPage` preselects the matching tab, syncs tab changes to the query, and falls back to All machines for unknown IDs; smoke check added.
- F2: fixed: verification now includes a repeatable production-preview PWA cleanup check (baseline build registers old worker; changed production build clears cache and registration), and owner confirmation gates the follow-up removal of `sw.js`.
- F3: fixed: kept the manual prefill and `QUICK_LOOKUPS` chips explicitly as seeded-demo form aids and narrowed the source check to `/ar/MACHINE-001` and `/monitoring/MACHINE-001` link targets.
- F4: fixed: named the removal trigger—one full production release cycle (at least 30 days) after deployment and a passed owner-confirmed cleanup check, then delete `sw.js` and the `getRegistration().update()` block together.
