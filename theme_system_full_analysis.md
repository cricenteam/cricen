# Website Theme System: Full Creation, Visual/Modular Editor, API & Rendering Analysis

> [!NOTE]
> This analysis documents the end-to-end architecture of Cricen Ltd's multi-tenant website theme system across PostgreSQL tables, server libraries, the Modular Code Theme Engine (`src/lib/themes/engine/`), developer/creator/public API routes, `ModularThemeStudio` + `PuckThemeStudio` editors, strict `.cricen-theme-root` storefront isolation, SSR batch hydration, Redis/Next.js invalidation, public showcase previews, and verified security/audit resolutions.

---

## 1. High-Level Architecture & Data Flow

The platform runs a **dual-mode template-first multi-site architecture** built on **Next.js App Router**, **React / TypeScript (strict)**, **Tailwind CSS**, **raw PostgreSQL (`pg` Pool)**, **Redis**, **Cloudinary**, **`@puckeditor/core` (`^0.24.2`)**, and the **Modular Virtual Theme Engine** (`src/lib/themes/engine/`).

```mermaid
flowchart TD
    Dev["Developer (/developer/themes)"] -->|"POST /api/marketing/developer/themes"| DBMaster["website_themes, themes_pages, theme_files, website_theme_images"]
    DevBuilder["builder/[id] (ModularThemeStudio <-> PuckThemeStudio)"] -->|"Files CRUD + PATCH Theme / Pages / Cards / Images"| DBMaster
    DBMaster -->|"Public Cached Showcase (listPublicShowcaseThemes)"| Marketing["/themes & /themes/[id] (Demo Fixtures)"]
    Creator["Creator Workspace / ThemeSwitcher"] -->|"POST/PATCH /api/marketing/creator/themes"| CloneTx["cloneThemeForWebsite / extractDeveloperThemeForCreator (FOR UPDATE Tx)"]
    DBMaster -->|"Clones Design Tokens, Chrome, Pages & Virtual Files (2-Pass layout_file_id)"| CloneTx
    CloneTx --> DBCustom["custom_themes, custom_pages, custom_theme_files (website_id scoped)"]
    CreatorEditor["editor/[themeId] (ModularThemeStudio <-> PuckThemeStudio)"] -->|"Files CRUD + PATCH Theme / Pages / Cards"| DBCustom
    Req["Incoming Visitor (Subdomain / Verified Custom Domain)"] --> Proxy["src/proxy.ts (Host check + Strip x-website-id)"]
    Proxy --> Resolver["websiteResolver.ts (Redis + Verified Domain SQL)"]
    Resolver --> PanelIso["[domain]/layout.tsx (Institutional --primary/--secondary Only, Zero Theme CSS)"]
    PanelIso --> HomeRoot["[domain]/(home)/layout.tsx (.cricen-theme-root + --brand-* Tokens)"]
    HomeRoot --> Storefront["[domain]/(home)/[[...path]]/page.tsx"]
    Storefront -->|"Modular theme_files / custom_theme_files present"| ModEngine["routeMatcher -> resolveDynamicBindings (Promise.all + Redis) -> renderModularPage"]
    Storefront -->|"Fallback for legacy Puck themes"| Batch["dataBatchResolver.ts (Promise.all) -> PuckPageRenderer -> Puck Render"]
    DBCustom --> HomeRoot
```

### Design Pillars
1. **Two-Tier Isolation (`website_themes` vs `custom_themes`)**: Base themes created by developers or seeded via CLI live in `website_themes`, `themes_pages`, `theme_files`, and `website_theme_images`. Assigning or extracting a theme for an institution clones both Puck blueprints (`custom_pages`) and modular virtual files (`custom_theme_files`) inside `FOR UPDATE` transactions scoped strictly by `website_id`, preventing upstream edits from altering live sites.
2. **Strict Panel vs. Storefront CSS Isolation**: Institutional workspaces and panels (`(applicant)`, `(auth)`, `(learner)`, `(officer)`, `(staffs)`, `(student)`, `(teacher)`) inherit only `--primary` / `--secondary` institutional tokens from [src/app/[domain]/layout.tsx](file:///d:/code/sii/src/app/[domain]/layout.tsx). Theme variables (`--brand-primary`, `--brand-secondary`, `--brand-accent`, `--font-heading`, custom CSS, and `.cricen-theme-root`) mount **exclusively** inside [src/app/[domain]/(home)/layout.tsx](file:///d:/code/sii/src/app/[domain]/(home)/layout.tsx).
3. **Zero Preserved-API Disruption**: All existing `366` route files under `src/app/api/[domain]/...` remain untouched; modular data bindings resolve server-side against parameterized PostgreSQL queries matching those public API contracts.
4. **Home-Module Gating Removed**: Public storefront pages and routes operate without `website_home_modules` / `package_home_modules` gates; portal auth links in Chrome only check `websites.is_available_*_panel` flags.

---

## 2. Database Schema & Constraints

Defined across [website_tables.psql](file:///d:/code/sii/psql/website_tables.psql) and [website_modular_themes.psql](file:///d:/code/sii/psql/website_modular_themes.psql), registered in [seed/tables.ts](file:///d:/code/sii/seed/tables.ts), and seeded via [seed/themes.ts](file:///d:/code/sii/seed/themes.ts) and [seed/modularThemes.ts](file:///d:/code/sii/seed/modularThemes.ts):

| Table | Purpose & Scope | Key Columns & Constraints |
| :--- | :--- | :--- |
| `website_themes` | Developer-built master base themes | `id`, `name`, `slug` (UNIQUE), `category`, `description`, `cover_image`, `cover_image_id`, `preview_image`, `status` (`draft`/`published`/`archived`), `is_published`, `is_active`, `is_featured`, `is_default`, `design_tokens` (`JSONB`), `navbar_data`, `sidebar_data`, `footer_data`, `card_styles` (`JSONB`). Partial unique index `uq_website_themes_single_default ON website_themes ((is_default)) WHERE is_default = TRUE`. |
| `theme_files` | Developer virtual modular files (`layouts/`, `partials/`, `pages/`, `styles/`) | `id`, `theme_id` (FK -> `website_themes.id` CASCADE), `folder_path`, `file_name`, `file_kind` (`layout`/`partial`/`page`/`style`), `route_path`, `layout_file_id` (self-FK `SET NULL`), `data_bindings` (`JSONB`), `content`, `meta_title`, `meta_description`, `is_homepage`, `is_published`, `sort_order`. Unique `(theme_id, folder_path, file_name)` & partial unique `(theme_id, route_path)`. |
| `themes_pages` | Legacy/visual Puck blueprint pages on a master theme | `id`, `theme_id` (FK CASCADE), `title`, `slug`, `page_type`, `puck_data` (`JSONB`), `meta_title`, `meta_description`, `is_homepage`, `is_published`, `sort_order`. Unique `(theme_id, slug)`. |
| `website_theme_images` | Cloudinary images owned by a base theme | `id`, `theme_id` (FK CASCADE), `title`, `image`, `image_id` (Cloudinary public ID), `created_by_developer_id`. |
| `custom_themes` | Creator-extracted / website-owned theme copies | Cloned `name`, `slug`, `website_id`, `creator_id`, `theme_id` (source FK), `design_tokens`, `navbar_data`, `footer_data`, `sidebar_data`, `card_styles` (`card_styles.cards` JSONB array), `is_active`. |
| `custom_theme_files` | Website-owned modular files cloned from `theme_files` | `id`, `website_id` (FK -> `websites.id` CASCADE), `custom_theme_id` (FK -> `custom_themes.id` CASCADE), `source_file_id` (FK -> `theme_files.id` SET NULL), `folder_path`, `file_name`, `file_kind`, `route_path`, `layout_file_id` (self-FK `SET NULL`), `data_bindings` (`JSONB`), `content`, `meta_title`, `meta_description`, `is_homepage`, `is_published`, `sort_order`. Unique `(custom_theme_id, folder_path, file_name)` & partial unique `(custom_theme_id, route_path)`. |
| `custom_pages` | Website-owned legacy/visual Puck pages | `website_id`, `custom_theme_id`, `source_theme_page_id`, `title`, `slug`, `page_type`, `puck_data` (`JSONB`), `meta_title`, `meta_description`, `is_homepage`, `is_published`, `sort_order`. Unique `(custom_theme_id, slug)`. |
| `websites` | Active theme assignment pointers | `theme_id`, `active_custom_theme_id`, `primary_color`, `secondary_color`, `font_family`, `heading_font`, `default_language`. |

---

## 3. Core Service, Modular Engine & Validation Modules (`src/lib/themes/`)

### A. Modular Theme Engine (`src/lib/themes/engine/`)

| File | Responsibility |
| :--- | :--- |
| [engine/types.ts](file:///d:/code/sii/src/lib/themes/engine/types.ts) | `ModularFileKind`, `DataBindingSpec`, `ThemeFileRecord`, `RouteMatchResult`, `ModularThemeRenderInput`, and Zod schemas (`DataBindingSpecSchema`, `ModularFileCreateSchema`, `ModularFileUpdateSchema`). |
| [engine/templateEngine.ts](file:///d:/code/sii/src/lib/themes/engine/templateEngine.ts) | Pure tokenizer/AST parser and renderer with zero `eval()`, zero `new Function()`, and zero dynamic `import()`: supports `{% include %}`, cyclic/depth-capped includes (`MAX_INCLUDE_DEPTH = 6`), `{% if/elsif/else %}`, `{% for item in items %}` + `forloop`, safe filters (`default`, `escape`, `upper`, `lower`, `trim`, `strip_tags`, `url_encode`, `safe_url`, `safe_css`, `truncate`, `date`, `count`, `json`), `{{ content }}` layout injection, auto HTML escaping, CSS sanitization, and final HTML tag/script/event stripping (`sanitizeRenderedTemplateHtml`). |
| [engine/routeMatcher.ts](file:///d:/code/sii/src/lib/themes/engine/routeMatcher.ts) | `normalizeStorefrontPath()` and `matchThemeRoute()` resolving published `page` files by homepage (`/`), exact static path, or dynamic patterns such as `/notices/[slug]`. |
| [engine/apiCatalog.ts](file:///d:/code/sii/src/lib/themes/engine/apiCatalog.ts) | `MODULAR_API_CATALOG`, `normalizeApiBindingPath()`, and `getCatalogEndpointSpec()` listing canonical public feed contracts for UI binding configuration. |
| [engine/dynamicDataBinder.ts](file:///d:/code/sii/src/lib/themes/engine/dynamicDataBinder.ts) | `resolveDynamicBindings()` collecting `data_bindings` across the target page, assigned layout, and all nested partials, interpolating `{{ params.* }}`, executing parallel `Promise.all` parameterized PostgreSQL queries scoped strictly by `website_id`, caching results in Redis (`website:${websiteId}:binding:${hash}`), or returning demo fixtures when `isPreview = true`. |
| [engine/themeFilesService.ts](file:///d:/code/sii/src/lib/themes/engine/themeFilesService.ts) | CRUD helpers (`listDeveloperThemeFiles`, `createDeveloperThemeFile`, `updateDeveloperThemeFile`, `deleteDeveloperThemeFile`, `listCreatorThemeFiles`, `createCreatorThemeFile`, `updateCreatorThemeFile`, `deleteCreatorThemeFile`) with owner verification and CSS sanitization, plus `getActiveTenantModularFiles()` cached under `website:${websiteId}:modular-files`. |

### B. Shared Theme Services, Puck Adapters & Catalogs

| File | Responsibility |
| :--- | :--- |
| [types.ts](file:///d:/code/sii/src/lib/themes/types.ts) | Interfaces (`ThemeSurface`, `ThemeDesignTokens`, `ThemeCardStyles`, `PuckDataShape`, `ThemePageRecord`, `ThemeCardRecord`, `ThemeImageRecord`, `ThemeRecord`, `CreatorThemeRecord`), `DEFAULT_DESIGN_TOKENS`, `DEFAULT_CARD_STYLES`, and `normalizePuckData()`. |
| [validation.ts](file:///d:/code/sii/src/lib/themes/validation.ts) | Zod schemas (`PuckDataSchema`, `ThemePageSaveSchema`, `ThemeCardSaveSchema`, `ThemeUpdateSchema`, `CreatorThemeExtractSchema`, `CreatorThemePatchSchema`, `PaginatedQuerySchema`), protocol check (`isSafeUrl`, `sanitizeSafeUrl`), `sanitizeCustomCss()`, and recursive `sanitizePuckDataUrls()`. |
| [themeService.ts](file:///d:/code/sii/src/lib/themes/themeService.ts) | CRUD for developer/creator themes, pages, and sanitized cards (`upsertCardInList`), atomic extraction/cloning/switching for both `custom_pages` and `custom_theme_files`, tenant theme resolution (`getActiveTenantFrontendTheme`, `getDefaultDeveloperThemeForWebsite`), and public showcase queries (`listPublicShowcaseThemes`, `getPublicShowcaseThemeBySlugOrId`) with showcase cache invalidation. |
| [dataBatchResolver.ts](file:///d:/code/sii/src/lib/themes/dataBatchResolver.ts) | Recursive Puck AST inspector (`collectBatchSpecs`) + parallel `Promise.all` PostgreSQL fetcher (`resolvePageBatchData`) for legacy/visual Puck pages. |
| [liveApiFetchCache.ts](file:///d:/code/sii/src/lib/themes/liveApiFetchCache.ts) | SSR/client cache bridge (`seedTenantPublicApiCache`, `fetchTenantPublicApiCached`, `buildCanonicalFeedEndpoint`, `resolveJsonPath`). |
| [previewFixtures.ts](file:///d:/code/sii/src/lib/themes/previewFixtures.ts) | Demo EdTech fixture datasets (`DEMO_NOTICES`, `DEMO_COURSES`, `DEMO_EVENTS`, `DEMO_NEWS`, `DEMO_TEACHERS`, `DEMO_AWARDS`, `DEMO_CLUBS`, `DEMO_ADMISSION_STATUS`) and `buildPreviewInitialDataMap()`. |
| [puckMigrate.ts](file:///d:/code/sii/src/lib/themes/puckMigrate.ts) | `migrateLegacyZonesToSlots()` normalizing legacy DropZones into Puck `0.24` Slot props. |
| [cardSchemas.ts](file:///d:/code/sii/src/lib/themes/cardSchemas.ts) & [apiDataSources.ts](file:///d:/code/sii/src/lib/themes/apiDataSources.ts) | Schema metadata & sample payloads (`WEBSITE_CARD_SCHEMAS`, `TENANT_API_DATA_SOURCES`) for card/block builders. |
| [presets.ts](file:///d:/code/sii/src/lib/themes/presets.ts) & [homePagesPreset.ts](file:///d:/code/sii/src/lib/themes/homePagesPreset.ts) | Starter Puck chrome/blueprints (`THEME_STARTER_BLUEPRINTS`, 58 `ALL_HOME_PAGE_BLUEPRINTS`, `matchThemePageByPath()`). |
| [websitePathCatalog.ts](file:///d:/code/sii/src/lib/modules/websitePathCatalog.ts) | Cleanly renamed catalog (`WEBSITE_PATH_CATALOG`, `WEBSITE_PATH_GROUPS`) replacing legacy `homeModuleLinks.ts`. |
| [fonts.ts](file:///d:/code/sii/src/lib/themes/fonts.ts) | Website font options (`WEBSITE_FONT_OPTIONS`, `getWebsiteFontStack`, `NORMAL_SYSTEM_SANS_STACK`). |

---

## 4. Theme Creation, Extraction & Switching Lifecycle

### A. Developer Theme Creation & Seeding
1. Developer UI ([developer/themes/page.tsx](file:///d:/code/sii/src/app/(developers)/developer/themes/page.tsx)) uses an inline creation form requiring a Cloudinary cover upload (`POST /api/marketing/developer/themes/upload`).
2. `POST /api/marketing/developer/themes` calls `createDeveloperTheme()`, creating the `website_themes` record + starter `themes_pages` inside a PostgreSQL transaction.
3. [seed/modularThemes.ts](file:///d:/code/sii/seed/modularThemes.ts) (wired into [seed/index.ts](file:///d:/code/sii/seed/index.ts)) seeds the starter `modular-campus-pro` theme (`theme_id=4`, `10` virtual files: `styles/theme.css`, `partials/navbar.tpl`, `partials/sidebar.tpl`, `partials/footer.tpl`, `partials/notice-card.tpl`, `layouts/main.tpl`, `pages/home.tpl`, `pages/notices.tpl`, `pages/notice-detail.tpl`, and `pages/courses.tpl`).

### B. Atomic Theme Cloning & Switching (`/creator/...` -> `themeService.ts` + `ThemeSwitcher.tsx`)
1. **Extraction (`POST /api/marketing/creator/themes`)**: Calls `extractDeveloperThemeForCreator()` (or `cloneThemeForWebsite()`):
   - Locks `websites` (`WHERE id = $1 AND creator_id = $2 FOR UPDATE`) to eliminate concurrent Apply/Clone races.
   - Clones `custom_pages` (honoring `preserveContent: true`) **and** clones `theme_files` -> `custom_theme_files` in two passes: inserts files while building a `sourceFileIdToCustomFileId` map, remaps `layout_file_id` pointers to cloned layout rows, and preserves existing customized `page`/`partial` content & bindings when `preserveContent: true`.
   - Updates `websites.theme_id` and `websites.active_custom_theme_id`, commits, and clears website + modular/page caches.
2. **Switching / Reverting (`PATCH /api/marketing/creator/themes`)**:
   - `apply_to_website`: Locks `websites` (`FOR UPDATE`), copies preserved `custom_pages` and `custom_theme_files` content when switching between saved custom themes with `preserve_content: true`, toggles `is_active`, and invalidates caches.
   - `detach_from_website`: Calls `detachWebsiteTheme()` so storefront resolves back to `getDefaultDeveloperThemeForWebsite()`.
3. **Creator Workspace UI ([ThemeSwitcher.tsx](file:///d:/code/sii/src/component/marketing/creator/ThemeSwitcher.tsx))**: Displays available themes, color swatches, live previews, and explicit **`preserve_content: true`** vs clean blueprint replacement confirmation.

---

## 5. Theme Editors (`ModularThemeStudio` & `PuckThemeStudio`) & APIs

Both Developer ([developer/themes/builder/[id]/page.tsx](file:///d:/code/sii/src/app/(developers)/developer/themes/builder/[id]/page.tsx)) and Creator ([creator/[id]/themes/editor/[themeId]/page.tsx](file:///d:/code/sii/src/app/(creator)/creator/[id]/themes/editor/[themeId]/page.tsx)) now default to the **Modular Code IDE** ([ModularThemeStudio.tsx](file:///d:/code/sii/src/component/themes/ModularThemeStudio.tsx)) with an instant top-bar toggle to switch to the **Visual Builder** ([PuckThemeStudio.tsx](file:///d:/code/sii/src/component/themes/PuckThemeStudio.tsx)).

### A. `ModularThemeStudio` Capabilities
1. **Left File Explorer**: Grouped tree (`layouts/`, `partials/`, `pages/`, `styles/`) with inline file creation (`layout`/`partial`/`page`/`style`), dirty-state markers, and two-step inline deletion.
2. **Center Workbench**:
   - **Template Code**: Direct syntax-guided editing (`{{ variable }}`, `{% include %}`, `{% for %}`, `{% if %}`).
   - **API Bindings**: Visual picker populated from `MODULAR_API_CATALOG` (`/api/public/...`), query filter builder (`limit=6&sort=desc`, `slug={{ params.slug }}`), single-object toggle, and one-click `Insert Snippet` loop generator.
   - **Route & SEO**: Configure `route_path` (including `[slug]` routes), `layout_file_id` assignment, `is_homepage`, `is_published`, `meta_title`, and `meta_description`.
3. **Right Live Preview Frame**: Debounced server-rendered HTML/CSS preview (`POST .../files` with `action: 'preview'`), `params.slug` tester, and Desktop (`100%`) / Tablet (`768px`) / Mobile (`390px`) isolated `iframe srcDoc` (`sandbox="allow-same-origin"`).

### B. Visual Editor (`PuckThemeStudio`)
- Multi-surface Puck editor (`pages`, `navbar`, `footer`, `sidebar`, `cards`) keyed cleanly with `<Puck key={...} />`, custom color/image/API/path inspector fields ([puckFields.tsx](file:///d:/code/sii/src/component/themes/puckFields.tsx) using `createWebsitePathField` & `createWebsiteMultiLinksField`), inline double-click text editing (`InlinePuckText`), DB API Data Explorer, and Cloudinary Theme Images drawer.

### C. API Endpoint Inventory

| Area | Route | Auth & Security Enforcement |
| :--- | :--- | :--- |
| Dev Themes Collection | [developer/themes/route.ts](file:///d:/code/sii/src/app/api/marketing/developer/themes/route.ts) | `hasModulePermission(request, 'themes', ...)`; `PATCH` validates via `ThemeUpdateSchema.safeParse()` + `sanitizePuckDataUrls()`. |
| Dev Single Theme | [developer/themes/[id]/route.ts](file:///d:/code/sii/src/app/api/marketing/developer/themes/[id]/route.ts) | `ThemeUpdateSchema` + `sanitizePuckDataUrls()`, showcase & website cache invalidation. |
| Dev Modular Files | [developer/themes/[id]/files/route.ts](file:///d:/code/sii/src/app/api/marketing/developer/themes/[id]/files/route.ts), [[fileId]/route.ts](file:///d:/code/sii/src/app/api/marketing/developer/themes/[id]/files/[fileId]/route.ts) | `hasModulePermission`, `ModularFileCreateSchema` / `ModularFileUpdateSchema`, CSS sanitization, server fixture preview (`action: 'preview'`), showcase invalidation. |
| Dev Pages, Cards & Images | [pages/route.ts](file:///d:/code/sii/src/app/api/marketing/developer/themes/[id]/pages/route.ts), [cards/route.ts](file:///d:/code/sii/src/app/api/marketing/developer/themes/[id]/cards/route.ts), [images/route.ts](file:///d:/code/sii/src/app/api/marketing/developer/themes/[id]/images/route.ts), [upload/route.ts](file:///d:/code/sii/src/app/api/marketing/developer/themes/upload/route.ts) | Zod validation (`ThemePageSaveSchema`, `ThemeCardSaveSchema`), URL/CSS sanitization, MIME + 5 MB image caps, and `invalidatePublicThemesShowcaseCache()` on mutations/deletes. |
| Creator Themes & Clone | [creator/themes/route.ts](file:///d:/code/sii/src/app/api/marketing/creator/themes/route.ts) | `getCreatorSession`, `CreatorThemeExtractSchema`, `CreatorThemePatchSchema`, `creator.id` ownership checks. |
| Creator Modular Files | [creator/themes/[themeId]/files/route.ts](file:///d:/code/sii/src/app/api/marketing/creator/themes/[themeId]/files/route.ts), [[fileId]/route.ts](file:///d:/code/sii/src/app/api/marketing/creator/themes/[themeId]/files/[fileId]/route.ts) | `getCreatorSession` + `website_id`/`creator_id` ownership verification, Zod schemas, preview binding against institution or fixture data, cache invalidation. |
| Creator Copy / Pages / Cards | [creator/themes/[themeId]/route.ts](file:///d:/code/sii/src/app/api/marketing/creator/themes/[themeId]/route.ts), [pages/route.ts](file:///d:/code/sii/src/app/api/marketing/creator/themes/[themeId]/pages/route.ts), [cards/route.ts](file:///d:/code/sii/src/app/api/marketing/creator/themes/[themeId]/cards/route.ts) | `getCreatorSession` owner scoping; Zod-validated + `sanitizePuckDataUrls()`. |
| Public Showcase & Tenant APIs | [marketing/themes/route.ts](file:///d:/code/sii/src/app/api/marketing/themes/route.ts), [marketing/themes/[id]/route.ts](file:///d:/code/sii/src/app/api/marketing/themes/[id]/route.ts), [[domain]/theme/route.ts](file:///d:/code/sii/src/app/api/[domain]/theme/route.ts) | Public routes return only active/published sanitized developer themes; `[domain]/theme` uses verified `resolveWebsiteFromRequest()`. |

---

## 6. Rendering, Batch Data Hydration & Caching Pipeline

### A. Edge Routing & Isolation Boundaries
1. **[proxy.ts](file:///d:/code/sii/src/proxy.ts)**: Rejects malformed hosts (`400`), strips untrusted incoming `x-website-id` headers, and rewrites subdomain/verified custom domain traffic onto `/${tenantDomain}/...`.
2. **[websiteResolver.ts](file:///d:/code/sii/src/lib/middleware/websiteResolver.ts)**: Resolves verified domains/subdomains without trusting query overrides and invalidates cached site records cleanly.
3. **[src/app/[domain]/layout.tsx](file:///d:/code/sii/src/app/[domain]/layout.tsx)**: Enforces active website existence (`notFound()` otherwise) and sets only institutional `--primary` / `--secondary` CSS variables. Zero theme tokens (`--brand-*`), custom CSS, or `.cricen-theme-root` styles enter panel routes.

### B. Storefront Layout & Unified Router (`[[...path]]/page.tsx`)
1. **[src/app/[domain]/(home)/layout.tsx](file:///d:/code/sii/src/app/[domain]/(home)/layout.tsx)**:
   - Wraps the storefront inside `.cricen-theme-root.tenant-home-theme-scope`, injecting `--brand-primary`, `--brand-secondary`, `--brand-accent`, `--font-heading`, `--font-body`, and `.cricen-theme-root` scoped `sanitizeCustomCss(customCss)`.
   - Checks `getActiveTenantModularFiles()`: when published modular pages exist, suppresses legacy Chrome `<Navbar />` / `<Sidebar />` / `<Footer />` so modular layouts (`layouts/main.tpl` + partials) own full page structure; otherwise mounts legacy Puck Chrome.
2. **[src/app/[domain]/(home)/[[...path]]/page.tsx](file:///d:/code/sii/src/app/[domain]/(home)/[[...path]]/page.tsx)**:
   - Replaces legacy separate home and catch-all route files with one dynamic optional catch-all router supporting `/`, static routes (`/notices`, `/courses`), and parameterized routes (`/notices/[slug]`).
   - **Modular path**: Resolves via `matchThemeRoute()` -> `resolveDynamicBindings()` (`Promise.all` parameterized DB queries + Redis caching) -> `renderModularPage()` inside `.cricen-theme-root`.
   - **Legacy fallback**: Matches `custom_pages`/`themes_pages` via `matchThemePageByPath()` -> `resolvePageBatchData()` -> `<TenantThemedHomePage>` / `<PuckPageRenderer>`.
   - **Metadata**: Generates sanitized title, description, canonical URL, OpenGraph, and Twitter metadata per page.
3. **Redis & Next.js Invalidation**: [redisClient.ts](file:///d:/code/sii/src/lib/redis/redisClient.ts) clears `website:${websiteId}:theme`, `website:${websiteId}:modular-files`, `website:${websiteId}:binding:*`, page keys, and Next.js `revalidateTag` tags across theme, modular file, notice, news, event, course, admission, and teacher mutations.
4. **SEO Sitemap & Robots**: [sitemap.ts](file:///d:/code/sii/src/app/[domain]/sitemap.ts) and [robots.ts](file:///d:/code/sii/src/app/[domain]/robots.ts) publish website-scoped public URLs while disallowing admin/panel/API routes.

### C. Public Theme Gallery & Interactive Preview (`/themes` & `/themes/[id]`)
- **[src/app/(home)/themes/page.tsx](file:///d:/code/sii/src/app/(home)/themes/page.tsx)** + **[PublicThemesGalleryClient.tsx](file:///d:/code/sii/src/component/marketing/themes/PublicThemesGalleryClient.tsx)**: Cached public gallery (`public:themes:list`) with niche filters, sort controls, palette swatches, and `?theme=[slug]` selection links.
- **[src/app/(home)/themes/[id]/page.tsx](file:///d:/code/sii/src/app/(home)/themes/[id]/page.tsx)** + **[PublicThemePreviewClient.tsx](file:///d:/code/sii/src/component/marketing/themes/PublicThemePreviewClient.tsx)** + **[src/app/(theme-preview)/themes/[id]/preview/page.tsx](file:///d:/code/sii/src/app/(theme-preview)/themes/[id]/preview/page.tsx)**: Responsive preview chrome (`100%` / `768px` / `390px`) backed by realistic demo fixture data.

---

## 7. Security & Audit Resolution Log

| Severity | Area | Status | Details & Verification |
| :--- | :--- | :--- | :--- |
| **High (XSS)** | Legacy Fallback Footer | **Resolved** | [Footer.tsx](file:///d:/code/sii/src/component/website/bars/Footer.tsx) no longer uses `dangerouslySetInnerHTML` for `map_url`; it extracts `src` and enforces `https://` via `sanitizeSafeUrl()` (`0` matches for `dangerouslySetInnerHTML` in `Footer.tsx`). |
| **Medium (Validation)** | Top-Level Theme `PATCH` | **Resolved** | [developer/themes/route.ts](file:///d:/code/sii/src/app/api/marketing/developer/themes/route.ts) `PATCH` now validates inputs through `ThemeUpdateSchema.safeParse()` and `sanitizePuckDataUrls()`. |
| **Medium (Validation & Cache)** | Card Endpoints & Sanitization | **Resolved** | [developer/themes/[id]/cards/route.ts](file:///d:/code/sii/src/app/api/marketing/developer/themes/[id]/cards/route.ts) and [creator/themes/[themeId]/cards/route.ts](file:///d:/code/sii/src/app/api/marketing/creator/themes/[themeId]/cards/route.ts) enforce `ThemeCardSaveSchema`; `upsertCardInList()` in [themeService.ts](file:///d:/code/sii/src/lib/themes/themeService.ts) applies `sanitizePuckDataUrls()`; card mutations & [images/route.ts](file:///d:/code/sii/src/app/api/marketing/developer/themes/[id]/images/route.ts) call `invalidatePublicThemesShowcaseCache()`. |
| **Low (Consistency)** | Theme Delete Showcase Cache | **Resolved** | `deleteDeveloperTheme()` in [themeService.ts](file:///d:/code/sii/src/lib/themes/themeService.ts) invokes `invalidatePublicThemesShowcaseCache()` after successful deletion. |
| **Low (Cleanup)** | Legacy Field Naming | **Resolved** | Removed `homeModuleLinks.ts` and renamed catalog/field exports cleanly to [websitePathCatalog.ts](file:///d:/code/sii/src/lib/modules/websitePathCatalog.ts) (`createWebsitePathField`, `createWebsiteMultiLinksField`) across `puckFields.tsx`, `ChromeBlocks.tsx`, and `TailwindBlocks.tsx`. |
| **Low (Puck Studio UX)** | Multi-Surface Dirty State & Font Selector | **Open (Legacy Puck UI)** | Clicking **Save** inside `PuckThemeStudio` on `pages` or `cards` persists only the active page/card rather than unsaved chrome tabs, and the Tokens Drawer font dropdown remains limited to `sans`/`mono` options (`WEBSITE_FONT_OPTIONS` is available in `fonts.ts`). |
