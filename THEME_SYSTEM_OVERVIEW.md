# Cricen Theme System Overview (Building, Copying & Rendering)

This document describes the complete multi-website theme architecture in **Cricen**, covering database storage, the dual theme-building studios (Modular Code IDE and Visual Puck Builder), atomic theme extraction/copying, Redis caching, and live tenant storefront & public preview rendering.

---

## 1. High-Level Architecture

Cricen uses a **hybrid dual-mode theme engine** with strict zero-trust isolation between master developer blueprints and per-website cloned theme instances:

1. **Master Blueprints (Developer-Owned)** — Built in the Developer Portal and stored in `website_themes`, `themes_pages`, `theme_files`, and `website_theme_images`. Editing a master theme never mutates live customer websites directly.
2. **Cloned Website Copies (Creator/Website-Owned)** — When a theme is assigned to a website (during website creation, workspace update, or via Theme Switcher), `themeService.ts` atomically clones the master theme inside a PostgreSQL transaction into `custom_themes`, `custom_pages`, `custom_theme_files`, and six extracted component/style tables scoped strictly to `website_id`.
3. **Storefront Runtime (Server-Side Resolution & SSR)** — Incoming tenant requests under `src/app/[domain]/(home)/` check for published **Modular `.tpl` routes** first, and seamlessly fall back to **Visual Puck (`custom_pages`)** if no modular homepage is published.

```mermaid
flowchart LR
    Dev["Developer Studio<br/>/developer/themes/builder/[id]"] --> Master["Master Tables<br/>website_themes · themes_pages<br/>theme_files · website_theme_images"]
    Master -->|"extractDeveloperThemeForCreator()<br/>cloneThemeForWebsite()"| Cloned["Website Tables<br/>custom_themes · custom_pages · custom_theme_files<br/>website_theme_{styles,navbars,sidebars,footers,cards,announcement_cards}"]
    Creator["Creator Studio / ThemeSwitcher<br/>/creator/[id]/themes/editor/[themeId]"] --> Cloned
    Cloned -->|"modular homepage exists"| Modular["Modular Storefront Renderer<br/>routeMatcher + dynamicDataBinder + templateEngine"]
    Cloned -->|"fallback / legacy pages"| Puck["Visual Puck Storefront Renderer<br/>dataBatchResolver + PuckPageRenderer + ThemeRenderer"]
```

---

## 2. Database Schema (`psql/website_tables.psql`)

| Layer | Table | Purpose | Key Columns & Constraints |
| :--- | :--- | :--- | :--- |
| **Master** | `website_themes` | Base theme catalog & global visual JSONB blueprints | `id`, `slug` (UNIQUE), `status` (`draft`/`published`/`archived`), `is_published`, `is_active`, `is_featured`, `is_default` (single active default partial unique index), `cover_image`, `cover_image_id`, `design_tokens`, `navbar_data`, `sidebar_data`, `footer_data`, `card_styles`, `announcement_card` |
| **Master** | `themes_pages` | Visual Puck page blueprints per base theme | `theme_id` FK, `slug`, `page_type`, `puck_data` JSONB, `meta_title`, `meta_description`, `is_homepage`, `is_published`, `sort_order`, UNIQUE `(theme_id, slug)` |
| **Master** | `theme_files` | Modular virtual filesystem (`layouts/`, `partials/`, `pages/`, `styles/`) | `theme_id` FK, `folder_path`, `file_name`, `file_kind` (`layout`/`partial`/`page`/`style`), `route_path`, `layout_file_id` self-FK, `data_bindings` JSONB, `content`, `is_homepage`, `is_published`, UNIQUE `(theme_id, folder_path, file_name)` & `(theme_id, route_path)` |
| **Master** | `website_theme_images` | Theme asset gallery (Cloudinary) separate from tenant media | `theme_id` FK, `title`, `image`, `image_id`, `created_by_developer_id` |
| **Website** | `custom_themes` | Website's cloned copy of a base theme | `creator_id` FK, `website_id` FK, `theme_id` FK (source), `design_tokens`, `navbar_data`, `sidebar_data`, `footer_data`, `card_styles`, `announcement_card`, `custom_css`, `is_active` |
| **Website** | `custom_pages` | Cloned/custom Puck pages per `custom_themes` row | `website_id` FK, `custom_theme_id` FK, `source_theme_page_id`, `slug`, `puck_data` JSONB, `is_homepage`, `is_published`, UNIQUE `(custom_theme_id, slug)` |
| **Website** | `custom_theme_files` | Cloned/custom modular `.tpl` & `.css` files per website | `website_id` FK, `custom_theme_id` FK, `source_file_id`, `folder_path`, `file_name`, `file_kind`, `route_path`, `layout_file_id`, `data_bindings`, `content`, `is_homepage`, `is_published` |
| **Extracted** | `website_theme_styles` | Per-website extracted design tokens & custom CSS | `website_id` UNIQUE FK, `custom_theme_id`, `source_theme_id`, `design_tokens`, `custom_css` |
| **Extracted** | `website_theme_navbars` | Per-website extracted Puck navbar JSONB | `website_id` UNIQUE FK, `navbar_data` JSONB |
| **Extracted** | `website_theme_sidebars` | Per-website extracted Puck sidebar JSONB | `website_id` UNIQUE FK, `sidebar_data` JSONB |
| **Extracted** | `website_theme_footers` | Per-website extracted Puck footer JSONB | `website_id` UNIQUE FK, `footer_data` JSONB |
| **Extracted** | `website_theme_cards` | Per-website extracted card style presets & templates | `website_id` UNIQUE FK, `card_styles` JSONB |
| **Extracted** | `website_theme_announcement_cards` | Per-website extracted popup announcement card style | `website_id` UNIQUE FK, `announcement_card` JSONB |

Website pointers live on `websites`:
- `websites.theme_id` — Selected master `website_themes.id`
- `websites.active_custom_theme_id` — Currently active `custom_themes.id`

---

## 3. Theme Building System (Two Editors)

Both Developer (`src/app/(developers)/developer/themes/builder/[id]/page.tsx`) and Creator (`src/app/(creator)/creator/[id]/themes/editor/[themeId]/page.tsx`) default to the **Modular Code IDE** and provide a toggle to switch to the **Visual Puck Studio**.

### A. Modular Code IDE (`ModularThemeStudio.tsx`)
- **Location:** `src/component/themes/ModularThemeStudio.tsx`
- **Virtual File Tree:** Organizes files into 4 folder/kind pairs stored in `theme_files` (developer mode) or `custom_theme_files` (creator mode):
  - `layouts/` (`layout`, `.tpl`) — Shell templates containing `{{ content }}`
  - `partials/` (`partial`, `.tpl`) — Reusable headers, footers, cards included via `{% include 'partials/...' %}`
  - `pages/` (`page`, `.tpl`) — Route-bound templates (`route_path`, e.g., `/`, `/notices`, `/notices/[slug]`, `is_homepage`) linked to a `layout_file_id`
  - `styles/` (`style`, `.css`) — Custom stylesheets sanitized with `sanitizeCustomCss()`
- **Template Engine (`src/lib/themes/engine/templateEngine.ts`):**
  - Expressions & filters: `{{ expr | default:'...' | upper | lower | trim | strip_tags | truncate:120 | date:'iso' | safe_url | safe_css | count | json }}`
  - Control flow: `{% if ... %}...{% elsif ... %}...{% else %}...{% endif %}` and `{% for item in data.notices %}...{% else %}...{% endfor %}` (with `forloop.index`, `first`, `last`, `length`)
  - Composition: `{% include 'partials/card.tpl' with item %}` (max recursion depth 6)
  - XSS & HTML sanitization: Outputs HTML-escaped strings by default; `renderModularPage()` strips `<script>`, `<iframe>`, `on*=` attributes, and `javascript:`/`vbscript:`/`data:text/html` URLs via `sanitizeRenderedTemplateHtml()`.
- **API Data Bindings (`src/lib/themes/engine/apiCatalog.ts`):**
  - Each page, layout, or partial can attach `data_bindings` (`[{ as, api, filters, single }]`) picked from `MODULAR_API_CATALOG` (e.g., `home/notices`, `home/notices/[slug]`, `home/events`, `home/courses`, `home/teachers`, `home/institution-head`, `home/institution-board`, `home/academic-config`).
  - Route parameters can be interpolated directly into binding paths/filters via `{{ params.slug }}`.
- **Theme Metadata & Cover Upload:** Supports updating theme title, slug, category, description, status (`draft`/`published`/`archived`), colors (`primaryColor`, `secondaryColor`, `accentColor`), and Cloudinary cover images (`image` + `image_id`).

### B. Visual Block Builder (`PuckThemeStudio.tsx`)
- **Location:** `src/component/themes/PuckThemeStudio.tsx` powered by `@measured/puck` (`@puckeditor/core`).
- **Editing Surfaces:**
  1. `pages` — Multi-page visual canvas using `FULL_THEME_PUCK_CONFIG` (`src/component/themes/puckConfig.tsx`), with block sets from `PageBlocks.tsx`, `DynamicApiBlocks.tsx`, `CardDataBlocks.tsx`, `TailwindBlocks.tsx`, `CampusModuleBlock.tsx`, and `ChromeBlocks.tsx`.
  2. `navbar` — Header navigation surface (`getPuckConfigForSurface('navbar')`).
  3. `footer` — Footer layout surface (`getPuckConfigForSurface('footer')`).
  4. `sidebar` — Slide-out drawer surface (`getPuckConfigForSurface('sidebar')`).
  5. `cards` & Tokens — Global `design_tokens`, `card_styles`, custom card layouts mapped to institution tables (`cardSchemas.ts`), and `announcement_card` style configuration.
- **Starter Presets:** `THEME_STARTER_BLUEPRINTS` (`presets.ts`) and `ALL_HOME_PAGE_BLUEPRINTS` (`homePagesPreset.ts`) seed default pages, navbars, footers, sidebars, and cards when creating or backfilling themes.
- **Media & URL Hygiene:** `validation.ts` (`sanitizePuckDataUrls`, `sanitizeSafeUrl`, `sanitizeCustomCss`) and `puckMigrate.ts` (`migrateLegacyZonesToSlots`) normalize Puck JSONB structures before persistence and rendering.

---

## 4. Theme Copying, Extraction & Switching System

All extraction and theme-switching logic is centralized in `src/lib/themes/themeService.ts`.

### A. Core Functions & Callers
1. `extractDeveloperThemeForCreator({ creatorId, sourceThemeId, websiteId, customName, applyImmediately, preserveContent })`:
   - Validates `website_themes` is active and published (or default).
   - Opens a PostgreSQL transaction (`BEGIN`) and locks the target website row with `SELECT ... FROM websites WHERE id = $1 AND creator_id = $2 FOR UPDATE` to prevent concurrent clone races.
   - Inserts a new website-scoped row into `custom_themes` (with sanitized `design_tokens`, `navbar_data`, `footer_data`, `sidebar_data`, `card_styles`, `announcement_card`, `cover_image`, `cover_image_id`).
   - **Clones Visual Pages (`themes_pages` -> `custom_pages`)**: Copies every blueprint page into `custom_pages` linked to `newId`.
   - **Clones Modular Files (`theme_files` -> `custom_theme_files`)**: Copies every modular file and runs a **2-pass `layout_file_id` remap** so copied pages reference the newly inserted layout IDs in `custom_theme_files` rather than source IDs in `theme_files`.
   - If `applyImmediately` is true:
     - Calls `clearWebsiteExtractedThemeTables()` + `syncWebsiteExtractedThemeTables()` to populate the 6 `website_theme_*` tables.
     - Sets previous `custom_themes.is_active = FALSE`, sets new row `is_active = TRUE`, and updates `websites.theme_id` and `websites.active_custom_theme_id`.
     - Invalidates caches (`invalidateWebsiteCache(websiteId)`).
2. `cloneThemeForWebsite(websiteId, themeId, options)`: Resolves the website owner (`creator_id`) and delegates to `extractDeveloperThemeForCreator()` with `applyImmediately ?? true`.
3. `ensureWebsiteCustomThemeExtracted({ websiteId, creatorId, themeId, syncColors })`:
   - Called during website creation/settings update (`src/app/api/creator/websites/route.ts` and `src/app/api/[domain]/admin-panel/system/route.ts`) and lazily if a website has `theme_id` without an extracted copy.
   - Re-activates an existing `custom_themes` copy for `(website_id, creator_id, theme_id)` if one already exists; otherwise performs a fresh extraction.
4. `applyCreatorThemeToWebsite({ creatorId, creatorThemeId, websiteId, preserveContent })`:
   - Switches an existing `custom_themes` copy onto `website_id` inside a `FOR UPDATE` transaction, optionally copying user-customized page content from the previously active custom theme (`custom_pages` and `custom_theme_files` `page`/`partial` entries) before clearing and re-populating the 6 `website_theme_*` tables.
5. `detachWebsiteTheme(creatorId, websiteId)`: Sets `websites.active_custom_theme_id = NULL` and marks `custom_themes.is_active = FALSE` so the storefront falls back to `getDefaultDeveloperThemeForWebsite()`.

### B. Content Preservation Behavior (`preserveContent`)
When switching themes via **`ThemeSwitcher`** (`src/component/marketing/creator/ThemeSwitcher.tsx`):
- **`preserve_content: true` (Keep Content)**: Retains existing `custom_pages` matched by normalized `slug` (plus extra user-created pages) and existing modular `page`/`partial` files in `custom_theme_files` matched by `folder_path/file_name` or `route_path`, while replacing design tokens, styles CSS, layouts (`layouts/*`), navbar, sidebar, footer, card styles, and announcement styles with the newly selected theme.
- **`preserve_content: false` (Fresh Theme Install)**: Replaces all pages and modular files cleanly with the new theme's blueprints and deletes old inactive `custom_pages` / `custom_theme_files` from the previous active custom theme.

---

## 5. Theme Rendering System

### A. Layout Shell (`src/app/[domain]/(home)/layout.tsx`)
For every request under `[domain]/(home)`:
1. Resolves tenant via `resolveWebsiteFromRequest()`.
2. Loads `activeTheme` via `getActiveTenantFrontendTheme(website.id)` and modular files via `getActiveTenantModularFiles(website.id, active_custom_theme_id, theme_id)` in parallel.
3. Computes brand CSS custom properties from `activeTheme.design_tokens` with website fallbacks (`--brand-primary`, `--brand-secondary`, `--brand-accent`, `--primary`, `--secondary`, `--font-heading`, `--font-body`, plus scoped `customCss` inside `.cricen-theme-root.tenant-home-theme-scope`).
4. **Chrome Decision:**
   - If `hasPublishedModularHomepage(modularFiles)` is **true**, `HomeLayout` renders `{children}` directly so modular `layouts/*.tpl` + `partials/*.tpl` control the full header/footer/shell.
   - Otherwise, it wraps `{children}` with `<Navbar />`, `<Sidebar />`, and `<Footer />` (which delegate to `ThemedNavbarRenderer`, `ThemedSidebarRenderer`, and `ThemedFooterRenderer` when a custom Puck theme is active).
5. Wraps everything in `<CampusHomeWrapper>` and `<TenantThemeProvider>`, and renders `<CampusAnnouncementPopup />`.

### B. Storefront Route Resolution & Rendering (`src/app/[domain]/(home)/[[...path]]/page.tsx`)
`resolveStorefrontContext()` evaluates incoming routes in priority order:
1. **Modular Route Match (`mode: 'modular'`)** — When `hasPublishedModularHomepage(modularFiles)` is true and `matchThemeRoute(modularFiles, requestPath)` matches a published `.tpl` route (supporting static paths like `/about` and dynamic segments like `/notices/[slug]` or `/teachers/[username]`):
   - **`resolveDynamicBindings()`** (`src/lib/themes/engine/dynamicDataBinder.ts`): Collects all `data_bindings` from the matched page, its resolved layout, and any included partials, then executes parameterized SQL queries (`$1, $2` scoped strictly to `website_id`) in parallel via `Promise.all` (Redis-cached).
   - **`renderModularPage()`** (`src/lib/themes/engine/templateEngine.ts`): Renders the page body, bundles sanitized `styles/*.css`, wraps inside the resolved `layout_file_id` (or `layouts/main.tpl`), sanitizes the resulting HTML, and outputs it inside `.cricen-theme-modular-page`.
2. **Visual Puck Homepage / Page (`mode: 'legacy-home'` | `'legacy-page'`)** — If no modular homepage applies (or a legacy path matches `matchThemePageByPath()`):
   - **`resolvePageBatchData()`** (`src/lib/themes/dataBatchResolver.ts`): Walks `puck_data.content` & slots on the server, detects data-bound blocks (`DynamicNoticesBlock`, `DynamicCoursesBlock`, `DynamicEventsBlock`, `DynamicNewsBlock`, `DynamicTeachersBlock`, `DynamicAwardsBlock`, `DynamicClubsBlock`, `AdmissionCTA`, `InstitutionHead`, `InstitutionBoard`, `Officers`, `AcademicConfig`, etc.), and fetches all required feeds in one parallel `Promise.all` batch before SSR.
   - **`<TenantThemedHomePage />` / `<PuckPageRenderer />`** (`src/component/themes/ThemeRenderer.tsx`): Seeds `liveApiFetchCache.ts` with `initialDataMap` (eliminating client-side fetch waterfalls) and renders `<Render config={FULL_THEME_PUCK_CONFIG} />`.
3. **Fallback Theme Resolution (`getActiveTenantFrontendTheme()` in `themeService.ts`)**:
   - Priority: `websites.active_custom_theme_id` -> latest `custom_themes` where `is_active = TRUE` -> lazy extraction of `websites.theme_id` via `ensureWebsiteCustomThemeExtracted()` -> `getDefaultDeveloperThemeForWebsite()`.
   - When reading an active `custom_themes` row, `getActiveTenantFrontendTheme()` merges overrides from the 6 extracted `website_theme_*` tables (`styles`, `navbars`, `sidebars`, `footers`, `cards`, `announcement_cards`) if present.

### C. Public Theme Gallery & Isolated Interactive Preview
- **Gallery (`/themes` -> `src/app/(home)/themes/page.tsx` & `PublicThemesGalleryClient.tsx`)**: Lists `is_active = TRUE` and `is_published = TRUE` themes from `website_themes` via `listPublicShowcaseThemes()` (no customer `custom_themes` / `custom_pages` data is exposed).
- **Showcase Shell (`/themes/[id]` -> `src/app/(home)/themes/[id]/page.tsx` & `PublicThemePreviewClient.tsx`)**: Sticky toolbar with page switcher, viewport width switcher (Desktop/Tablet/Mobile), and CTA to apply `?theme=[slug]`.
- **Isolated Preview Frame (`/themes/[id]/preview` -> `src/app/(theme-preview)/themes/[id]/preview/page.tsx`)**: Fetches `GET /api/home/themes/[id]` and renders pages/chrome using `PuckPageRenderer` hydrated strictly with synthetic EdTech demo fixtures (`src/lib/themes/previewFixtures.ts`, `buildPreviewInitialDataMap`). Modular live preview inside `ModularThemeStudio` similarly binds fixtures via `resolveDynamicBindings(..., { isPreview: true })`.

---

## 6. Redis Caching & Invalidation

Managed across `src/lib/redis/redisClient.ts`, `src/lib/themes/themeService.ts`, and `src/lib/themes/engine/themeFilesService.ts`:

- **Cached Payloads:**
  - Website active theme + Puck pages (`fetchWebsiteThemeCache` / `invalidateWebsiteThemeAndPagesCache(websiteId)`)
  - Website modular `.tpl` & `.css` bundle (`website:${websiteId}:modular-files`)
  - Modular resolved data feeds (`fetchWithCache` per `(websiteId, api, params)`)
  - Public `/themes` showcase (`fetchPublicThemesShowcaseCache` / `invalidatePublicThemesShowcaseCache()`)
- **Automatic Invalidation Triggers:**
  - Updating or deleting master `website_themes`, `themes_pages`, or `theme_files` invalidates website caches (`invalidateWebsiteCache()`) and `invalidatePublicThemesShowcaseCache()`.
  - Extracting, switching, detaching, or editing `custom_themes`, `custom_pages`, or `custom_theme_files` invalidates that specific `websiteId` (`invalidateWebsiteCache(websiteId)` and `invalidateWebsiteThemeAndPagesCache(websiteId)`).

---

## 7. API Endpoints Summary

| Scope | Endpoint | Purpose |
| :--- | :--- | :--- |
| **Developer** | `GET/POST /api/developer/themes` | List master themes; create theme (requires Cloudinary cover image + `image_id`) |
| **Developer** | `GET/PATCH/DELETE /api/developer/themes/[id]` | Inspect, edit tokens/chrome/announcement card/metadata, clone/delete master theme |
| **Developer** | `POST/DELETE /api/developer/themes/[id]/pages` | Upsert/delete `themes_pages`, seed missing starter pages |
| **Developer** | `GET/POST/PUT/DELETE /api/developer/themes/[id]/files` & `[fileId]` | CRUD for modular `theme_files` (`layout`, `partial`, `page`, `style`) + SSR preview |
| **Developer** | `POST/DELETE /api/developer/themes/[id]/cards` | Manage master card templates & styles |
| **Developer** | `GET/POST/DELETE /api/developer/themes/[id]/images` & `/upload` | Upload/manage `website_theme_images` in Cloudinary |
| **Creator** | `GET/POST/PATCH /api/creator/themes` | List published & custom themes; extract (`POST`) or apply/detach (`PATCH`) theme on a website |
| **Creator** | `GET/PATCH/DELETE /api/creator/themes/[themeId]` | Read, update tokens/chrome/metadata, or delete a `custom_themes` instance |
| **Creator** | `POST/DELETE /api/creator/themes/[themeId]/pages` | Upsert/delete `custom_pages` in creator's cloned theme |
| **Creator** | `GET/POST/PUT/DELETE /api/creator/themes/[themeId]/files` & `[fileId]` | CRUD + preview for website's cloned `custom_theme_files` |
| **Creator** | `POST/DELETE /api/creator/themes/[themeId]/cards` & `/upload` | Customize card layouts & upload theme images for `custom_themes` |
| **Tenant Admin** | `GET /api/[domain]/admin-panel/themes` | List available showcase themes inside Admin Panel |
| **Tenant Public** | `GET /api/[domain]/home/theme` | Resolve the website's active frontend theme (`getActiveTenantFrontendTheme`) |
| **Main Public** | `GET /api/home/themes` & `GET /api/home/themes/[id]` | Public showcase gallery & theme preview metadata (`website_themes` + `themes_pages`) |
