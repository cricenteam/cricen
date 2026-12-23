import { pool } from './db.ts';

interface SeedPageSpec {
  title: string;
  slug: string;
  page_type: string;
  is_homepage: boolean;
  meta_title: string;
  meta_description: string;
  puck_data: Record<string, any>;
}

interface SeedThemeSpec {
  name: string;
  slug: string;
  category: string;
  description: string;
  is_default: boolean;
  is_featured: boolean;
  design_tokens: Record<string, any>;
  navbar_data: Record<string, any>;
  footer_data: Record<string, any>;
  sidebar_data: Record<string, any>;
  card_styles: Record<string, any>;
  pages: SeedPageSpec[];
}

function buildNavbarData(prefix: string, variant: 'classic' | 'centered' | 'compact') {
  return {
    root: { props: {} },
    content: [
      {
        type: 'NavbarHeaderBlock',
        props: {
          id: `${prefix}-navbar-main`,
          variant,
          sticky: true,
          topSlot: [
            {
              type: 'NavbarAnnouncementBlock',
              props: {
                id: `${prefix}-nav-ann`,
                bgColor: 'var(--primary-dark)',
                textColor: '#ffffff',
                content: [
                  {
                    type: 'TailwindTextBlock',
                    props: {
                      id: `${prefix}-nav-ann-txt`,
                      text: 'Admissions Open — Explore Programs & Circulars Online',
                      fontSizeClass: 'text-xs',
                      fontWeightClass: 'font-medium',
                      textColor: '#ffffff',
                      paddingClass: 'p-0',
                      widthSpanClass: 'w-auto',
                    },
                  },
                ],
              },
            },
          ],
          leftSlot: [
            {
              type: 'NavbarBrandElement',
              props: { id: `${prefix}-nav-brand`, customName: '', showLogo: true, showName: true },
            },
          ],
          centerSlot: [],
          rightSlot: [
            { type: 'NavbarThemeToggleElement', props: { id: `${prefix}-nav-theme` } },
            {
              type: 'TailwindButton',
              props: {
                id: `${prefix}-nav-portal`,
                label: 'Portal',
                href: '/auth/access',
                variant: 'outline-light',
                size: 'sm',
                tailwindClasses: 'hidden md:inline-flex',
              },
            },
            {
              type: 'TailwindButton',
              props: {
                id: `${prefix}-nav-apply`,
                label: 'Apply Online',
                href: '/admission/apply',
                variant: 'secondary',
                size: 'sm',
              },
            },
            { type: 'NavbarMobileMenuButtonElement', props: { id: `${prefix}-nav-mob`, alwaysShow: false } },
          ],
          bottomSlot: [
            { type: 'NavbarLinkItemElement', props: { id: `${prefix}-ln-home`, label: 'Home', href: '/', group: 'none' } },
            { type: 'NavbarLinkItemElement', props: { id: `${prefix}-ln-about`, label: 'About', href: '/about', group: 'about' } },
            { type: 'NavbarLinkItemElement', props: { id: `${prefix}-ln-courses`, label: 'Courses', href: '/courses', group: 'none' } },
            { type: 'NavbarLinkItemElement', props: { id: `${prefix}-ln-notices`, label: 'Notices', href: '/notices', group: 'none' } },
            { type: 'NavbarLinkItemElement', props: { id: `${prefix}-ln-adm`, label: 'Admissions', href: '/admission', group: 'none' } },
            { type: 'NavbarLinkItemElement', props: { id: `${prefix}-ln-contact`, label: 'Contact', href: '/contact', group: 'none' } },
          ],
        },
      },
    ],
    zones: {},
  };
}

function buildFooterData(prefix: string, variant: 'multi-column' | 'minimal' | 'centered' = 'multi-column') {
  return {
    root: { props: {} },
    content: [
      {
        type: 'FooterLayoutBlock',
        props: {
          id: `${prefix}-footer-main`,
          variant,
          bgColor: '',
          textColor: '#ffffff',
          topSlot: [],
          mainSlot: [
            {
              type: 'FooterBrandElement',
              props: {
                id: `${prefix}-ft-brand`,
                brandName: '',
                tagline: 'Empowering learners with structured academics, modern classrooms, and verified outcomes.',
                showAddress: true,
                showPhone: true,
                showEmail: true,
                widthSpanClass: 'lg:col-span-2',
              },
            },
            {
              type: 'FooterLinkColumnElement',
              props: {
                id: `${prefix}-ft-col-1`,
                heading: 'Academics',
                linksText: 'About|/about\nCourses|/courses\nFaculty|/teachers\nNotices|/notices',
              },
            },
            {
              type: 'FooterLinkColumnElement',
              props: {
                id: `${prefix}-ft-col-2`,
                heading: 'Admissions',
                linksText: 'Apply Online|/admission/apply\nCirculars|/admission\nResults|/results\nContact|/contact',
              },
            },
            {
              type: 'FooterLinkColumnElement',
              props: {
                id: `${prefix}-ft-col-3`,
                heading: 'Campus Portal',
                linksText: 'Events|/events\nNews|/news\nStudent Portal|/auth/student\nPay Fees|/pay',
              },
            },
          ],
          bottomSlot: [
            {
              type: 'TailwindTextBlock',
              props: {
                id: `${prefix}-ft-copy`,
                text: '© Institutional Campus Portal. All rights reserved.',
                fontSizeClass: 'text-xs',
                textColor: '#ffffff',
                paddingClass: 'p-0',
                widthSpanClass: 'w-auto',
                selfAlignClass: 'mr-auto',
              },
            },
          ],
        },
      },
    ],
    zones: {},
  };
}

function buildSidebarData(prefix: string) {
  return {
    root: { props: {} },
    content: [
      {
        type: 'SidebarDrawerBlock',
        props: {
          id: `${prefix}-sidebar`,
          headerSlot: [{ type: 'SidebarHeaderElement', props: { id: `${prefix}-sb-hdr`, subtitle: 'Navigation Menu' } }],
          linksSlot: [
            {
              type: 'SidebarLinkGroupElement',
              props: {
                id: `${prefix}-sb-grp`,
                heading: 'Explore',
                linksText: 'Home|/\nAbout|/about\nNotices|/notices\nCourses|/courses\nAdmissions|/admission\nContact|/contact',
              },
            },
          ],
          footerSlot: [{ type: 'SidebarPortalFooterElement', props: { id: `${prefix}-sb-ftr`, showPortals: true } }],
        },
      },
    ],
    zones: {},
  };
}

function buildAboutPage(prefix: string, themeTitle: string): SeedPageSpec {
  return {
    title: 'About Institution',
    slug: 'about',
    page_type: 'about',
    is_homepage: false,
    meta_title: `About Us | ${themeTitle}`,
    meta_description: 'Institutional mission, academic heritage, leadership, and campus infrastructure.',
    puck_data: {
      root: { props: { title: 'About Institution' } },
      content: [
        {
          type: 'RichTextSectionBlock',
          props: {
            id: `${prefix}-about-intro`,
            eyebrow: 'Institutional Profile',
            heading: 'Our Mission, Heritage & Academic Standards',
            content:
              'Dedicated to disciplined scholarship, ethical leadership, and inclusive education powered by modern digital learning tools.',
            alignment: 'left',
          },
        },
        {
          type: 'FeatureHighlightsBlock',
          props: {
            id: `${prefix}-about-features`,
            eyebrow: 'Why Choose Us',
            heading: 'Pillars of Academic Excellence',
            description: 'Core commitments guiding students and faculty every semester.',
            columnsDesktop: 3,
          },
        },
      ],
      zones: {},
    },
  };
}

function buildNoticesPage(prefix: string, noticesLimit = 6): SeedPageSpec {
  return {
    title: 'Notice Board',
    slug: 'notices',
    page_type: 'notices',
    is_homepage: false,
    meta_title: 'Official Notices & Circulars',
    meta_description: 'Browse official academic announcements, routines, and examination circulars.',
    puck_data: {
      root: { props: { title: 'Notice Board' } },
      content: [
        {
          type: 'DynamicNoticesBlock',
          props: {
            id: `${prefix}-notices-page-grid`,
            eyebrow: 'Official Bulletin',
            heading: 'All Notices & Administrative Circulars',
            subheading: 'Published directives from the registrar and academic offices.',
            layout: 'grid',
            limit: noticesLimit,
            sort: 'desc',
            columnsDesktop: 3,
            showViewAll: false,
          },
        },
      ],
      zones: {},
    },
  };
}

function buildCoursesPage(prefix: string, coursesLimit = 12): SeedPageSpec {
  return {
    title: 'Courses & Programs',
    slug: 'courses',
    page_type: 'courses',
    is_homepage: false,
    meta_title: 'Academic Courses & Training Programs',
    meta_description: 'Explore structured courses, syllabi, instructors, and enrollment seats.',
    puck_data: {
      root: { props: { title: 'Courses & Programs' } },
      content: [
        {
          type: 'DynamicCoursesBlock',
          props: {
            id: `${prefix}-courses-page-grid`,
            eyebrow: 'Course Catalog',
            heading: 'Available Academic Courses & Cohorts',
            subheading: 'Enroll in structured programs taught by experienced instructors.',
            layout: 'grid',
            limit: coursesLimit,
            sort: 'desc',
            columnsDesktop: 3,
            showPrice: true,
            showEnrollButton: true,
            showViewAll: false,
          },
        },
      ],
      zones: {},
    },
  };
}

function buildContactPage(prefix: string): SeedPageSpec {
  return {
    title: 'Contact Campus',
    slug: 'contact',
    page_type: 'contact',
    is_homepage: false,
    meta_title: 'Contact & Admissions Desk',
    meta_description: 'Campus address, administrative telephone numbers, email support, and office hours.',
    puck_data: {
      root: { props: { title: 'Contact Campus' } },
      content: [
        {
          type: 'ContactStripBlock',
          props: {
            id: `${prefix}-contact-strip`,
            eyebrow: 'Admissions & Registrar Support',
            heading: 'Get in Touch With Our Campus Office',
          },
        },
        {
          type: 'AdmissionCtaBlock',
          props: {
            id: `${prefix}-contact-adm-cta`,
            styleVariant: 'banner',
            hideWhenClosed: false,
            headline: 'Need Admission Guidance?',
            subtext: 'Submit your online application or download the latest circular directly.',
            buttonLabel: 'Apply Online',
          },
        },
      ],
      zones: {},
    },
  };
}

const STARTER_THEMES: SeedThemeSpec[] = [
  {
    name: 'Campus Classic',
    slug: 'campus-classic',
    category: 'School & College',
    description:
      'Royal blue and navy academic theme featuring a breaking-notice ticker, live admission banner, and multi-column campus layout.',
    is_default: true,
    is_featured: true,
    design_tokens: {
      primaryColor: '#1e3a8a',
      secondaryColor: '#0f172a',
      accentColor: '#f59e0b',
      backgroundColor: '#f8fafc',
      surfaceColor: '#ffffff',
      textColor: '#0f172a',
      mutedTextColor: '#475569',
      borderColor: '#e2e8f0',
      headingFont: 'Inter',
      bodyFont: 'Inter',
      borderRadius: '14px',
      buttonRadius: '10px',
    },
    navbar_data: buildNavbarData('cc', 'classic'),
    footer_data: buildFooterData('cc', 'multi-column'),
    sidebar_data: buildSidebarData('cc'),
    card_styles: {
      variant: 'bordered',
      borderRadius: '14px',
      shadow: 'sm',
      padding: 'normal',
      hoverEffect: 'border',
      showImages: true,
      showMeta: true,
    },
    pages: [
      {
        title: 'Home',
        slug: 'home',
        page_type: 'home',
        is_homepage: true,
        meta_title: 'Home | Campus Classic Portal',
        meta_description: 'Official school & college portal with instant notices, admissions, and academic programs.',
        puck_data: {
          root: { props: { title: 'Home' } },
          content: [
            {
              type: 'DynamicNoticesBlock',
              props: {
                id: 'cc-home-notice-ticker',
                layout: 'ticker',
                limit: 1,
                sort: 'desc',
                showViewAll: false,
              },
            },
            {
              type: 'HeroCampusBlock',
              props: {
                id: 'cc-home-hero',
                headline: '{{schoolName}}',
                subheadline: 'Excellence in secondary & higher secondary education with connected digital portals.',
                alignment: 'left',
                bgStyle: 'gradient',
              },
            },
            {
              type: 'AdmissionCtaBlock',
              props: {
                id: 'cc-home-adm-banner',
                styleVariant: 'banner',
                hideWhenClosed: false,
                headline: 'Admissions Open for the New Academic Session',
                subtext: 'Review eligibility criteria, circular deadlines, and submit applications online.',
                buttonLabel: 'Apply for Admission',
              },
            },
            {
              type: 'DynamicNoticesBlock',
              props: {
                id: 'cc-home-notices-grid',
                layout: 'grid',
                limit: 6,
                sort: 'desc',
                columnsDesktop: 3,
              },
            },
            {
              type: 'DynamicCoursesBlock',
              props: {
                id: 'cc-home-courses',
                layout: 'grid',
                limit: 3,
                sort: 'desc',
                columnsDesktop: 3,
                showPrice: true,
                showEnrollButton: true,
              },
            },
          ],
          zones: {},
        },
      },
      buildAboutPage('cc', 'Campus Classic'),
      buildNoticesPage('cc', 6),
      buildCoursesPage('cc', 12),
      buildContactPage('cc'),
    ],
  },
  {
    name: 'Academy Modern',
    slug: 'academy-modern',
    category: 'Coaching & LMS',
    description:
      'High-contrast emerald and gold coaching theme with centered navigation, course catalog focus, and conversion admission CTA.',
    is_default: false,
    is_featured: true,
    design_tokens: {
      primaryColor: '#0f766e',
      secondaryColor: '#0f172a',
      accentColor: '#eab308',
      backgroundColor: '#f8fafc',
      surfaceColor: '#ffffff',
      textColor: '#0f172a',
      mutedTextColor: '#475569',
      borderColor: '#cbd5e1',
      headingFont: 'Plus Jakarta Sans',
      bodyFont: 'Inter',
      borderRadius: '18px',
      buttonRadius: '12px',
    },
    navbar_data: buildNavbarData('am', 'centered'),
    footer_data: buildFooterData('am', 'multi-column'),
    sidebar_data: buildSidebarData('am'),
    card_styles: {
      variant: 'elevated',
      borderRadius: '16px',
      shadow: 'md',
      padding: 'normal',
      hoverEffect: 'lift',
      showImages: true,
      showMeta: true,
    },
    pages: [
      {
        title: 'Home',
        slug: 'home',
        page_type: 'home',
        is_homepage: true,
        meta_title: 'Home | Academy Modern LMS',
        meta_description: 'Structured courses, instructor mentorship, and online admissions for coaching & academies.',
        puck_data: {
          root: { props: { title: 'Home' } },
          content: [
            {
              type: 'HeroCampusBlock',
              props: {
                id: 'am-home-hero',
                headline: 'Master Every Subject at {{schoolName}}',
                subheadline: 'Guided live cohorts, recorded lectures, mock tests, and personalized progress analytics.',
                alignment: 'center',
                bgStyle: 'primary',
              },
            },
            {
              type: 'DynamicCoursesBlock',
              props: {
                id: 'am-home-course-grid',
                layout: 'grid',
                limit: 6,
                sort: 'desc',
                columnsDesktop: 3,
                showPrice: true,
                showEnrollButton: true,
              },
            },
            {
              type: 'AdmissionCtaBlock',
              props: {
                id: 'am-home-adm-card',
                styleVariant: 'card',
                hideWhenClosed: false,
                headline: 'Reserve Your Seat in Upcoming Batches',
                subtext: 'Fast online enrollment, digital admit cards, and instant confirmation.',
                buttonLabel: 'Enroll Now',
              },
            },
            {
              type: 'DynamicNoticesBlock',
              props: {
                id: 'am-home-notices',
                layout: 'list',
                limit: 4,
                sort: 'desc',
                columnsDesktop: 2,
              },
            },
          ],
          zones: {},
        },
      },
      buildAboutPage('am', 'Academy Modern'),
      buildNoticesPage('am', 8),
      buildCoursesPage('am', 18),
      buildContactPage('am'),
    ],
  },
  {
    name: 'University Heritage',
    slug: 'university-heritage',
    category: 'Higher Ed',
    description:
      'Editorial serif heading university theme with multi-column footer, split admissions spotlight, and events & campus news showcase.',
    is_default: false,
    is_featured: true,
    design_tokens: {
      primaryColor: '#7c2d12',
      secondaryColor: '#1c1917',
      accentColor: '#d97706',
      backgroundColor: '#fafaf9',
      surfaceColor: '#ffffff',
      textColor: '#1c1917',
      mutedTextColor: '#57534e',
      borderColor: '#e7e5e4',
      headingFont: 'Playfair Display',
      bodyFont: 'Inter',
      borderRadius: '10px',
      buttonRadius: '8px',
    },
    navbar_data: buildNavbarData('uh', 'classic'),
    footer_data: buildFooterData('uh', 'multi-column'),
    sidebar_data: buildSidebarData('uh'),
    card_styles: {
      variant: 'editorial',
      borderRadius: '10px',
      shadow: 'sm',
      padding: 'spacious',
      hoverEffect: 'border',
      showImages: true,
      showMeta: true,
    },
    pages: [
      {
        title: 'Home',
        slug: 'home',
        page_type: 'home',
        is_homepage: true,
        meta_title: 'Home | University Heritage',
        meta_description: 'Higher education research, academic programs, symposium events, and campus news.',
        puck_data: {
          root: { props: { title: 'Home' } },
          content: [
            {
              type: 'HeroCampusBlock',
              props: {
                id: 'uh-home-hero',
                headline: 'Advancing Knowledge at {{schoolName}}',
                subheadline: 'Undergraduate, graduate, and interdisciplinary programs shaped by distinguished faculty.',
                alignment: 'left',
                bgStyle: 'gradient',
              },
            },
            {
              type: 'AdmissionCtaBlock',
              props: {
                id: 'uh-home-adm-split',
                styleVariant: 'split',
                hideWhenClosed: false,
                headline: 'Fall & Spring University Admissions',
                subtext: 'Explore merit scholarships, entrance schedules, and departmental admission circulars.',
                buttonLabel: 'Start Application',
              },
            },
            {
              type: 'DynamicEventsBlock',
              props: {
                id: 'uh-home-events',
                layout: 'grid',
                limit: 4,
                sort: 'desc',
                columnsDesktop: 2,
              },
            },
            {
              type: 'DynamicNewsBlock',
              props: {
                id: 'uh-home-news',
                layout: 'grid',
                limit: 4,
                sort: 'desc',
                columnsDesktop: 2,
              },
            },
            {
              type: 'DynamicTeachersBlock',
              props: {
                id: 'uh-home-faculty',
                layout: 'grid',
                limit: 4,
                sort: 'asc',
                columnsDesktop: 4,
              },
            },
          ],
          zones: {},
        },
      },
      buildAboutPage('uh', 'University Heritage'),
      buildNoticesPage('uh', 8),
      buildCoursesPage('uh', 12),
      buildContactPage('uh'),
    ],
  },
];

export async function seedThemes(): Promise<{
  themes_seeded: number;
  pages_seeded: number;
}> {
  console.log('\n[3/4] Seeding starter themes (website_themes & themes_pages)...');
  const client = await pool.connect();
  let themesSeeded = 0;
  let pagesSeeded = 0;

  try {
    const existingDefaultRes = await client.query(
      `SELECT id, slug FROM website_themes WHERE is_default = TRUE LIMIT 1`
    );
    const hasExistingDefault = existingDefaultRes.rows.length > 0;
    const defaultSlug = hasExistingDefault ? existingDefaultRes.rows[0].slug : null;

    for (const theme of STARTER_THEMES) {
      await client.query('BEGIN');
      try {
        const shouldBeDefault = hasExistingDefault
          ? defaultSlug === theme.slug
          : theme.is_default;

        const themeRes = await client.query(
          `INSERT INTO website_themes (
             name, slug, category, description,
             status, is_published, is_active, is_featured, is_default,
             published_at, design_tokens, navbar_data, footer_data, sidebar_data, card_styles
           ) VALUES (
             $1, $2, $3, $4,
             'published', TRUE, TRUE, $5, $6,
             CURRENT_TIMESTAMP, $7::jsonb, $8::jsonb, $9::jsonb, $10::jsonb, $11::jsonb
           )
           ON CONFLICT (slug) DO UPDATE SET
             name = EXCLUDED.name,
             category = EXCLUDED.category,
             description = EXCLUDED.description,
             status = 'published',
             is_published = TRUE,
             is_active = TRUE,
             is_featured = EXCLUDED.is_featured,
             design_tokens = EXCLUDED.design_tokens,
             navbar_data = EXCLUDED.navbar_data,
             footer_data = EXCLUDED.footer_data,
             sidebar_data = EXCLUDED.sidebar_data,
             card_styles = EXCLUDED.card_styles,
             updated_at = CURRENT_TIMESTAMP
           RETURNING id`,
          [
            theme.name,
            theme.slug,
            theme.category,
            theme.description,
            theme.is_featured,
            shouldBeDefault,
            JSON.stringify(theme.design_tokens),
            JSON.stringify(theme.navbar_data),
            JSON.stringify(theme.footer_data),
            JSON.stringify(theme.sidebar_data),
            JSON.stringify(theme.card_styles),
          ]
        );

        const themeId = Number(themeRes.rows[0].id);
        themesSeeded++;

        for (let idx = 0; idx < theme.pages.length; idx++) {
          const pg = theme.pages[idx];
          await client.query(
            `INSERT INTO themes_pages (
               theme_id, title, slug, page_type, puck_data,
               meta_title, meta_description, is_homepage, is_published, sort_order
             ) VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, TRUE, $9)
             ON CONFLICT (theme_id, slug) DO UPDATE SET
               title = EXCLUDED.title,
               page_type = EXCLUDED.page_type,
               puck_data = EXCLUDED.puck_data,
               meta_title = EXCLUDED.meta_title,
               meta_description = EXCLUDED.meta_description,
               is_homepage = EXCLUDED.is_homepage,
               is_published = TRUE,
               sort_order = EXCLUDED.sort_order,
               updated_at = CURRENT_TIMESTAMP`,
            [
              themeId,
              pg.title,
              pg.slug,
              pg.page_type,
              JSON.stringify(pg.puck_data),
              pg.meta_title,
              pg.meta_description,
              pg.is_homepage,
              idx,
            ]
          );
          pagesSeeded++;
        }

        await client.query('COMMIT');
        console.log(`      - Theme seeded: ${theme.name} (${theme.slug}) with ${theme.pages.length} pages`);
      } catch (innerErr) {
        await client.query('ROLLBACK');
        throw innerErr;
      }
    }

    const commEmailSeeds = [
      {
        name: 'Academic Clean',
        slug: 'academic-clean',
        category: 'academic',
        description: 'Clean single-column institutional email layout with top brand bar and readable typography.',
        primary_color: '#2457E8',
        accent_color: '#16B9F5',
        header_logo_position: 'left',
        footer_text: 'This message was sent from the official campus communications portal.',
        is_default: true,
        html_template: `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /></head><body style="margin:0;padding:24px;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;"><tr><td style="padding:20px 28px;background-color:{{primary_color}};color:#ffffff;"><div style="font-size:16px;font-weight:700;">{{institution_name}}</div><div style="font-size:12px;opacity:0.9;margin-top:2px;">{{header}}</div></td></tr><tr><td style="padding:28px;font-size:14px;line-height:1.65;color:#1e293b;"><h2 style="margin:0 0 12px 0;font-size:18px;font-weight:700;color:#0f172a;">{{title}}</h2><p style="margin:0 0 14px 0;color:#475569;">Hello {{recipient_name}},</p><div>{{body}}</div>{{action_button}}</td></tr><tr><td style="padding:16px 28px;background-color:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;">{{footer}}</td></tr></table></body></html>`,
        text_template: '[{{institution_name}}] {{title}}\n\nHello {{recipient_name}},\n\n{{body}}\n\n{{footer}}',
      },
      {
        name: 'Royal Heritage',
        slug: 'royal-heritage',
        category: 'official',
        audience_scope: 'all',
        description: 'Formal circular and exam notice email theme with navy header and gold accent rule.',
        primary_color: '#101B3F',
        accent_color: '#D97706',
        header_logo_position: 'center',
        footer_text: 'Official Electronic Correspondence — Please retain for your academic records.',
        is_default: false,
        html_template: `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /></head><body style="margin:0;padding:24px;background-color:#f1f5f9;font-family:Georgia,'Times New Roman',serif;color:#0f172a;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:620px;margin:0 auto;background:#ffffff;border:1px solid #cbd5e1;border-top:5px solid {{accent_color}};border-radius:8px;overflow:hidden;"><tr><td style="padding:24px 32px;background-color:{{primary_color}};color:#ffffff;text-align:center;"><div style="font-size:19px;font-weight:700;">{{institution_name}}</div><div style="font-size:12px;color:#cbd5e1;margin-top:4px;font-family:sans-serif;">{{header}}</div></td></tr><tr><td style="padding:30px 32px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:14px;line-height:1.7;color:#1e293b;"><h2 style="margin:0 0 14px 0;font-size:20px;font-weight:700;color:#0f172a;">{{title}}</h2><p style="margin:0 0 14px 0;">Dear {{recipient_name}},</p><div>{{body}}</div>{{action_button}}</td></tr><tr><td style="padding:16px 32px;background-color:#f8fafc;border-top:1px solid #e2e8f0;font-family:sans-serif;font-size:12px;color:#64748b;text-align:center;">{{footer}}</td></tr></table></body></html>`,
        text_template: 'OFFICIAL NOTIFICATION - {{institution_name}}\n{{title}}\n\nDear {{recipient_name}},\n\n{{body}}\n\n{{footer}}',
      },
      {
        name: 'Creator Workspace Update',
        slug: 'creator-workspace-update',
        category: 'newsletter',
        audience_scope: 'creators',
        description: 'Tailored email broadcast layout for SaaS workspace owners and institution creators.',
        primary_color: '#1E293B',
        accent_color: '#2563EB',
        header_logo_position: 'left',
        footer_text: 'Sent by Cricen Platform Team to workspace creators.',
        is_default: false,
        html_template: `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /></head><body style="margin:0;padding:20px;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;"><tr><td style="padding:20px 28px;background-color:{{primary_color}};color:#ffffff;"><strong style="font-size:16px;">{{institution_name}} &mdash; Creator Dispatch</strong></td></tr><tr><td style="padding:26px 28px;font-size:14px;line-height:1.65;color:#1e293b;"><h2 style="margin:0 0 12px 0;font-size:18px;color:#0f172a;">{{title}}</h2><p style="margin:0 0 12px 0;">Hello {{recipient_name}},</p><div>{{body}}</div>{{action_button}}</td></tr><tr><td style="padding:14px 28px;background-color:#f1f5f9;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;">{{footer}}</td></tr></table></body></html>`,
        text_template: '[CREATOR DISPATCH - {{institution_name}}] {{title}}\n\nHello {{recipient_name}},\n\n{{body}}\n\n{{footer}}',
      },
      {
        name: 'Subscriber Digest Bulletin',
        slug: 'subscriber-digest-bulletin',
        category: 'newsletter',
        audience_scope: 'subscribers',
        description: 'Clean multi-section newsletter template for SaaS subscribers and community followers.',
        primary_color: '#101B3F',
        accent_color: '#16B9F5',
        header_logo_position: 'center',
        footer_text: 'You are receiving this bulletin as a subscribed member.',
        is_default: false,
        html_template: `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /></head><body style="margin:0;padding:24px;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #cbd5e1;border-top:4px solid {{accent_color}};border-radius:8px;overflow:hidden;"><tr><td style="padding:22px 28px;background-color:{{primary_color}};color:#ffffff;text-align:center;"><strong style="font-size:17px;">{{institution_name}} Digest</strong></td></tr><tr><td style="padding:26px 28px;font-size:14px;line-height:1.65;color:#334155;"><h2 style="margin:0 0 12px 0;font-size:18px;color:#0f172a;">{{title}}</h2><p style="margin:0 0 12px 0;">Hi {{recipient_name}},</p><div>{{body}}</div>{{action_button}}</td></tr><tr><td style="padding:14px 28px;background-color:#f8fafc;border-top:1px solid #e2e8f0;font-size:11px;color:#64748b;text-align:center;">{{footer}}</td></tr></table></body></html>`,
        text_template: '[SUBSCRIBER DIGEST - {{institution_name}}] {{title}}\n\n{{body}}\n\n{{footer}}',
      },
      {
        name: 'Compact Alert Slate',
        slug: 'compact-alert-slate',
        category: 'alert',
        audience_scope: 'all',
        description: 'High-contrast compact notification card for instant OTPs, admission confirmations, and fee receipts.',
        primary_color: '#0F172A',
        accent_color: '#10B981',
        header_logo_position: 'left',
        footer_text: 'Automated campus system alert. Do not share sensitive codes.',
        is_default: false,
        html_template: `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /></head><body style="margin:0;padding:20px;background-color:#ffffff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:540px;margin:0 auto;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;"><tr><td style="padding:16px 22px;border-bottom:1px solid #e2e8f0;background-color:#f8fafc;"><strong style="font-size:14px;color:{{primary_color}};">{{institution_name}}</strong></td></tr><tr><td style="padding:22px;font-size:14px;line-height:1.6;color:#334155;"><div style="font-size:16px;font-weight:700;color:#0f172a;margin-bottom:10px;">{{title}}</div><p style="margin:0 0 12px 0;">Hi {{recipient_name}},</p><div>{{body}}</div>{{action_button}}</td></tr><tr><td style="padding:12px 22px;border-top:1px solid #e2e8f0;font-size:11px;color:#64748b;">{{footer}}</td></tr></table></body></html>`,
        text_template: '[{{institution_name}}] {{title}} - {{body}}',
      },
    ];

    for (const et of commEmailSeeds) {
      await client.query(
        `INSERT INTO platform_email_themes (
           name, slug, category, audience_scope, description, html_template, text_template,
           primary_color, accent_color, header_logo_position, footer_text, is_default, is_active
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, TRUE)
         ON CONFLICT (slug) DO NOTHING`,
        [
          et.name,
          et.slug,
          et.category,
          (et as any).audience_scope || 'all',
          et.description,
          et.html_template,
          et.text_template,
          et.primary_color,
          et.accent_color,
          et.header_logo_position,
          et.footer_text,
          et.is_default,
        ]
      );
    }

    const commSmsSeeds = [
      {
        name: 'Institution Standard Header',
        slug: 'sms-institution-standard',
        category: 'general',
        audience_scope: 'all',
        description: 'Prefixes outgoing SMS with your institution short header cleanly for clear caller trust.',
        template_text: '[{{prefix}}] {{message}}',
        max_length: 160,
        sender_header: 'CAMPUS',
        is_default: true,
      },
      {
        name: 'Urgent Exam & Notice Format',
        slug: 'sms-urgent-notice',
        category: 'academic',
        audience_scope: 'all',
        description: 'Highlights urgent academic notices and exam schedules with a formal institution sign-off.',
        template_text: 'NOTICE ({{prefix}}): {{message}} - {{institution_name}}',
        max_length: 160,
        sender_header: 'NOTICE',
        is_default: false,
      },
      {
        name: 'Direct Personal Greeting',
        slug: 'sms-personal-greeting',
        category: 'student',
        audience_scope: 'all',
        description: 'Addresses students or guardians directly before delivering the core alert.',
        template_text: 'Dear {{recipient_name}}, {{message}} [{{prefix}}]',
        max_length: 160,
        sender_header: 'PORTAL',
        is_default: false,
      },
    ];

    for (const st of commSmsSeeds) {
      await client.query(
        `INSERT INTO platform_sms_themes (
           name, slug, category, audience_scope, description, template_text, max_length, sender_header, is_default, is_active
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, TRUE)
         ON CONFLICT (slug) DO NOTHING`,
        [st.name, st.slug, st.category, (st as any).audience_scope || 'all', st.description, st.template_text, st.max_length, st.sender_header, st.is_default]
      );
    }

    return {
      themes_seeded: themesSeeded,
      pages_seeded: pagesSeeded,
    };
  } finally {
    client.release();
  }
}
