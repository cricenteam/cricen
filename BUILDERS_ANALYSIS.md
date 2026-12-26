# Builders & Studios Architecture Analysis (`cricen`)

Comprehensive technical analysis of the **Theme Builder** and every other visual/template/code builder, studio, and editor in `d:\im\sii`.

---

## 1. Executive Summary & Builder Inventory

This codebase contains **8 distinct builder/studio/editor subsystems** spanning three generations of tooling. A clear architectural migration is underway across both themes and documents: moving away from `@puckeditor/core` block editors toward bespoke purpose-built editors (a modular template IDE for themes, and a freeform layered canvas for ID cards & documents) while keeping legacy Puck editors and DB columns alive for backward compatibility.

| Subsystem | Role / Audience | Default Engine | Legacy / Fallback Engine | Core Entry / Component Files | Persistence Tables | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Theme Builder (Dual-Mode)** | Developers (base blueprints) & Creators (tenant clones) | **Modular Code IDE** (`ModularThemeStudio.tsx`, 1,337 lines) | **Puck Visual Studio** (`PuckThemeStudio.tsx`, 2,125 lines) | `src/component/themes/**`, `src/lib/themes/**`, `src/lib/themes/engine/**` | `website_themes`, `themes_pages`, `theme_files`, `custom_themes`, `custom_pages`, `custom_theme_files`, `website_theme_*` | Active (dual-mode) |
| **2. Document / Certificate / Receipt Template Builder** | Developers only (admins restricted) | **Layered Canvas Studio** (`LayeredTemplateStudio.tsx`, 1,058 lines) | **Puck Document Studio** (`PuckDocumentStudio.tsx`, 485 lines) + HTML/SVG fallback | `src/component/developer/templates/DeveloperTemplatePuckBuilder.tsx`, `src/component/templates/**`, `src/lib/templates/**` | 11 task pairs (`system_*_templates`, `website_*_templates`, except `developer_id` which has no website table) | Active (3-gen DB schema) |
| **3. ID Card Builder** | Developers only (admins restricted) | **Layered Canvas Studio** (`LayeredTemplateStudio.tsx`) | **Puck ID Card Studio** (`IdCardPuckStudio.tsx`, 635 lines) | `src/component/templates/IdCardPuckStudio.tsx`, `idCardPuckConfig.tsx` (1,237 lines), `idCardPuckStarter.ts` (874 lines) | `system_{student,teacher,officer,developer,club_member}_id_templates` & website mirrors | Active (dual-mode) |
| **4. Admin Page Builder** | Tenant Admins | **Raw JSON & Token Form Editor** (`admin-panel/page-builder/page.tsx`, 654 lines) | — | `src/app/[domain]/(admins)/admin-panel/page-builder/page.tsx`, `src/app/api/[domain]/admin-panel/page-builder/route.ts` | `custom_themes`, `custom_pages`, `website_theme_styles/navbars/sidebars/footers/cards/announcement_cards` | Active (legacy-only; misses modular files) |
| **5. Email & SMS Communication Theme Builders** | Developers (create/manage) & Tenant Admins (select/assign + overrides) | HTML/Text Merge-Tag Editors | — | `src/app/(developers)/developer/email-themes/page.tsx` (634 lines), `sms-themes/page.tsx` (566 lines), `admin-panel/communication-themes/page.tsx` (990 lines), `src/lib/communications/themeRenderer.ts` (518 lines) | `platform_email_themes`, `platform_sms_themes`, website communication settings | Active |
| **6. Marketing Home Visual Editor** | Public marketing landing page visitors | Custom DnD row/column demo widget | — | `src/component/marketing/home/pages/VisualEditor.tsx` (490 lines), imported by `src/app/(home)/page.tsx` | None (ephemeral client state) | Active demo widget |
| **7. Course Content Studio** | Teachers & Tenant Admins | Tabbed CRUD studio (`contents`, `topics`, `videos`, `files`, `syllabus`, `learners`) | — | `src/component/website/courses/CourseContentStudio.tsx` (1,564 lines) | Course / topic / period / video / file tables | Active |
| **8. Desktop EXE Builder** | Tenant desktop app export | Binary payload appender | — | `src/lib/desktop/exeBuilder.ts` (100 lines), `campus-webview-base.exe` | Stateless runtime generation | Active |
| **9. Orphaned Prototype Builder** | None (unreferenced) | Portfolio section canvas prototype | — | `src/component/builder/Canvas.tsx` (144 lines), `src/component/builder/Navbar.tsx` (88 lines) | None | **Dead code** |

---

## 2. Deep Dive: Theme Builder Architecture

### 2.1 Dual Entrypoints & Mode Switching

Both editor routes default to `modular` mode and switch to `visual` only when `?editor=visual` is passed or the user clicks the toggle button:

- Developer: `src/app/(developers)/developer/themes/builder/[id]/page.tsx` (checks `canEditThemes(user)` via owner check or `themes`/`theme` permission).
- Creator: `src/app/(creator)/creator/[id]/themes/editor/[themeId]/page.tsx` (always `canEdit={true}` within creator ownership checked on the API).

Both render:
1. **`ModularThemeStudio`** — 3-pane IDE (`layouts/`, `partials/`, `pages/`, `styles/` file tree | code textarea + API bindings + route/SEO metadata | live isolated `<iframe srcDoc>` preview with desktop/tablet/mobile widths). Also includes a Theme Info & Cloudinary cover upload modal.
2. **`PuckThemeStudio`** — labeled *"Visual Theme Studio (Legacy Puck Blocks)"* — manages 5 surfaces (`pages`, `navbar`, `footer`, `sidebar`, `cards`), global design tokens, starter blueprints, card schemas, image assets, and an API explorer.

### 2.2 Modular Theme Engine (`src/lib/themes/engine/*`)

- **Schema (`types.ts`)**: Zod-validated `ModularFileCreateSchema` / `ModularFileUpdateSchema` / `DataBindingSpecSchema`. Four `file_kind`s: `'layout' | 'partial' | 'page' | 'style'`. Content max 500,000 chars.
- **Template Engine (`templateEngine.ts`)**: Custom Liquid/Twig-inspired lexer + recursive-descent parser + AST renderer supporting:
  - Comments `{# ... #}`
  - Variable output `{{ path.to.val | filter:arg }}` (HTML-escaped by default unless returning internal `SAFE_RAW_TOKEN` from `safe_css`)
  - Filters: `default`, `escape`, `upper`, `lower`, `trim`, `strip_tags`, `url_encode`, `safe_url`, `safe_css`, `truncate`, `date`, `count`/`length`, `json`
  - Control flow: `{% if %}` / `{% elsif %}` / `{% else %}` / `{% endif %}` (`||`/`or`, `&&`/`and`, `!`/`not`, `==`, `!=`, `>`, `<`, `>=`, `<=`), `{% for x in list %}...{% else %}...{% endfor %}` (with `forloop` metadata)
  - Partials: `{% include "partials/foo.tpl" with expr %}` (cycle & depth protection via `MAX_INCLUDE_DEPTH = 6`)
  - Layout wrapping via `{{ content }}` raw trusted slot + bundling published `style` files via `sanitizeCustomCss`.
- **Route Matcher (`routeMatcher.ts`)**: Matches normalized storefront paths against published `page` files' `route_path`. Supports static segments (score +10) and `[param]` dynamic segments (score +1). Homepage fallback checks `route_path === '/'`, `is_homepage`, or `home.tpl`/`index.tpl`.
- **Dynamic Data Binder (`dynamicDataBinder.ts`)**: Collects `data_bindings` from the active page, its layout, and all transitively included partials (via `extractIncludedPartials`), interpolates `{{ params.<key> }}`, and resolves all bindings in parallel via `Promise.all`.
  - In preview mode (`isPreview: true` or `!websiteId`): returns demo fixture payloads from `previewFixtures.ts` and `MODULAR_API_CATALOG`.
  - In live tenant mode: executes direct parameterized SQL queries scoped by `website_id`, cached in Redis for 90s under `website:${websiteId}:binding:${sha1}`.
- **API Catalog (`apiCatalog.ts`)**: Lists 46 `home/*` endpoints across 4 categories (*Bulletins*, *Academics & Courses*, *Admissions*, *Campus Life & Profile*) with filter metadata and sample payloads.
- **Persistence (`themeFilesService.ts`)**: CRUD over `theme_files` (developer master themes) and `custom_theme_files` (creator cloned themes, verified via `custom_themes.creator_id`), plus `getActiveTenantModularFiles(websiteId, activeCustomThemeId, themeId)` cached under `website:${websiteId}:modular-files` (180s TTL). Cloning a developer theme performs a 2-pass `layout_file_id` remap in `src/lib/themes/themeService.ts` (lines 991–1087).

### 2.3 Legacy Puck Theme Builder (`src/component/themes/*`)

- **Component Registry (`puckConfig.tsx`)**: Registers **61 components** in `ALL_COMPONENTS` across:
  - Chrome: `NavbarHeaderBlock`, `NavbarAnnouncementBlock`, `NavbarBrandElement`, `NavbarLinkItemElement`, `NavbarLinksElement`, `NavbarActionsElement`, `NavbarThemeToggleElement`, `NavbarMobileMenuButtonElement`, `FooterLayoutBlock`, `FooterBrandElement`, `FooterLinkColumnElement`, `SidebarDrawerBlock`, `SidebarHeaderElement`, `SidebarLinkGroupElement`, `SidebarPortalFooterElement`, `CardShowcaseBlock`.
  - Layout & Tailwind primitives (`TailwindBlocks.tsx`, 1,487 lines): `TailwindSectionBox`, `TailwindFlexGridBox`, `TailwindHeadingText`, `TailwindTextBlock`, `TailwindBadgePill`, `TailwindButton`, `TailwindActionGroup`, `TailwindDividerLine`, `TailwindChecklistItem`, `TailwindLiveStatCard`, `TailwindContactItem`, `TailwindCardBox`, `TailwindButtonRow`, `TailwindMediaBox`, `TailwindShapeBlock`, `ResponsiveSection`, `ResponsiveGrid`, `SpacerDivider`, `ImageBannerBlock`.
  - Data & Card Blocks (`CardDataBlocks.tsx`, `DynamicApiBlocks.tsx`, `CampusModuleBlock.tsx`): `CardContainerBlock`, `CardDataTextBlock`, `CardDataBadgeBlock`, `CardDataImageBlock`, `CardDataActionLinkBlock`, `DynamicApiCollectionBlock`, `DynamicPageHeaderBlock`, `DynamicDetailRecordBlock`, `CampusModuleBlock`, plus typed feeds (`DynamicNoticesBlock`, `DynamicEventsBlock`, `DynamicNewsBlock`, `DynamicCoursesBlock`, `DynamicTeachersBlock`, `DynamicAwardsBlock`, `DynamicClubsBlock`).
  - Content: `HeroCampusBlock`, `FeatureHighlightsBlock`, `SplitShowcaseBlock`, `AdmissionCtaBlock`, `RichTextSectionBlock`, `FaqItemBlock`, `FaqAccordionBlock`, `ContactStripBlock`, `DesktopAppDownloadBlock`.
- **Legacy Zone Migration (`puckMigrate.ts`)**: Recursively converts old DropZone keys (`id:zoneName`) into Puck 0.24 native Slot props (`item.props[slotName]`) on render/edit for 5 container types (`TailwindSectionBox`, `ResponsiveSection`, `TailwindCardBox`, `TailwindFlexGridBox`, `ResponsiveGrid`).
- **SSR Data Batching (`dataBatchResolver.ts`)**: Walks Puck node trees (max depth 20) to prefetch tenant API feeds into `initialDataMap`, seeding the client cache (`liveApiFetchCache.ts`) to prevent client-side fetch waterfalls.
- **Per-Website Override Tables (`themeService.ts`)**: `getActiveTenantFrontendTheme` fetches `custom_themes` and overlays independent per-website rows from `website_theme_styles`, `website_theme_navbars`, `website_theme_sidebars`, `website_theme_footers`, `website_theme_cards`, and `website_theme_announcement_cards`.
- **Shared Puck Utilities**:
  - `src/lib/puck/tailwindStyleHelpers.ts` (569 lines) — shared Tailwind v4 preset option lists & style field builders used by both Theme and Document Puck configs.
  - `src/component/puck/ShapeBlock.tsx` (249 lines) — parameterized SVG/CSS shape block (`star`, `round`, `square`, `rectangle`, `pill`, `diamond`, `hexagon`) with slot content.

### 2.4 Live Storefront Precedence (`src/app/[domain]/(home)/*`)

1. `src/app/[domain]/(home)/[[...path]]/page.tsx` loads both `activeTheme` (Puck) and `modularFiles` in parallel.
2. If `hasPublishedModularHomepage(modularFiles)` is true **and** `matchThemeRoute(modularFiles, requestPath)` matches → renders **modular HTML/CSS** via `dangerouslySetInnerHTML`.
3. Otherwise falls back to Puck `legacy-home` (`TenantThemedHomePage`) or `legacy-page` (`PuckPageRenderer`).
4. If no legacy page matches, tries `matchThemeRoute(modularFiles, requestPath)` once more as a fallback.
5. `src/app/[domain]/(home)/layout.tsx` checks `hasPublishedModularHomepage(modularFiles)` and **hides `<Navbar />`, `<Sidebar />`, and `<Footer />`** when true.

---

## 3. Deep Dive: Document & ID Card Template Builders

### 3.1 Supported Tasks (`src/lib/templates/templateTables.ts`)

11 template tasks share a unified dispatcher and builder wrapper:
- **ID Cards (double-sided, CR80 default `86 × 54 mm`)**: `student_id`, `teacher_id`, `officer_id`, `developer_id` (no tenant table), `club_member_card`.
- **Documents (single-sided, A4 default `210 × 297 mm` or `297 × 210 mm` for certificates)**: `student_tc`, `student_testimonial`, `student_certificate`, `payment_receipt`, `poster`, `admit_card`.

### 3.2 Routing & RBAC

- **Developers**: `src/app/(developers)/developer/templates/builder/[id]/page.tsx` resolves `?task=` or queries `/api/developer/templates/[id]`, then redirects to the task-specific `/developer/templates/<task>/builder/[id]` route rendering `DeveloperTemplatePuckBuilder`.
- **Tenant Admins**: `src/app/[domain]/(admins)/admin-panel/templates/editor/[category]/[id]/page.tsx` **explicitly blocks editing** (*"Template Design Restricted to Developers"*). Admins can only select/assign templates via `AdminCategoryTemplatePicker.tsx`.

### 3.3 Three-Generation Architecture & Rendering Priority

`DeveloperTemplatePuckBuilder.tsx` selects `studioMode`:
- Defaults to `'layered'` (`LayeredTemplateStudio`) unless saved `puck_data` is *not* layered and already contains a non-empty Puck `content` array (then opens legacy `'puck'`, choosing `IdCardPuckStudio` for ID cards or `PuckDocumentStudio` for documents).

`DocumentTemplateRenderer.tsx` renders in strict fallback order:
1. **Gen 3 — Layered Canvas** (`isLayeredCanvasData(rawPuck)`): `{ mode: 'layered', widthPx, heightPx, background, elements[] }` with absolute x/y/w/h/zIndex/opacity/rotation/lock/visibility. Element types: `text`, `photo`, `logo`, `qr`, `barcode`, `badge`, `shape`, `divider`, `signature`. Rendered by `LayeredCanvasRenderer.tsx` using pure-TS QR matrix generation (`qrGenerator.ts`) and deterministic barcode bar seeding (`buildBarcodeBars`).
2. **Gen 2 — Puck Block Layout** (`parsedPuck.content.length > 0`): Uses `ID_CARD_PUCK_CONFIG` if `isIdCardPuckLayout(parsedPuck)`, otherwise `DOCUMENT_PUCK_CONFIG`. Shared viewport/size/action controls live in `puckCanvasControls.tsx` (335 lines).
3. **Gen 1 — Legacy HTML/CSS** (`html_content` / `custom_html` + `css_content`): Injected via `dangerouslySetInnerHTML`.
*(Also note residual `custom_fabric_data` / `custom_fabric_back_data` columns retained in `documentPuckService.ts` and `admin-panel/templates/route.ts`.)*

---

## 4. Deep Dive: Other Builders & Studios

### 4.1 Admin Page Builder (`admin-panel/page-builder`)
- A **form + raw JSON editor** (not a visual drag-and-drop studio) with tabs: `pages`, `styles`, `navbar`, `sidebar`, `footer`, `cards`, `announcement_card`.
- Backed by `src/app/api/[domain]/admin-panel/page-builder/route.ts`, which dual-writes edits to both `custom_themes` and the normalized `website_theme_*` tables.
- Permissions check: `['page-builder', 'system', 'settings']`.
- **Gap**: Completely unaware of `custom_theme_files` (Modular Theme IDE). If a tenant runs a modular theme, edits here won't update the active modular templates.

### 4.2 Email & SMS Communication Theme Builders
- **Developer routes**: `/developer/email-themes` and `/developer/sms-themes` backed by Zod-validated CRUD APIs (`/api/developer/email-themes`, `/api/developer/sms-themes`). Permissions: `['email-themes', 'themes', 'emails']`.
- **Starter templates**: Auto-seeded via `ensureStarterCommunicationThemes()` in `src/lib/communications/themeRenderer.ts` (`Academic Clean`, `Royal Heritage`, `Compact Alert Slate` for email; `Institution Standard Header`, `Urgent Exam & Notice Format`, etc. for SMS).
- **Admin route**: `admin-panel/communication-themes/page.tsx` (990 lines) lets tenant admins configure mailer/SMS provider accounts, event purpose mappings, and custom header/footer/prefix overrides on top of platform themes.

### 4.3 Marketing Home Visual Editor
- `src/component/marketing/home/pages/VisualEditor.tsx` is a standalone interactive DnD showcase (Row / Columns / Container / Section / Text Block) rendered on the public marketing home page (`src/app/(home)/page.tsx`). It has no backend persistence.

### 4.4 Course Content Studio
- `src/component/website/courses/CourseContentStudio.tsx` (1,564 lines) is a domain-specific curriculum authoring tool (reused by both `teacher/courses` and `admin-panel/courses`) with 6 tabs: `contents`, `topics`, `videos` (URL or upload + playlists), `files`, `syllabus`, and `learners`.

### 4.5 Desktop EXE Builder
- `src/lib/desktop/exeBuilder.ts` appends a length-prefixed JSON config (`url`, `title`, `slug`, `primaryColor`) + magic footer `SIIWEBV1` to a precompiled `campus-webview-base.exe` binary. Validates URLs strictly to `http:` / `https:`.

### 4.6 Orphaned Portfolio Prototype (`src/component/builder/`)
- `Canvas.tsx` and `Navbar.tsx` have **zero imports anywhere in `src/`**. They contain hardcoded portfolio placeholder copy (*"Alex Vance – Portfolio"*, *"CloudScale Technologies"*, *"Marcus Thorne"*, `/sites/${subdomain}`, `/dashboard`, `/admin`). Safe candidates for cleanup.

---

## 5. Key Bugs, Security Gaps & Architectural Findings

### Critical / High

1. **Detail-route slicing bug breaks `home/notices/[slug]`, `home/events/[slug]`, and `home/news/[slug]` in live modular themes**
   - Location: `src/lib/themes/engine/dynamicDataBinder.ts` (lines 198–199, 241–242, 272–273).
   - `clean = resolveCleanResourcePath(pathOnly)` strips `home/` or `public/` prefixes, so `clean.startsWith('notices/')` matches — **but** the slug is sliced from the *unnormalized* `pathOnly`: `pathOnly.slice('notices/'.length)`. Any binding using `/api/home/notices/my-slug` or `/api/public/notices/my-slug` slices the wrong offset (e.g., `'ces/my-slug'` or `'ic/notices/my-slug'`).
   - Fix: Slice from `clean` (preserving original casing via normalized prefix strip rather than `pathOnly`).

2. **Public data exposure inconsistency on single-notice binding**
   - Location: `src/lib/themes/engine/dynamicDataBinder.ts` (lines 198–212).
   - The `notices` list query filters by `(expiry_date IS NULL OR expiry_date >= CURRENT_DATE)` and `target_audience IN ('all', 'public', 'parents', 'students', 'student')`. The `notices/[slug]` detail query omits **both** filters, allowing expired or non-public/staff-only notices to be fetched by slug or numeric ID.

3. **Unsanitized CSS & Puck JSON in Admin Page Builder API**
   - Location: `src/app/api/[domain]/admin-panel/page-builder/route.ts` (lines 80–205).
   - Unlike `themeFilesService.ts` and `themeService.ts`, this route does **not** run Zod validation, `sanitizeCustomCss`, or `sanitizePuckDataUrls` on `custom_css`, `design_tokens`, `puck_data`, or chrome JSON blobs before persisting.

4. **Regex-based HTML sanitization + unscoped CSS on live modular pages**
   - Location: `src/lib/themes/engine/templateEngine.ts` (`sanitizeRenderedTemplateHtml`, lines 482–489) and `src/app/[domain]/(home)/[[...path]]/page.tsx` (lines 234–243).
   - Live modular HTML is injected straight into the main React DOM via `dangerouslySetInnerHTML`, protected only by a 4-line regex stripper (even weaker than the repo's existing `src/lib/security/sanitizeHtml.ts`, which is not reused). Note: `dompurify` is already installed transiently (via `jspdf`), or a strict AST/allowlist HTML sanitizer should be used server-side.
   - Modular `rendered.css` is also injected unscoped into `<style>{rendered.css}</style>`, allowing custom theme CSS to override global app styles/modals.

5. **Layout chrome mismatch on modular-to-Puck fallback routes**
   - Location: `src/app/[domain]/(home)/layout.tsx` (lines 38, 72–82) vs `src/app/[domain]/(home)/[[...path]]/page.tsx` (lines 53–111).
   - `layout.tsx` hides `<Navbar />`, `<Sidebar />`, and `<Footer />` whenever `hasPublishedModularHomepage(modularFiles)` is true — **without** checking whether the current pathname actually matched a modular page. If a tenant has a modular homepage and visits a fallback Puck sub-page, that page renders with **no navigation chrome at all**.

### Medium

6. **Stale Redis cache when developers edit base modular theme files**
   - Location: `src/lib/themes/engine/themeFilesService.ts` (lines 104–105, 162–163, 173–174).
   - `createDeveloperThemeFile`, `updateDeveloperThemeFile`, and `deleteDeveloperThemeFile` call `invalidateWebsiteCache()` and `invalidatePublicThemesShowcaseCache()`, **not** `invalidateWebsiteThemeAndPagesCache()`. Tenants falling back to the default master theme's `theme_files` stay cached under `website:${websiteId}:modular-files` for up to 180 seconds.

7. **API binding selector mismatches in `ModularThemeStudio.tsx`**
   - Line 104 initializes `selectedCatalogApi` to `'notices'`, whereas `MODULAR_API_CATALOG` uses `'home/notices'` (so nothing appears highlighted initially).
   - Line 477 checks `if (spec.api === 'notices/[slug]')`, which never matches `'home/notices/[slug]'`, so the default `slug={{ params.slug }}&limit=1` filter hint is never auto-filled.

8. **Broken abort/race-condition guard in `ModularThemeStudio.tsx` preview**
   - `previewAbortRef` is typed as `AbortController | null`, but line 284 stores `{ seq: reqSeq } as any` using `Date.now()` without ever aborting stale `fetch` calls. Rapid typing can trigger colliding timestamps and wasted server renders.

9. **Preview iframe uses `sandbox="allow-same-origin"`**
   - Location: `src/component/themes/ModularThemeStudio.tsx` (line 1170).
   - While scripts are currently blocked because `allow-scripts` is omitted, combining `srcDoc` with `allow-same-origin` is unnecessary for a static preview and weakens isolation; `sandbox=""` is safer. Also validate `metaPrimaryColor` / `metaSecondaryColor` / `metaAccentColor` before interpolating into `<style>` (line 519).

10. **Admin Page Builder cache & homepage consistency bugs**
    - Location: `src/app/api/[domain]/admin-panel/page-builder/route.ts`.
    - `DELETE` (line 214) deletes from `custom_pages` without calling `invalidateWebsiteThemeAndPagesCache`.
    - `POST` (`save_page`) lets multiple pages set `is_homepage = TRUE` without clearing `is_homepage` on sibling rows.

11. **Prototype chain lookup & loose equality in `templateEngine.ts`**
    - `getPathValue` (line 42) uses `part in cursor` rather than `Object.prototype.hasOwnProperty.call(cursor, part)`.
    - `evaluateCondition` (lines 153–156) uses loose `==` / `!=` instead of strict equality or explicit coercion.

### Low / Maintainability & UX

12. **Styling contrast bug on `AdminTemplateEditorRestrictedPage`**
    - Location: `src/app/[domain]/(admins)/admin-panel/templates/editor/[category]/[id]/page.tsx` (lines 28–42).
    - Page background, card background, and button background all use `bg-primary`, producing low-contrast primary-on-primary styling.

13. **Duplication & dead code across builder generations**
    - Both Themes (`Modular` vs `Puck`) and Templates (`Layered` vs `Puck` vs `HTML/SVG` vs residual `fabric_data` columns) carry heavy legacy code paths: e.g., `PuckThemeStudio` (2,125 lines), `ChromeBlocks` (2,588 lines), `PageBlocks` (2,210 lines), `TailwindBlocks` (1,487 lines), `idCardPuckConfig` (1,237 lines), `documentPuckConfig` (1,150 lines).
    - `src/component/builder/{Canvas,Navbar}.tsx` are completely unreferenced portfolio prototypes.
    - `src/lib/themes/engine/templateEngine.ts` duplicates HTML sanitization instead of centralizing on a hardened `src/lib/security/sanitizeHtml.ts`.

---

## 6. Recommended Next Steps (Prioritized)

1. **Fix `dynamicDataBinder.ts`** immediately: slice detail slugs from the normalized `clean` path and enforce `target_audience` + `expiry_date` filters on `notices/[slug]`.
2. **Harden `admin-panel/page-builder/route.ts`**: add Zod validation, `sanitizeCustomCss`, `sanitizePuckDataUrls`, homepage uniqueness clearing, and cache invalidation on `DELETE`.
3. **Fix cache invalidation** in `themeFilesService.ts`: call `invalidateWebsiteThemeAndPagesCache()` on developer master `theme_files` mutations.
4. **Fix `layout.tsx` modular chrome check**: determine modular vs legacy mode consistently (or render fallback chrome inside the page/route when `modularMatch` is null).
5. **Upgrade HTML/CSS isolation**: replace regex sanitizers in `templateEngine.ts` and `sanitizeHtml.ts` with a real parser/allowlist sanitizer (e.g., direct `dompurify`/server-safe sanitizer) and scope modular CSS under `.cricen-theme-modular-page`.
6. **Clean up `ModularThemeStudio.tsx`**: fix `'home/notices'` catalog defaults, use a real `AbortController` + monotonic counter for preview fetches, change iframe to `sandbox=""`, and validate color tokens before `<style>` injection.
7. **Consolidate / prune dead code**: delete `src/component/builder/{Canvas,Navbar}.tsx`, fix primary-on-primary classes in `AdminTemplateEditorRestrictedPage`, and decide a deprecation timeline for legacy Puck Studios and unused `fabric_data` columns.
