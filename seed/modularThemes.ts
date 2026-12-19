import path from 'path';
import { fileURLToPath } from 'url';
import { pool } from './db.ts';

const STARTER_MODULAR_THEME = {
  name: 'Modular Campus Pro',
  slug: 'modular-campus-pro',
  category: 'Academic',
  description:
    'Fully customizable modular HTML/CSS/Template theme with layouts, reusable partials, dynamic notice/course/admission API bindings, and scoped styles.',
  design_tokens: {
    primary: '#1E3A8A',
    primaryColor: '#1E3A8A',
    secondary: '#0F172A',
    secondaryColor: '#0F172A',
    accent: '#0284C7',
    accentColor: '#0284C7',
    headingFont: 'Plus Jakarta Sans, Inter, sans-serif',
    bodyFont: 'Inter, system-ui, sans-serif',
    headerVariant: 'classic',
    footerVariant: 'multi-column',
    customCss: '',
  },
};

const STYLES_CSS = `.cricen-theme-root {
  color: #0f172a;
  background-color: #f8fafc;
  font-family: var(--font-body, Inter, system-ui, sans-serif);
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}
.cricen-theme-root .ct-container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 1.25rem;
}
.cricen-theme-root .ct-topbar {
  background: var(--brand-secondary, #0f172a);
  color: #e2e8f0;
  font-size: 0.78rem;
  padding: 0.45rem 0;
}
.cricen-theme-root .ct-navbar {
  background: #ffffff;
  border-bottom: 1px solid #e2e8f0;
  position: sticky;
  top: 0;
  z-index: 40;
}
.cricen-theme-root .ct-nav-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.9rem 0;
}
.cricen-theme-root .ct-brand {
  display: inline-flex;
  align-items: center;
  gap: 0.7rem;
  font-weight: 800;
  font-size: 1.15rem;
  color: var(--brand-primary, #1e3a8a);
  text-decoration: none;
}
.cricen-theme-root .ct-brand img {
  height: 36px;
  width: 36px;
  border-radius: 8px;
  object-fit: cover;
}
.cricen-theme-root .ct-nav-links {
  display: flex;
  align-items: center;
  gap: 1.25rem;
  flex-wrap: wrap;
}
.cricen-theme-root .ct-nav-links a {
  color: #334155;
  text-decoration: none;
  font-size: 0.92rem;
  font-weight: 600;
}
.cricen-theme-root .ct-nav-links a:hover {
  color: var(--brand-primary, #1e3a8a);
}
.cricen-theme-root .ct-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  padding: 0.55rem 1.1rem;
  border-radius: 0.65rem;
  font-weight: 600;
  font-size: 0.875rem;
  text-decoration: none;
  background: var(--brand-primary, #1e3a8a);
  color: #ffffff;
  border: 1px solid transparent;
  transition: opacity 0.15s ease;
}
.cricen-theme-root .ct-btn:hover {
  opacity: 0.92;
}
.cricen-theme-root .ct-btn-outline {
  background: #ffffff;
  color: var(--brand-primary, #1e3a8a);
  border-color: #cbd5e1;
}
.cricen-theme-root .ct-main-shell {
  flex: 1;
  padding: 2rem 0 3.5rem;
}
.cricen-theme-root .ct-shell-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 300px;
  gap: 2rem;
  align-items: start;
}
@media (max-width: 960px) {
  .cricen-theme-root .ct-shell-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
.cricen-theme-root .ct-hero {
  background: linear-gradient(135deg, var(--brand-secondary, #0f172a), var(--brand-primary, #1e3a8a));
  color: #ffffff;
  border-radius: 1.25rem;
  padding: 2.5rem 2rem;
  margin-bottom: 2rem;
}
.cricen-theme-root .ct-hero h1 {
  font-family: var(--font-heading, inherit);
  font-size: clamp(1.65rem, 3vw, 2.35rem);
  font-weight: 800;
  margin: 0 0 0.75rem;
}
.cricen-theme-root .ct-hero p {
  color: #e2e8f0;
  max-width: 640px;
  line-height: 1.6;
  margin: 0 0 1.4rem;
}
.cricen-theme-root .ct-section {
  margin-bottom: 2.25rem;
}
.cricen-theme-root .ct-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 1rem;
}
.cricen-theme-root .ct-section-head h2 {
  font-family: var(--font-heading, inherit);
  font-size: 1.25rem;
  font-weight: 700;
  margin: 0;
  color: #0f172a;
}
.cricen-theme-root .ct-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 1rem;
}
.cricen-theme-root .ct-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 1rem;
  padding: 1.15rem;
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}
.cricen-theme-root .ct-badge {
  display: inline-flex;
  align-items: center;
  width: fit-content;
  font-size: 0.72rem;
  font-weight: 700;
  padding: 0.2rem 0.6rem;
  border-radius: 999px;
  background: #e0f2fe;
  color: #0369a1;
  text-transform: uppercase;
}
.cricen-theme-root .ct-sidebar-box {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 1rem;
  padding: 1.2rem;
  margin-bottom: 1.25rem;
}
.cricen-theme-root .ct-sidebar-box h3 {
  margin: 0 0 0.85rem;
  font-size: 1rem;
  font-weight: 700;
  color: #0f172a;
}
.cricen-theme-root .ct-sidebar-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
}
.cricen-theme-root .ct-sidebar-list a {
  color: #1e293b;
  text-decoration: none;
  font-size: 0.88rem;
  font-weight: 600;
}
.cricen-theme-root .ct-sidebar-list a:hover {
  color: var(--brand-primary, #1e3a8a);
}
.cricen-theme-root .ct-footer {
  background: var(--brand-secondary, #0f172a);
  color: #cbd5e1;
  padding: 2.5rem 0 1.5rem;
  margin-top: auto;
}
.cricen-theme-root .ct-footer-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 1.75rem;
  margin-bottom: 1.75rem;
}
.cricen-theme-root .ct-footer h4 {
  color: #ffffff;
  font-size: 0.95rem;
  font-weight: 700;
  margin: 0 0 0.75rem;
}
.cricen-theme-root .ct-footer a {
  color: #94a3b8;
  text-decoration: none;
  font-size: 0.86rem;
}
.cricen-theme-root .ct-footer a:hover {
  color: #ffffff;
}
`;

const NAVBAR_TPL = `<div class="ct-topbar">
  <div class="ct-container" style="display:flex;justify-content:space-between;gap:1rem;flex-wrap:wrap;">
    <span>{{ site.email | default:'admissions@campus.edu' }} | {{ site.phone | default:'+880 1700-000000' }}</span>
    <a href="/student-login" style="color:#ffffff;text-decoration:none;font-weight:600;">Portal Login</a>
  </div>
</div>
<header class="ct-navbar">
  <div class="ct-container ct-nav-inner">
    <a href="/" class="ct-brand">
      {% if site.logo %}
        <img src="{{ site.logo | safe_url }}" alt="{{ site.name }}" />
      {% endif %}
      <span>{{ site.name | default:'Campus Portal' }}</span>
    </a>
    <nav class="ct-nav-links">
      <a href="/">Home</a>
      <a href="/notices">Notices</a>
      <a href="/courses">Courses</a>
      <a href="/apply" class="ct-btn">Apply Online</a>
    </nav>
  </div>
</header>`;

const SIDEBAR_TPL = `<aside>
  {% if admission %}
  <div class="ct-sidebar-box">
    <span class="ct-badge">{% if admission.is_open %}Admissions Open{% else %}Admissions Closed{% endif %}</span>
    <h3 style="margin-top:0.65rem;">{{ admission.title | default:'New Session Intake' }}</h3>
    <p style="font-size:0.86rem;color:#475569;margin:0 0 0.9rem;">
      Active circulars available: {{ admission.circular_count | default:0 }}
    </p>
    <a href="/apply" class="ct-btn" style="width:100%;">Admission Portal</a>
  </div>
  {% endif %}

  <div class="ct-sidebar-box">
    <h3>Latest Notices</h3>
    <ul class="ct-sidebar-list">
      {% for notice in notices %}
        <li>
          <a href="/notices/{{ notice.slug | url_encode }}">{{ notice.title | truncate:68 }}</a>
          <div style="font-size:0.75rem;color:#64748b;">{{ notice.published_at | date }}</div>
        </li>
      {% else %}
        <li style="font-size:0.85rem;color:#64748b;">No published notices right now.</li>
      {% endfor %}
    </ul>
  </div>
</aside>`;

const FOOTER_TPL = `<footer class="ct-footer">
  <div class="ct-container">
    <div class="ct-footer-grid">
      <div>
        <h4>{{ site.name | default:'Campus Portal' }}</h4>
        <p style="font-size:0.85rem;line-height:1.6;margin:0;">
          {{ site.address | default:'Dedicated to academic excellence and student success.' }}
        </p>
      </div>
      <div>
        <h4>Quick Links</h4>
        <div style="display:flex;flex-direction:column;gap:0.45rem;">
          <a href="/">Home</a>
          <a href="/notices">Notice Board</a>
          <a href="/courses">Courses</a>
          <a href="/apply">Online Admission</a>
        </div>
      </div>
      <div>
        <h4>Contact</h4>
        <div style="display:flex;flex-direction:column;gap:0.45rem;font-size:0.85rem;">
          <span>{{ site.email | default:'info@campus.edu' }}</span>
          <span>{{ site.phone | default:'+880 1700-000000' }}</span>
        </div>
      </div>
    </div>
    <div style="border-top:1px solid rgba(148,163,184,0.2);padding-top:1rem;font-size:0.8rem;color:#94a3b8;">
      © {{ site.name | default:'Institution' }}. All rights reserved.
    </div>
  </div>
</footer>`;

const NOTICE_CARD_TPL = `<article class="ct-card">
  <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;">
    <span class="ct-badge">{{ notice.category | default:'Notice' }}</span>
    <span style="font-size:0.75rem;color:#64748b;">{{ notice.published_at | date }}</span>
  </div>
  <h3 style="margin:0.2rem 0 0;font-size:1rem;font-weight:700;color:#0f172a;">
    <a href="/notices/{{ notice.slug | url_encode }}" style="color:inherit;text-decoration:none;">
      {{ notice.title }}
    </a>
  </h3>
  <p style="margin:0;font-size:0.86rem;color:#475569;line-height:1.5;">
    {{ notice.description | strip_tags | truncate:130 }}
  </p>
  <a href="/notices/{{ notice.slug | url_encode }}" style="font-size:0.84rem;font-weight:600;color:var(--brand-primary, #1e3a8a);text-decoration:none;margin-top:auto;">
    Read Circular →
  </a>
</article>`;

const MAIN_LAYOUT_TPL = `{% include "partials/navbar.tpl" %}
<main class="ct-main-shell">
  <div class="ct-container ct-shell-grid">
    <div>
      {{ content }}
    </div>
    {% include "partials/sidebar.tpl" %}
  </div>
</main>
{% include "partials/footer.tpl" %}`;

const HOME_PAGE_TPL = `<section class="ct-hero">
  <span class="ct-badge" style="background:rgba(255,255,255,0.16);color:#ffffff;margin-bottom:0.85rem;">Official Campus Portal</span>
  <h1>Welcome to {{ site.name | default:'Our Institution' }}</h1>
  <p>Explore live academic announcements, featured courses, campus events, and direct online admission circulars in one unified portal.</p>
  <div style="display:flex;gap:0.75rem;flex-wrap:wrap;">
    <a href="/apply" class="ct-btn" style="background:#ffffff;color:var(--brand-primary, #1e3a8a);">Apply for Admission</a>
    <a href="/notices" class="ct-btn ct-btn-outline" style="background:transparent;color:#ffffff;border-color:rgba(255,255,255,0.4);">View All Notices</a>
  </div>
</section>

<section class="ct-section">
  <div class="ct-section-head">
    <h2>Recent Notices</h2>
    <a href="/notices" style="font-size:0.86rem;font-weight:600;color:var(--brand-primary, #1e3a8a);text-decoration:none;">Browse All</a>
  </div>
  <div class="ct-grid">
    {% for notice in notices %}
      {% include "partials/notice-card.tpl" %}
    {% else %}
      <div class="ct-card">No notices published yet.</div>
    {% endfor %}
  </div>
</section>

<section class="ct-section">
  <div class="ct-section-head">
    <h2>Featured Courses</h2>
    <a href="/courses" style="font-size:0.86rem;font-weight:600;color:var(--brand-primary, #1e3a8a);text-decoration:none;">All Courses</a>
  </div>
  <div class="ct-grid">
    {% for course in courses %}
      <article class="ct-card">
        <span class="ct-badge">{{ course.subject_name | default:'Course' }}</span>
        <h3 style="margin:0.2rem 0 0;font-size:1rem;font-weight:700;">{{ course.title }}</h3>
        <p style="margin:0;font-size:0.85rem;color:#475569;">{{ course.description | strip_tags | truncate:110 }}</p>
        <div style="display:flex;align-items:center;justify-content:space-between;margin-top:auto;padding-top:0.5rem;">
          <strong style="color:var(--brand-primary, #1e3a8a);">{% if course.price > 0 %}BDT {{ course.price }}{% else %}Free{% endif %}</strong>
          <a href="/courses" class="ct-btn" style="padding:0.4rem 0.85rem;font-size:0.8rem;">Details</a>
        </div>
      </article>
    {% else %}
      <div class="ct-card">No courses listed yet.</div>
    {% endfor %}
  </div>
</section>`;

const NOTICES_PAGE_TPL = `<div class="ct-section-head">
  <h2>Official Notice Board ({{ notices | count }})</h2>
  <a href="/" class="ct-btn ct-btn-outline">Back Home</a>
</div>
<div class="ct-grid">
  {% for notice in notices %}
    {% include "partials/notice-card.tpl" %}
  {% else %}
    <div class="ct-card">No published notices available.</div>
  {% endfor %}
</div>`;

const NOTICE_DETAIL_PAGE_TPL = `<article class="ct-card" style="padding:1.75rem;">
  <div style="display:flex;align-items:center;justify-content:space-between;gap:0.75rem;flex-wrap:wrap;">
    <span class="ct-badge">{{ notice.category | default:'Circular' }}</span>
    <span style="font-size:0.82rem;color:#64748b;">Published: {{ notice.published_at | date }}</span>
  </div>
  {% if notice.title %}
    <h1 style="margin:0.65rem 0;font-size:1.55rem;font-weight:800;color:#0f172a;">{{ notice.title }}</h1>
    <div style="font-size:0.95rem;line-height:1.75;color:#334155;white-space:pre-line;">{{ notice.description | strip_tags }}</div>
    {% if notice.attachment_url %}
      <div style="margin-top:1.25rem;">
        <a href="{{ notice.attachment_url | safe_url }}" class="ct-btn">Download Attachment</a>
      </div>
    {% endif %}
  {% else %}
    <h2 style="margin:0.5rem 0;">Notice Not Found</h2>
    <p style="color:#64748b;">This circular may have expired or been removed.</p>
  {% endif %}
  <div style="margin-top:1.5rem;padding-top:1rem;border-top:1px solid #e2e8f0;">
    <a href="/notices" style="font-size:0.88rem;font-weight:600;color:var(--brand-primary, #1e3a8a);text-decoration:none;">← Back to Notice Board</a>
  </div>
</article>`;

const COURSES_PAGE_TPL = `<div class="ct-section-head">
  <h2>Courses & Programs ({{ courses | count }})</h2>
  <a href="/" class="ct-btn ct-btn-outline">Back Home</a>
</div>
<div class="ct-grid">
  {% for course in courses %}
    <article class="ct-card">
      <span class="ct-badge">{{ course.subject_name | default:'Program' }}</span>
      <h3 style="margin:0.2rem 0 0;font-size:1.05rem;font-weight:700;">{{ course.title }}</h3>
      <p style="margin:0;font-size:0.86rem;color:#475569;line-height:1.5;">
        {{ course.description | strip_tags | truncate:130 }}
      </p>
      <div style="display:flex;align-items:center;justify-content:space-between;margin-top:auto;padding-top:0.65rem;">
        <strong style="color:var(--brand-primary, #1e3a8a);">{% if course.price > 0 %}BDT {{ course.price }}{% else %}Free{% endif %}</strong>
        <a href="/learner/courses" class="ct-btn" style="padding:0.4rem 0.9rem;font-size:0.8rem;">Enroll</a>
      </div>
    </article>
  {% else %}
    <div class="ct-card">No courses published yet.</div>
  {% endfor %}
</div>`;

async function upsertThemeFile(
  client: any,
  themeId: number,
  spec: {
    folder_path: string;
    file_name: string;
    file_kind: 'layout' | 'partial' | 'page' | 'style';
    route_path?: string | null;
    layout_file_id?: number | null;
    data_bindings?: any[];
    content: string;
    meta_title?: string | null;
    meta_description?: string | null;
    is_homepage?: boolean;
    sort_order: number;
  }
): Promise<number> {
  const res = await client.query(
    `INSERT INTO theme_files (
      theme_id, folder_path, file_name, file_kind, route_path,
      layout_file_id, data_bindings, content, meta_title, meta_description,
      is_homepage, is_published, sort_order
    ) VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10,$11,TRUE,$12)
    ON CONFLICT (theme_id, folder_path, file_name) DO UPDATE SET
      file_kind = EXCLUDED.file_kind,
      route_path = EXCLUDED.route_path,
      layout_file_id = EXCLUDED.layout_file_id,
      data_bindings = EXCLUDED.data_bindings,
      content = EXCLUDED.content,
      meta_title = EXCLUDED.meta_title,
      meta_description = EXCLUDED.meta_description,
      is_homepage = EXCLUDED.is_homepage,
      is_published = TRUE,
      sort_order = EXCLUDED.sort_order,
      updated_at = CURRENT_TIMESTAMP
    RETURNING id`,
    [
      themeId,
      spec.folder_path,
      spec.file_name,
      spec.file_kind,
      spec.route_path ?? null,
      spec.layout_file_id ?? null,
      JSON.stringify(spec.data_bindings || []),
      spec.content,
      spec.meta_title ?? null,
      spec.meta_description ?? null,
      Boolean(spec.is_homepage),
      spec.sort_order,
    ]
  );
  return Number(res.rows[0].id);
}

export async function seedModularThemes(): Promise<{ theme_id: number; files_seeded: number }> {
  const client = await pool.connect();
  let filesSeeded = 0;

  try {
    await client.query('BEGIN');

    const themeRes = await client.query(
      `INSERT INTO website_themes (
        name, slug, category, description,
        design_tokens, navbar_data, footer_data, sidebar_data, card_styles,
        status, is_published, is_active, is_default, is_featured
      ) VALUES (
        $1, $2, $3, $4,
        $5::jsonb, '{}'::jsonb, '{}'::jsonb, '{}'::jsonb, '{}'::jsonb,
        'published', TRUE, TRUE, FALSE, TRUE
      )
      ON CONFLICT (slug) DO UPDATE SET
        name = EXCLUDED.name,
        category = EXCLUDED.category,
        description = EXCLUDED.description,
        design_tokens = EXCLUDED.design_tokens,
        status = 'published',
        is_published = TRUE,
        is_active = TRUE,
        updated_at = CURRENT_TIMESTAMP
      RETURNING id`,
      [
        STARTER_MODULAR_THEME.name,
        STARTER_MODULAR_THEME.slug,
        STARTER_MODULAR_THEME.category,
        STARTER_MODULAR_THEME.description,
        JSON.stringify(STARTER_MODULAR_THEME.design_tokens),
      ]
    );
    const themeId = Number(themeRes.rows[0].id);

    await upsertThemeFile(client, themeId, {
      folder_path: 'styles',
      file_name: 'theme.css',
      file_kind: 'style',
      content: STYLES_CSS,
      sort_order: 1,
    });
    filesSeeded++;

    await upsertThemeFile(client, themeId, {
      folder_path: 'partials',
      file_name: 'navbar.tpl',
      file_kind: 'partial',
      content: NAVBAR_TPL,
      sort_order: 2,
    });
    filesSeeded++;

    await upsertThemeFile(client, themeId, {
      folder_path: 'partials',
      file_name: 'sidebar.tpl',
      file_kind: 'partial',
      data_bindings: [
        { as: 'notices', api: '/api/public/notices', filters: { limit: 5, sort: 'desc' }, single: false },
        { as: 'admission', api: '/api/public/admission-status', filters: {}, single: true },
      ],
      content: SIDEBAR_TPL,
      sort_order: 3,
    });
    filesSeeded++;

    await upsertThemeFile(client, themeId, {
      folder_path: 'partials',
      file_name: 'footer.tpl',
      file_kind: 'partial',
      content: FOOTER_TPL,
      sort_order: 4,
    });
    filesSeeded++;

    await upsertThemeFile(client, themeId, {
      folder_path: 'partials',
      file_name: 'notice-card.tpl',
      file_kind: 'partial',
      content: NOTICE_CARD_TPL,
      sort_order: 5,
    });
    filesSeeded++;

    const mainLayoutId = await upsertThemeFile(client, themeId, {
      folder_path: 'layouts',
      file_name: 'main.tpl',
      file_kind: 'layout',
      content: MAIN_LAYOUT_TPL,
      sort_order: 6,
    });
    filesSeeded++;

    await upsertThemeFile(client, themeId, {
      folder_path: 'pages',
      file_name: 'home.tpl',
      file_kind: 'page',
      route_path: '/',
      layout_file_id: mainLayoutId,
      data_bindings: [
        { as: 'notices', api: '/api/public/notices', filters: { limit: 6, sort: 'desc' }, single: false },
        { as: 'courses', api: '/api/public/courses', filters: { limit: 6, sort: 'desc' }, single: false },
      ],
      content: HOME_PAGE_TPL,
      meta_title: 'Home',
      meta_description: 'Official institutional homepage powered by modular templates.',
      is_homepage: true,
      sort_order: 7,
    });
    filesSeeded++;

    await upsertThemeFile(client, themeId, {
      folder_path: 'pages',
      file_name: 'notices.tpl',
      file_kind: 'page',
      route_path: '/notices',
      layout_file_id: mainLayoutId,
      data_bindings: [
        { as: 'notices', api: '/api/public/notices', filters: { limit: 24, sort: 'desc' }, single: false },
      ],
      content: NOTICES_PAGE_TPL,
      meta_title: 'Notices',
      meta_description: 'Institutional notice board and circulars.',
      is_homepage: false,
      sort_order: 8,
    });
    filesSeeded++;

    await upsertThemeFile(client, themeId, {
      folder_path: 'pages',
      file_name: 'notice-detail.tpl',
      file_kind: 'page',
      route_path: '/notices/[slug]',
      layout_file_id: mainLayoutId,
      data_bindings: [
        { as: 'notice', api: '/api/public/notices', filters: { slug: '{{ params.slug }}', limit: 1 }, single: true },
      ],
      content: NOTICE_DETAIL_PAGE_TPL,
      meta_title: 'Notice Circular',
      meta_description: 'View full notice details and attachments.',
      is_homepage: false,
      sort_order: 9,
    });
    filesSeeded++;

    await upsertThemeFile(client, themeId, {
      folder_path: 'pages',
      file_name: 'courses.tpl',
      file_kind: 'page',
      route_path: '/courses',
      layout_file_id: mainLayoutId,
      data_bindings: [
        { as: 'courses', api: '/api/public/courses', filters: { limit: 24, sort: 'desc' }, single: false },
      ],
      content: COURSES_PAGE_TPL,
      meta_title: 'Courses',
      meta_description: 'Browse academic courses and online programs.',
      is_homepage: false,
      sort_order: 10,
    });
    filesSeeded++;

    await client.query('COMMIT');
    console.log(`✅ Modular starter theme seeded (theme_id=${themeId}, ${filesSeeded} files)`);
    return { theme_id: themeId, files_seeded: filesSeeded };
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Modular starter theme seed error:', err);
    throw err;
  } finally {
    client.release();
  }
}

const isMain =
  (typeof require !== 'undefined' && require.main === module) ||
  (typeof process !== 'undefined' &&
    Boolean(process.argv[1]) &&
    path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url)));

if (isMain) {
  seedModularThemes()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Modular theme seed failed:', err);
      process.exit(1);
    })
    .finally(() => {
      pool.end();
    });
}
