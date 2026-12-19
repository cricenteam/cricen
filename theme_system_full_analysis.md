# Website Theme System: Full Creation, Visual Editor, API & Rendering Analysis

> [!NOTE]
> This analysis documents the end-to-end architecture of Cricen Ltd's multi-tenant website theme engine across PostgreSQL tables, server libraries, developer/creator/public API routes, `@puckeditor/core` studio components, SSR batch hydration, Redis/Next.js invalidation, and public showcase previews—together with verified security/consistency findings observed directly in the current codebase.

---

## 1. High-Level Architecture & Data Flow

The platform uses a **hybrid template-first multi-site architecture** built on **Next.js App Router**, **React / TypeScript (strict)**, **Tailwind CSS**, **raw PostgreSQL (`pg` Pool)**, **Redis**, **Cloudinary**, and **`@puckeditor/core` (`^0.24.2`)**.

```mermaid
flowchart TD
    Dev["Developer (/developer/themes)"] -->|"POST /api/marketing/developer/themes"| DBMaster["website_themes & themes_pages & website_theme_images"]
    DevBuilder["PuckThemeStudio (mode='developer')"] -->|"PATCH Theme / POST Pages & Cards & Images"| DBMaster
    DBMaster -->|"Public Cached Showcase (listPublicShowcaseThemes)"| Marketing["/themes & /themes/[slug] (Demo Fixtures)"]
    Creator["Creator Workspace / ThemeSwitcher"] -->|"POST/PATCH /api/marketing/creator/themes"| CloneTx["cloneThemeForWebsite / extractDeveloperThemeForCreator (FOR UPDATE Tx)"]
    DBMaster -->|"Clones Design Tokens, Chrome & Blueprints"| CloneTx
    CloneTx --> DBCustom["custom_themes & custom_pages (website_id scoped)"]
    CreatorEditor["PuckThemeStudio (mode='creator')"] -->|"PATCH Theme / POST Pages & Cards"| DBCustom
    Req["Incoming Visitor (Subdomain / Verified Custom Domain)"] --> Proxy["src/proxy.ts (Host check + Strip x-website-id)"]
    Proxy --> Resolver["websiteResolver.ts (Redis + Verified Domain SQL)"]
    Resolver --> Layout["[domain]/(home)/layout.tsx (SSR Brand CSS Tokens + Chrome Provider)"]
    Layout --> PageSSR["[domain]/(home)/page.tsx & [...customSlug]/page.tsx"]
    PageSSR --> Batch["dataBatchResolver.ts (Promise.all Parameterized SQL)"]
    Batch --> Hydration["PuckPageRenderer -> seedTenantPublicApiCache -> Puck Render"]
    DBCustom --> Layout
```

### Design Pillars
1. **Two-Tier Isolation (`website_themes` vs `custom_themes`)**: Base themes created by developers or seeded via CLI live in `website_themes`, `themes_pages`, and `website_theme_images`. When a creator assigns or extracts a theme for an institution's site, records are cloned into `custom_themes` and `custom_pages` scoped by `website_id` and linked via `websites.theme_id` and `websites.active_custom_theme_id`, ensuring upstream base edits never corrupt live institution websites.
2. **Legacy Zone Migration (`@puckeditor/core`)**: Stored layouts from older schemas using `data.zones["id:zoneName"]` are normalized automatically at read/render/edit time into Puck `0.24` native slot props via [puckMigrate.ts](file:///d:/code/sii/src/lib/themes/puckMigrate.ts).
3. **Home-Module Gating Removed**: Public storefront pages and routes operate without `website_home_modules` / `package_home_modules` gates; portal auth links in Chrome only check `websites.is_available_*_panel` flags.

---

## 2. Database Schema & Constraints

Defined in [website_tables.psql](file:///d:/code/sii/psql/website_tables.psql) and starter-populated via [seed/themes.ts](file:///d:/code/sii/seed/themes.ts):

| Table | Purpose & Scope | Key Columns & Constraints |
| :--- | :--- | :--- |
| `website_themes` | Developer-built master base themes | `id`, `name`, `slug` (UNIQUE), `category`, `description`, `cover_image`, `cover_image_id`, `preview_image`, `status` (`draft`/`published`/`archived`), `is_published`, `is_active`, `is_featured`, `is_default`, `design_tokens` (`JSONB`), `navbar_data` (`JSONB`), `sidebar_data` (`JSONB`), `footer_data` (`JSONB`), `card_styles` (`JSONB`). Enforces single default via partial unique index `uq_website_themes_single_default ON website_themes ((is_default)) WHERE is_default = TRUE`. |
| `themes_pages` | Blueprint pages belonging to a master theme | `id`, `theme_id` (FK -> `website_themes.id` CASCADE), `title`, `slug`, `page_type`, `puck_data` (`JSONB`), `meta_title`, `meta_description`, `is_homepage`, `is_published`, `sort_order`. Unique `(theme_id, slug)`. |
| `website_theme_images` | Cloudinary images owned by a base theme (separate from tenant tables) | `id`, `theme_id` (FK CASCADE), `title`, `image`, `image_id` (Cloudinary public ID), `created_by_developer_id`. |
| `custom_themes` | Creator-extracted / website-owned customizable copies | Cloned `name`, `slug`, `website_id`, `creator_id`, `theme_id` (source FK), `design_tokens`, `navbar_data`, `footer_data`, `sidebar_data`, `card_styles` (including cloned `cards` array in `card_styles.cards`), `is_active`. |
| `custom_pages` | Website-owned pages belonging to a `custom_themes` instance | `website_id`, `custom_theme_id`, `source_theme_page_id`, `title`, `slug`, `page_type`, `puck_data` (`JSONB`), `meta_title`, `meta_description`, `is_homepage`, `is_published`, `sort_order`. Unique `(custom_theme_id, slug)`. |
| `websites` | Active theme assignment pointers | `theme_id`, `active_custom_theme_id`, `primary_color`, `secondary_color`, `font_family`, `heading_font`, `default_language`. |

> [!TIP]
> Card templates (`notice`, `news`, `event`, `teacher`, `award`, `club`, `course`, etc.) are stored inside `card_styles.cards` (`JSONB` array) on both `website_themes` and `custom_themes` rather than a separate SQL table, hydrated and sorted by [themeService.ts](file:///d:/code/sii/src/lib/themes/themeService.ts#L69-L90).

---

## 3. Core Service, Validation & Utility Modules (`src/lib/themes/`)

| File | Responsibility |
| :--- | :--- |
| [types.ts](file:///d:/code/sii/src/lib/themes/types.ts) | Interfaces (`ThemeSurface`, `ThemeDesignTokens`, `ThemeCardStyles`, `PuckDataShape`, `ThemePageRecord`, `ThemeCardRecord`, `ThemeImageRecord`, `ThemeRecord`, `CreatorThemeRecord`), `DEFAULT_DESIGN_TOKENS`, `DEFAULT_CARD_STYLES`, and `normalizePuckData()`. |
| [validation.ts](file:///d:/code/sii/src/lib/themes/validation.ts) | Zod schemas (`PuckDataSchema`, `ThemePageSaveSchema`, `ThemeUpdateSchema`, `CreatorThemeExtractSchema`, `CreatorThemePatchSchema`, `PaginatedQuerySchema`), protocol check (`isSafeUrl`, `sanitizeSafeUrl` blocking `javascript:`, `vbscript:`, `file:`, `data:text/html`, `data:image/svg+xml`), `sanitizeCustomCss()` (blocking `</style`, `<script`, `expression(`, `@import`), and recursive `sanitizePuckDataUrls()`. |
| [themeService.ts](file:///d:/code/sii/src/lib/themes/themeService.ts) | Full CRUD for developer themes/pages/cards, creator theme extraction/application (`extractDeveloperThemeForCreator`, `cloneThemeForWebsite`, `applyCreatorThemeToWebsite`, `detachWebsiteTheme`, `ensureWebsiteCustomThemeExtracted`), tenant storefront resolution (`getActiveTenantFrontendTheme`, `getDefaultDeveloperThemeForWebsite`), and cached public showcase queries (`listPublicShowcaseThemes`, `getPublicShowcaseThemeBySlugOrId`). |
| [dataBatchResolver.ts](file:///d:/code/sii/src/lib/themes/dataBatchResolver.ts) | Recursive Puck AST inspector (`collectBatchSpecs`) + single parallel `Promise.all` PostgreSQL fetcher (`resolvePageBatchData`) scoped by `website_id` for `notices`, `events`, `news`, `courses` (supports `categoryId` & limit cap 50), `teachers`, `awards`, `clubs`, and `public/admission-status`. |
| [liveApiFetchCache.ts](file:///d:/code/sii/src/lib/themes/liveApiFetchCache.ts) | Client/SSR cache bridge (`seedTenantPublicApiCache`, `getSyncedTenantPublicApiCache`, deduplicated `fetchTenantPublicApiCached`, canonical URL builder `buildCanonicalFeedEndpoint`, `resolveJsonPath`, `formatBoundValue`). |
| [previewFixtures.ts](file:///d:/code/sii/src/lib/themes/previewFixtures.ts) | Demo EdTech datasets (`DEMO_NOTICES`, `DEMO_COURSES`, `DEMO_EVENTS`, `DEMO_NEWS`, `DEMO_TEACHERS`, `DEMO_AWARDS`, `DEMO_CLUBS`, `DEMO_ADMISSION_STATUS`) and `buildPreviewInitialDataMap(puckData)` for `/themes/[id]/preview`. |
| [puckMigrate.ts](file:///d:/code/sii/src/lib/themes/puckMigrate.ts) | `migrateLegacyZonesToSlots()` mapping legacy DropZones (`section-content`, `col-0`..`col-3`, `card-extra`) into Puck `0.24` Slot props. |
| [cardSchemas.ts](file:///d:/code/sii/src/lib/themes/cardSchemas.ts) | Schema metadata & sample records mapped to database tables (`WEBSITE_CARD_SCHEMAS`, `getCardSchemaSpec`, `buildDefaultCardPuckData`). |
| [apiDataSources.ts](file:///d:/code/sii/src/lib/themes/apiDataSources.ts) | Catalog (`TENANT_API_DATA_SOURCES`) mapping tenant REST endpoints, field tokens, and sample items for `DynamicApiCollectionBlock` and `DB API Data Explorer`. |
| [presets.ts](file:///d:/code/sii/src/lib/themes/presets.ts) | Starter navbar, footer, sidebar, and page blueprints (`DEFAULT_STARTER_NAVBAR_DATA`, `DEFAULT_STARTER_FOOTER_DATA`, `DEFAULT_STARTER_SIDEBAR_DATA`, `THEME_STARTER_BLUEPRINTS`). |
| [homePagesPreset.ts](file:///d:/code/sii/src/lib/themes/homePagesPreset.ts) | Complete set of 58 default storefront page blueprints (`ALL_HOME_PAGE_BLUEPRINTS`) and dynamic segment route matcher `matchThemePageByPath()`. |
| [fonts.ts](file:///d:/code/sii/src/lib/themes/fonts.ts) | Allowed website font stacks (`WEBSITE_FONT_OPTIONS`, `getWebsiteFontStack`, `buildGoogleFontsStylesheetUrl`, `NORMAL_SYSTEM_SANS_STACK`). |

---

## 4. Theme Creation, Extraction & Switching Lifecycle

### A. Developer Theme Creation (`/developer/themes` -> `POST /api/marketing/developer/themes`)
1. UI in [developer/themes/page.tsx](file:///d:/code/sii/src/app/(developers)/developer/themes/page.tsx) uses an inline creation form (no modal) requiring a Cloudinary cover upload (`POST /api/marketing/developer/themes/upload`, max 5 MB, MIME allowlist PNG/JPEG/WEBP/GIF/AVIF -> stores under `saas/themes` returning `image` + `image_id`).
2. `POST /api/marketing/developer/themes` ([route.ts](file:///d:/code/sii/src/app/api/marketing/developer/themes/route.ts#L30-L100)) verifies developer `'themes'/'create'` permission, ensures `image` + `image_id` exist, and invokes `createDeveloperTheme()` ([themeService.ts](file:///d:/code/sii/src/lib/themes/themeService.ts#L228-L355)).
3. `createDeveloperTheme()` selects either `'blank'` empty structures, an explicit blueprint from `THEME_STARTER_BLUEPRINTS`, or copies the active DB default theme (`is_default = TRUE`), generates a unique slug, and inserts the `draft` theme plus starter `themes_pages` inside a PostgreSQL transaction (`BEGIN` ... `COMMIT`).

### B. Atomic Theme Cloning & Switching (`/creator/...` -> `themeService.ts` + `ThemeSwitcher.tsx`)
1. **Extraction (`POST /api/marketing/creator/themes`)**: Verified Creator session calls `extractDeveloperThemeForCreator()` (or `cloneThemeForWebsite()`), which:
   - Acquires a PostgreSQL client, starts `BEGIN`, and issues **`SELECT id, creator_id, active_custom_theme_id, theme_id FROM websites WHERE id = $1 AND creator_id = $2 FOR UPDATE`** ([themeService.ts#L685-L695](file:///d:/code/sii/src/lib/themes/themeService.ts#L685-L695)) to eliminate concurrent double-click race conditions.
   - If `preserveContent: true` and `previousActiveCustomThemeId` exists, reads existing `custom_pages` by normalized slug, preserves matching `puck_data`, `title`, `meta_title`, `meta_description`, and copies over extra custom pages created by the institution owner while installing the new theme's `design_tokens`, `navbar_data`, `footer_data`, `sidebar_data`, and `card_styles.cards`.
   - Sanitizes all saved structures with `sanitizePuckDataUrls()`, updates `websites.theme_id` and `websites.active_custom_theme_id`, commits, and clears website + page caches.
2. **Switching / Reverting (`PATCH /api/marketing/creator/themes`)**:
   - `apply_to_website`: Locks `websites` (`FOR UPDATE`), optionally merges `custom_pages` content when switching between saved custom themes with `preserve_content: true`, updates `is_active` flags, and invalidates Redis & Next.js cache tags.
   - `detach_from_website`: Sets `websites.active_custom_theme_id = NULL` via `detachWebsiteTheme()`, falling back to `getDefaultDeveloperThemeForWebsite()`.
3. **Creator Workspace UI ([ThemeSwitcher.tsx](file:///d:/code/sii/src/component/marketing/creator/ThemeSwitcher.tsx))**: Integrated in [workspace/[domain]/page.tsx](file:///d:/code/sii/src/app/(creator)/creator/[id]/workspace/[domain]/page.tsx#L4385-L4405), provides live preview links, saved/master theme cards with thumbnails & color swatches, and an explicit confirmation dialog contrasting **`preserve_content: true`** *(Recommended)* vs clean blueprint replacement.

---

## 5. Full Visual Editor Architecture (`PuckThemeStudio` & APIs)

Both Developer ([developer/themes/builder/[id]/page.tsx](file:///d:/code/sii/src/app/(developers)/developer/themes/builder/[id]/page.tsx)) and Creator ([creator/[id]/themes/editor/[themeId]/page.tsx](file:///d:/code/sii/src/app/(creator)/creator/[id]/themes/editor/[themeId]/page.tsx)) render the same core studio component: [PuckThemeStudio.tsx](file:///d:/code/sii/src/component/themes/PuckThemeStudio.tsx) (`2,049` lines).

### Editor Capabilities
1. **Multi-Surface Architecture (`SURFACE_TABS`)**:
   - `pages`: Multi-page selector (`activePage`), create/delete/set-homepage controls, and `"Sync All 58 Pages"` (`action: 'seed_home_pages'`) populating missing storefront blueprints.
   - `navbar`, `footer`, `sidebar`: Edits global chrome layouts stored directly in JSONB columns on `website_themes` / `custom_themes`, filtered via `getPuckConfigForSurface(surface, { editorPreview: true })` ([puckConfig.tsx](file:///d:/code/sii/src/component/themes/puckConfig.tsx#L294-L532)).
   - `cards`: Edits schema-mapped card templates (`card_styles.cards` JSONB), plus one-click schema column insertion (`handleInsertCardField`) backed by `WEBSITE_CARD_SCHEMAS` and `"Sync Schema Cards"`.
2. **State Isolation & Viewport Switching**:
   - Renders `<Puck key={`${activeSurface}-${...}-${canvasRevision}`} />` ([PuckThemeStudio.tsx#L2002-L2004](file:///d:/code/sii/src/component/themes/PuckThemeStudio.tsx#L2002-L2004)) with `PUCK_RESPONSIVE_VIEWPORTS` and iframe mode enabled so switching pages, cards, or surfaces never leaks stale block trees.
3. **Custom Editing Ergonomics**:
   - `StudioActionBar` ([PuckThemeStudio.tsx#L116-L185](file:///d:/code/sii/src/component/themes/PuckThemeStudio.tsx#L116-L185)): Adds Up/Down zone reordering (`dispatch({ type: 'reorder' })`) and quick Left/Center/Right alignment (`textAlignClass`, `selfAlignClass`, `justifyContent`, `alignment`).
   - `InlinePuckText` ([InlinePuckText.tsx](file:///d:/code/sii/src/component/themes/blocks/InlinePuckText.tsx)): Enables double-click inline editing on headings, text blocks, navbar brands, and cards, locating nested slot blocks recursively via `findNodeLocationById()` and dispatching Puck `replace`.
4. **Custom Puck Inspector Fields ([puckFields.tsx](file:///d:/code/sii/src/component/themes/puckFields.tsx))**:
   - `createColorPickerField`: Theme token swatch buttons (`var(--primary)`, `var(--secondary)`, tints, light/dark shades) + hex color input.
   - `createThemeImagePickerField`: Cloudinary theme asset grid selector + inline developer image upload (`POST .../images` dispatching `theme-images-updated`).
   - `createApiFieldPickerField`: Inspects currently selected block's `sourceKey` via `useGetPuck()` and offers one-click `field` or `{{field}}` token chips.
   - `createHomeModulePathField` & `createHomeModuleMultiLinksField`: Grouped dropdown catalog of institution portal and public paths.
5. **DB API Data Explorer & Theme Images Drawer**:
   - Inline `"DB API Data"` panel fetches live rows from any selected tenant domain (`/api/[domain]/[endpoint]`) or shows schema samples, and inserts pre-configured `DynamicApiCollectionBlock` grids or modular repeatable slot templates directly onto the active page.
   - Inline `"Theme Images"` drawer manages Cloudinary uploads in `website_theme_images` (developer mode) and inserts `TailwindMediaBox` blocks or copies URLs.

### API Endpoint Inventory

| Area | Route | Auth & Security Enforcement |
| :--- | :--- | :--- |
| Dev List/Create | [developer/themes/route.ts](file:///d:/code/sii/src/app/api/marketing/developer/themes/route.ts) | `hasModulePermission(request, 'themes', 'view'/'create'/'edit'/'delete')`; cover upload via Cloudinary. *(See Findings §7 for `PATCH` validation gap).* |
| Dev Single Theme | [developer/themes/[id]/route.ts](file:///d:/code/sii/src/app/api/marketing/developer/themes/[id]/route.ts) | Zod `ThemeUpdateSchema` + `sanitizePuckDataUrls()` on tokens, chrome, and cards; triggers cache invalidation. |
| Dev Pages | [developer/themes/[id]/pages/route.ts](file:///d:/code/sii/src/app/api/marketing/developer/themes/[id]/pages/route.ts) | Zod `ThemePageSaveSchema` + `sanitizePuckDataUrls()` on `puck_data`; invalidates website & public-themes caches. |
| Dev Cards | [developer/themes/[id]/cards/route.ts](file:///d:/code/sii/src/app/api/marketing/developer/themes/[id]/cards/route.ts) | Permission checked via `hasModulePermission('themes', ...)`. *(See Findings §7)*. |
| Dev Images & Upload | [developer/themes/[id]/images/route.ts](file:///d:/code/sii/src/app/api/marketing/developer/themes/[id]/images/route.ts), [developer/themes/upload/route.ts](file:///d:/code/sii/src/app/api/marketing/developer/themes/upload/route.ts) | MIME allowlist + 5 MB cap + Cloudinary upload/cleanup. |
| Creator Themes & Clone | [creator/themes/route.ts](file:///d:/code/sii/src/app/api/marketing/creator/themes/route.ts) | `getCreatorSession`, `CreatorThemeExtractSchema`, `CreatorThemePatchSchema`, website ownership verified against `creator.id`. |
| Creator Copy / Pages / Cards | [creator/themes/[themeId]/route.ts](file:///d:/code/sii/src/app/api/marketing/creator/themes/[themeId]/route.ts), [pages/route.ts](file:///d:/code/sii/src/app/api/marketing/creator/themes/[themeId]/pages/route.ts), [cards/route.ts](file:///d:/code/sii/src/app/api/marketing/creator/themes/[themeId]/cards/route.ts) | `getCreatorSession` owner scoping; theme & page mutations Zod-validated + `sanitizePuckDataUrls()`. |
| Public Showcase & Tenant APIs | [marketing/themes/route.ts](file:///d:/code/sii/src/app/api/marketing/themes/route.ts), [marketing/themes/[id]/route.ts](file:///d:/code/sii/src/app/api/marketing/themes/[id]/route.ts), [[domain]/theme/route.ts](file:///d:/code/sii/src/app/api/[domain]/theme/route.ts) | Zod param validation; returns active/published sanitized developer themes for showcase; `[domain]/theme` uses `resolveWebsiteFromRequest()`. |

---

## 6. Rendering, Batch Data Hydration & Caching Pipeline

### A. Edge Routing & Tenant Isolation
1. **[proxy.ts](file:///d:/code/sii/src/proxy.ts)**: Validates raw `Host`/`x-forwarded-host` via `isValidHostname()` (`400` on malformed hosts), strips untrusted incoming `x-website-id` headers, rewrites subdomain/custom-domain traffic (including `/sitemap.xml` and `/robots.txt` for tenant hosts) cleanly onto `/${tenantDomain}/...` with verified `x-website-domain`.
2. **[websiteResolver.ts](file:///d:/code/sii/src/lib/middleware/websiteResolver.ts)**: Strips untrusted `websiteId` query override in `extractWebsiteIdentifier()`, enforces `(wd.domain_type != 'custom_domain' OR COALESCE(wd.is_verified, FALSE) = TRUE)` in SQL, caches resolution in memory + Redis, and invalidates website + theme caches cleanly.
3. **[src/app/[domain]/layout.tsx](file:///d:/code/sii/src/app/[domain]/layout.tsx)**: Calls `notFound()` when a resolved website is missing or `is_active === false`.

### B. SSR Layout, Batch Data Hydration & Block Rendering
1. **[src/app/[domain]/(home)/layout.tsx](file:///d:/code/sii/src/app/[domain]/(home)/layout.tsx)**: Fetches `activeTheme` via `getActiveTenantFrontendTheme(website.id)` (Redis cached under `website:${websiteId}`), injects `--brand-primary`, `--brand-secondary`, `--brand-accent`, `--font-heading`, and `sanitizeCustomCss(...)` at the SSR root before wrapping with `<TenantThemeProvider>`, `<Navbar />`, `<Sidebar />`, `<main>`, and `<Footer />`.
2. **Homepage & Catch-All SSR Pages**: Both [src/app/[domain]/(home)/page.tsx](file:///d:/code/sii/src/app/[domain]/(home)/page.tsx) and [src/app/[domain]/(home)/[...customSlug]/page.tsx](file:///d:/code/sii/src/app/[domain]/(home)/[...customSlug]/page.tsx) execute:
   - `generateMetadata()` producing canonical URLs and sanitized OpenGraph/Twitter tags.
   - `resolvePageBatchData()` (`Promise.all` PostgreSQL batch scoped by `website.id`) inspecting every block and slot in `puck_data`.
   - Passes `initialDataMap` into `<TenantThemedHomePage />` -> `<PuckPageRenderer />` ([ThemeRenderer.tsx](file:///d:/code/sii/src/component/themes/ThemeRenderer.tsx)), which synchronously seeds `liveApiFetchCache` before Puck `<Render />` runs so dynamic blocks (`AdmissionCtaBlock`, `DynamicNoticesBlock`, `DynamicCoursesBlock`, `DynamicEventsBlock`, `DynamicNewsBlock`, `DynamicTeachersBlock`, `DynamicApiCollectionBlock`, etc.) render populated markup on SSR with zero fetch waterfalls.
3. **Cache Invalidation**: [redisClient.ts](file:///d:/code/sii/src/lib/redis/redisClient.ts) ties `invalidateWebsiteThemeAndPagesCache(websiteId, slug)` plus `safeRevalidateWebsiteTags(websiteId, slug)` (`next/cache` `revalidateTag`) into theme mutations, page saves/deletes, and all content invalidators (`invalidateNoticesCache`, `invalidateEventsCache`, `invalidateNewsCache`, `invalidateCoursesCache`, `invalidateAdmissionsCache`, `invalidateTeachersCache`).
4. **SEO Sitemap & Robots**: [sitemap.ts](file:///d:/code/sii/src/app/[domain]/sitemap.ts) and [robots.ts](file:///d:/code/sii/src/app/[domain]/robots.ts) dynamically emit website-scoped public URLs (home, published `custom_pages`, published notices, public courses) while disallowing panel and API routes.

### C. Public Theme Gallery & Interactive Preview (`/themes` & `/themes/[id]`)
- **[src/app/(home)/themes/page.tsx](file:///d:/code/sii/src/app/(home)/themes/page.tsx)** + **[PublicThemesGalleryClient.tsx](file:///d:/code/sii/src/component/marketing/themes/PublicThemesGalleryClient.tsx)**: Server-rendered gallery cached via `public:themes:list` / `revalidateTag('public-themes')`, offering niche filters, `Featured`/`Newest`/`Name` sort toggle, palette swatches, and `?theme=[slug]` onboarding links.
- **[src/app/(home)/themes/[id]/page.tsx](file:///d:/code/sii/src/app/(home)/themes/[id]/page.tsx)** + **[PublicThemePreviewClient.tsx](file:///d:/code/sii/src/component/marketing/themes/PublicThemePreviewClient.tsx)** + **[src/app/(theme-preview)/themes/[id]/preview/page.tsx](file:///d:/code/sii/src/app/(theme-preview)/themes/[id]/preview/page.tsx)**: Zod-validated preview shell supporting `100%` Desktop / `768px` Tablet / `390px` Mobile viewports, Light/Dark & Sidebar toggles, collapsible top bar, `postMessage` page switching without iframe reloads, and realistic fixture data via `buildPreviewInitialDataMap()`.

---

## 7. Audit Findings & Recommended Fixes

The following concrete inconsistencies and edge cases were directly observed during code reading:

| Severity | Area | Finding & Exact Location | Recommended Remediation |
| :--- | :--- | :--- | :--- |
| **High (XSS Risk)** | Legacy Fallback Footer | [Footer.tsx#L47-L53](file:///d:/code/sii/src/component/website/bars/Footer.tsx#L47-L53) still renders raw `<iframe...>` HTML from `websiteSettings.map_url` via `dangerouslySetInnerHTML={{ __html: mapUrl }}` when a website does not use a custom theme footer. While `TenantThemeContext` / `puckConfig` `<style>` blocks use `sanitizeCustomCss`, this legacy fallback path lacks sanitization. | Parse only an `https://` embed `src` URL from `map_url` and render `<iframe src={safeSrc} ... />` without `dangerouslySetInnerHTML`. |
| **Medium (Validation)** | Unvalidated Top-Level Theme Collection PATCH | [developer/themes/route.ts#L105-L128](file:///d:/code/sii/src/app/api/marketing/developer/themes/route.ts#L105-L128) forwards `...body` directly into `updateDeveloperTheme()` without running `ThemeUpdateSchema.safeParse()`, unlike `[id]/route.ts` which enforces Zod validation. Top-level fields like `image`/`preview_image` or `status` are not Zod-validated on that endpoint. | Validate `PATCH` payloads in `developer/themes/route.ts` with `ThemeUpdateSchema` + `sanitizePuckDataUrls()` cleanly. |
| **Medium (Validation & Cache)** | Card Endpoints Lack Zod/Sanitization & Showcase Invalidation | [developer/themes/[id]/cards/route.ts](file:///d:/code/sii/src/app/api/marketing/developer/themes/[id]/cards/route.ts) and [creator/themes/[themeId]/cards/route.ts](file:///d:/code/sii/src/app/api/marketing/creator/themes/[themeId]/cards/route.ts) accept `request.json()` without Zod validation, `upsertCardInList` ([themeService.ts#L1200-L1220](file:///d:/code/sii/src/lib/themes/themeService.ts)) does not call `sanitizePuckDataUrls()` on `card.puck_data`, and `upsertDeveloperThemeCard`/`deleteDeveloperThemeCard` as well as [developer/themes/[id]/images/route.ts](file:///d:/code/sii/src/app/api/marketing/developer/themes/[id]/images/route.ts) do not call `invalidatePublicThemesShowcaseCache()`. | Add a Zod schema for card payloads, pass `card.puck_data` through `sanitizePuckDataUrls()`, and call `invalidatePublicThemesShowcaseCache()` after card/image mutations. |
| **Low (Consistency)** | Developer Theme Delete Missing Showcase Cache Clear | `deleteDeveloperTheme()` in [themeService.ts#L475-L505](file:///d:/code/sii/src/lib/themes/themeService.ts#L475-L505) cleans up Cloudinary images but does not call `invalidatePublicThemesShowcaseCache()`, leaving deleted themes cached for up to 300s in `public:themes:list`. | Call `await invalidatePublicThemesShowcaseCache().catch(() => {});` upon successful deletion. |
| **Low (Studio UX)** | Surface-Only Save & Restricted Font Select in Tokens Drawer | In [PuckThemeStudio.tsx#L1260-L1273](file:///d:/code/sii/src/component/themes/PuckThemeStudio.tsx#L1260-L1273), clicking **Save** on the `pages` or `cards` surface only saves the active page or active card (`savePagePuckData`/`saveCardPuckData`), leaving unsaved `navbarData`/`footerData`/`sidebarData`/`designTokens` edits in React state until explicitly saved on those tabs. Also the Tokens Drawer font picker ([PuckThemeStudio.tsx#L1622-L1636](file:///d:/code/sii/src/component/themes/PuckThemeStudio.tsx#L1622-L1636)) only offers `sans` and `mono`, whereas `seed/themes.ts` and `fonts.ts` support Google Fonts (`Inter`, `Playfair Display`, etc.). | Track dirty flags across surfaces or save theme chrome/tokens alongside page saves, and expose `WEBSITE_FONT_OPTIONS` in the Tokens Drawer font selector. |
| **Low (Legacy Naming)** | Legacy Identifier Naming in Field Catalog | [homeModuleLinks.ts](file:///d:/code/sii/src/lib/modules/homeModuleLinks.ts) and helpers in [puckFields.tsx](file:///d:/code/sii/src/component/themes/puckFields.tsx#L415-L535) (`createHomeModulePathField`, `HOME_MODULE_LINK_CATALOG`) retain legacy `"HomeModule"` symbol names despite home-module gating having been completely removed. | Purely cosmetic naming; rename to `websitePathCatalog` / `createWebsitePathField` during future cleanup. |
