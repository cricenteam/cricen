You are a Principal Full-Stack Architect. Refactor Cricen Ltd's multi-tenant website theme system into a **fully modular, custom-code-style Theme Engine** (virtual folders, custom page paths, reusable Navbar/Sidebar/Footer/Card partials, arbitrary filtered data bindings, zero hardcoded storefront page components) while keeping **all existing API routes right where they are** under `/api/[domain]/...` and `/api/[domain]/home/...`, and keeping all authenticated institution panels **100% isolated and unaffected by themes**.

### 1. Rules & Existing Infrastructure
- **Do NOT move or delete existing API routes.** Keep all existing `/api/[domain]/...` and `/api/[domain]/home/...` endpoints working exactly where they live today.
- **Stack:** Next.js App Router, React, TypeScript (strict), Tailwind CSS, raw PostgreSQL (`pg` Pool, parameterized queries `$1, $2` only — NO ORM), Redis (`redisClient.ts`).
- **Keep Existing Security:** Reuse `src/proxy.ts` (`x-website-id` stripping, hostname validation), `websiteResolver.ts` (verified custom domain resolution), `FOR UPDATE` transactional cloning in `themeService.ts`, `invalidateWebsiteThemeAndPagesCache` / `revalidateTag`, and `validation.ts` (`sanitizeSafeUrl`, `sanitizeCustomCss`, `sanitizePuckDataUrls`).
- **Panel Isolation (Strict Boundary):** Theme CSS variables, custom CSS, fonts, scripts, and layouts MUST mount ONLY inside `src/app/[domain]/(home)/**` under a scoped `.cricen-theme-root` wrapper. NEVER inject theme styles/variables into `src/app/[domain]/layout.tsx` or any Teacher, Student, Staff, Officer, Learner, or Admin panel.
- **No RCE / No Unsafe Execution:** Do NOT use `eval()`, `new Function()`, or dynamic server `import()`. Use a safe sandboxed declarative template engine supporting auto-escaping, loops, conditionals, includes, and filters.

---

### 2. Virtual Modular Theme File System (PostgreSQL Schema)
Create idempotent SQL migrations (`psql/website_modular_themes.psql`) replacing hardcoded blueprints (`homePagesPreset.ts`) with real virtual folders/files:
1. **`theme_files`** (master themes in `website_themes`):
   - `id`, `theme_id` (FK -> `website_themes.id` CASCADE), `folder_path` (`layouts`, `partials`, `pages`, `styles`), `file_name` (e.g., `navbar.tpl`, `sidebar.tpl`, `footer.tpl`, `notices.tpl`, `theme.css`), `file_kind` (`'layout' | 'partial' | 'page' | 'style'`), `route_path` (nullable; e.g., `/`, `/notices`, `/notices/[slug]`, `/courses/[id]`), `layout_file_id` (nullable self-FK), `data_bindings` (`JSONB` array), `content` (`TEXT`), `meta_title`, `meta_description`, `is_homepage`, `is_published`, `sort_order`, `updated_at`.
   - Unique index on `(theme_id, folder_path, file_name)` and unique partial index on `(theme_id, route_path) WHERE route_path IS NOT NULL`.
2. **`custom_theme_files`** (cloned per `website_id` for `custom_themes`):
   - Mirror schema scoped by `website_id` and `custom_theme_id`, with `source_file_id` pointer and unique indexes scoped to `custom_theme_id`.
3. Update `cloneThemeForWebsite` and `extractDeveloperThemeForCreator` (`FOR UPDATE` transaction) to atomically clone all `theme_files` into `custom_theme_files`, honoring `preserve_content: true`.

---

### 3. Safe Modular Theme Engine (`src/lib/themes/engine/`)
1. **`templateEngine.ts`**:
   - Supports `{% include 'partials/navbar' %}`, `{% include 'partials/sidebar' %}`, `{% include 'partials/footer' %}`, `{% include 'partials/notice-card' with item %}` (cycle protection, max depth = 6).
   - Supports `{% if %}`, `{% elsif %}`, `{% else %}`, `{% for item in data.latestNotices %}` (`forloop.index`, `forloop.first`, `forloop.last`), and safe filters (`date`, `truncate`, `escape`, `default`, `url_encode`).
   - Wraps rendered page HTML into its assigned layout's `{{ content }}` slot.
   - Auto-escapes `{{ variable }}` by default; sanitizes URLs with `sanitizeSafeUrl` and CSS with `sanitizeCustomCss`.
2. **`routeMatcher.ts`**:
   - Matches any incoming storefront pathname against the active theme's `route_path` entries (static and `[param]` dynamic segments) and returns the matched `page` file + extracted `params`.
3. **`apiCatalog.ts` & `dynamicDataBinder.ts`** (Connects to existing `/api/[domain]/...` & `/api/[domain]/home/...` endpoints):
   - Register the existing public storefront endpoints in `apiCatalog.ts` (without moving any route files):
     - Bulletins: `notices`, `notices/[slug]`, `announcements`, `events`, `events/[slug]`, `news`, `news/[slug]`, `contact`
     - Academics & Courses: `academic-config`, `departments`, `departments/[slug]`, `classes`, `classes/[id]`, `academic-subject`, `academic-subject-teachers`, `teachers`, `teachers/[username]`, `designations`, `educational-expenses`, `courses`
     - Admissions: `public/admission-status`, `admissions/results`
     - Campus Life & Profile: `clubs`, `clubs/[slug]`, `club-news`, `club-news/[slug]`, `awards`, `awards/[slug]`, `facilities`, `hostels`, `infrastructure`, `campus-data`, `collaborations`, `abouts`, `histories`, `missions`, `visions`, `milestones`, `board-members`, `alumni`, `institutional`, `gallery` (and `home/gallery`), `faqs`, `policies`, `stats`, `website-settings`
   - Each `data_binding` in a theme file declares:
     ```ts
     {
       as: string;           // variable exposed to template, e.g. "latestNotices"
       api: string;          // endpoint path relative to /api/[domain]/, e.g. "notices", "courses", "home/gallery"
       filters?: Record<string, string | number | boolean>; // passed as validated query params (limit, offset, sort, search, audience, home, categoryId, slug, scope, promo, id, etc.)
       single?: boolean;     // resolve single object when hitting detail endpoints like notices/{{ params.slug }}
     }
     ```
   - `dynamicDataBinder.ts` collects `data_bindings` from the matched `page`, its `layout`, and recursively included `partials`, safely interpolates `{{ params.* }}`, fetches all bindings in **one parallel `Promise.all` batch** (reusing existing parameterized DB queries where available, strictly scoped by `website_id`), and caches results in Redis keyed by `website:${websiteId}`.

---

### 4. Single Dynamic Storefront Route (Zero Hardcoded Home Files)
- **`src/app/[domain]/(home)/layout.tsx`**: Scoped `.cricen-theme-root` wrapper injecting CSS tokens + `sanitizeCustomCss` only for the storefront (never touching panels).
- **`src/app/[domain]/(home)/[[...path]]/page.tsx`**: Thin SSR catch-all route that resolves the active theme's matched file via `routeMatcher.ts`, fetches all declared `data_bindings` via `dynamicDataBinder.ts`, renders via `templateEngine.ts`, and generates dynamic per-page SEO metadata via `generateMetadata()`.
- Seed 1 complete starter modular theme (`seed/modularThemes.ts` wired into `seed/index.ts`) using virtual folders: `layouts/main.tpl`, `partials/navbar.tpl`, `partials/sidebar.tpl`, `partials/footer.tpl`, `partials/notice-card.tpl`, `pages/home.tpl`, `pages/notices.tpl`, `pages/notice-detail.tpl`, `pages/courses.tpl`, `styles/theme.css`.

---

### 5. Modular Theme IDE (File Explorer + Data Bindings + Preview)
- **APIs (Zod-validated, permission/owner-scoped, cache-invalidated):**
  - `GET/POST /api/marketing/developer/themes/[id]/files`
  - `PATCH/DELETE /api/marketing/developer/themes/[id]/files/[fileId]`
  - `GET/POST /api/marketing/creator/themes/[themeId]/files`
  - `PATCH/DELETE /api/marketing/creator/themes/[themeId]/files/[fileId]`
- **UI (`src/component/themes/ModularThemeStudio.tsx`):**
  - **Left File Explorer:** Grouped by folder (`layouts/`, `partials/`, `pages/`, `styles/`). Create/rename/delete folders & files, set `route_path`, assign layout.
  - **Center Editor:** Code Editor tab (Template/HTML/CSS) + **Data Bindings Builder** tab (pick any endpoint from `apiCatalog.ts`, add filter params like `limit`, `sort`, `search`, `audience`, `categoryId`, `slug`, and `as` alias).
  - **Right Live Preview:** Debounced Desktop (`100%`) / Tablet (`768px`) / Mobile (`390px`) iframe preview using demo fixtures or live website data.

---

### 6. Close Existing Audit Findings
1. Fix XSS in legacy `src/component/website/bars/Footer.tsx`: parse only a safe `https://` embed `src` URL from `map_url` and remove `dangerouslySetInnerHTML`.
2. Add `ThemeUpdateSchema` + `sanitizePuckDataUrls()` validation to `PATCH /api/marketing/developer/themes/route.ts`.
3. Add Zod validation + URL/CSS sanitization to `developer/themes/[id]/cards/route.ts` and `creator/themes/[themeId]/cards/route.ts`.
4. Call `invalidatePublicThemesShowcaseCache()` in `deleteDeveloperTheme()`, card mutations, and image mutations.
5. Rename legacy `HomeModule` symbols in `homeModuleLinks.ts` and `puckFields.tsx` to `websitePathCatalog` / `createWebsitePathField`.

---

### 7. Final Verification (Run & Report)
1. Run `node --experimental-strip-types --check` on all new/modified seed files.
2. Run `node node_modules/typescript/bin/tsc --noEmit --incremental false` and confirm zero errors (exit code 0).
3. Verify via grep:
   - Existing `/api/[domain]/...` and `/api/[domain]/home/...` routes are preserved untouched.
   - Zero `dangerouslySetInnerHTML` for `map_url` in `Footer.tsx`.
   - Zero `eval(` or `new Function(` inside `src/lib/themes/engine/`.
   - Zero theme CSS/variables mounted inside `src/app/[domain]/layout.tsx` or any panel route.
4. Provide a concise summary of every file created or modified.