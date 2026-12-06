import { pool, query } from './db';
import { buildDefaultThemeCards } from '../src/lib/themes/cardSchemas';

const DEFAULT_THEME_SLUG = 'default-academic-theme';

const DEFAULT_DESIGN_TOKENS = {
  primaryColor: '#1e3a8a',
  secondaryColor: '#0f172a',
  accentColor: '#d97706',
  backgroundColor: '#f8fafc',
  surfaceColor: '#ffffff',
  textColor: '#0f172a',
  mutedTextColor: '#475569',
  borderColor: '#e2e8f0',
  headingFont: 'serif',
  bodyFont: 'sans',
  containerMaxWidth: '1280px',
  borderRadius: '16px',
  buttonRadius: '12px',
  customCss: '',
};

const DEFAULT_CARD_STYLES = {
  variant: 'elevated',
  borderRadius: '16px',
  shadow: 'sm',
  padding: 'normal',
  hoverEffect: 'lift',
  imageAspect: '16/9',
  badgeStyle: 'pill',
  backgroundColor: '',
  borderColor: '',
  accentColor: '',
  showImages: true,
  showMeta: true,
  customCss: '',
};

const DEFAULT_NAVBAR_DATA = {
  root: { props: {} },
  content: [
    {
      type: 'NavbarHeaderBlock',
      props: {
        id: 'default-navbar-1',
        variant: 'classic',
        sticky: true,
        bgColor: '',
        textColor: '#ffffff',
        showAnnouncementBar: false,
        showThemeToggle: false,
        showPortalButtons: false,
        primaryCtaLabel: '',
        navItems: [],
        topSlot: [
          {
            type: 'NavbarAnnouncementBlock',
            props: {
              id: 'def-nav-ann-1',
              message: '',
              ctaText: '',
              ctaHref: '',
              bgColor: 'var(--primary-dark)',
              textColor: '#ffffff',
              content: [
                {
                  type: 'TailwindTextBlock',
                  props: {
                    id: 'def-nav-ann-txt-1',
                    text: 'Admissions Open for Upcoming Academic Session — Apply Online Today',
                    fontSizeClass: 'text-xs',
                    fontWeightClass: 'font-medium',
                    textColor: '#ffffff',
                    paddingClass: 'p-0',
                  },
                },
                {
                  type: 'TailwindButton',
                  props: {
                    id: 'def-nav-ann-btn-1',
                    label: 'Learn More',
                    href: '/admission/apply',
                    variant: 'outline',
                    size: 'sm',
                    tailwindClasses: 'border-white/30 text-white hover:bg-white/15',
                  },
                },
              ],
            },
          },
        ],
        leftSlot: [
          {
            type: 'NavbarBrandElement',
            props: {
              id: 'def-nav-brand-1',
              customName: '',
              showLogo: true,
              showName: true,
            },
          },
        ],
        centerSlot: [],
        rightSlot: [
          {
            type: 'NavbarThemeToggleElement',
            props: {
              id: 'def-nav-theme-1',
            },
          },
          {
            type: 'TailwindButton',
            props: {
              id: 'def-nav-stu-1',
              label: 'Student Portal',
              href: '/auth/student',
              variant: 'outline',
              size: 'sm',
              tailwindClasses: 'hidden md:inline-flex border-white/25 text-white hover:bg-white/10',
            },
          },
          {
            type: 'TailwindButton',
            props: {
              id: 'def-nav-login-1',
              label: 'Login',
              href: '/auth/access',
              variant: 'outline',
              size: 'sm',
              tailwindClasses: 'hidden md:inline-flex bg-white text-slate-900 border-white hover:bg-white/90',
            },
          },
          {
            type: 'TailwindButton',
            props: {
              id: 'def-nav-cta-1',
              label: 'Apply Online',
              href: '/admission/apply',
              variant: 'secondary',
              size: 'sm',
            },
          },
          {
            type: 'NavbarMobileMenuButtonElement',
            props: {
              id: 'def-nav-mob-1',
              alwaysShow: false,
            },
          },
        ],
        bottomSlot: [
          { type: 'NavbarLinkItemElement', props: { id: 'def-nl-home', label: 'Home', href: '/', group: 'none' } },
          { type: 'NavbarLinkItemElement', props: { id: 'def-nl-about', label: 'About', href: '/about', group: 'about' } },
          { type: 'NavbarLinkItemElement', props: { id: 'def-nl-acad', label: 'Academics', href: '/departments', group: 'academic_primary' } },
          { type: 'NavbarLinkItemElement', props: { id: 'def-nl-courses', label: 'Courses', href: '/courses', group: 'none' } },
          { type: 'NavbarLinkItemElement', props: { id: 'def-nl-notices', label: 'Notices', href: '/notices', group: 'none' } },
          { type: 'NavbarLinkItemElement', props: { id: 'def-nl-events', label: 'Events', href: '/events', group: 'none' } },
          { type: 'NavbarLinkItemElement', props: { id: 'def-nl-news', label: 'News', href: '/news', group: 'none' } },
          { type: 'NavbarLinkItemElement', props: { id: 'def-nl-teachers', label: 'Teachers', href: '/teachers', group: 'none' } },
          { type: 'NavbarLinkItemElement', props: { id: 'def-nl-contact', label: 'Contact', href: '/contact', group: 'none' } },
          {
            type: 'TailwindButton',
            props: {
              id: 'def-nav-pay-1',
              label: 'Pay Fees',
              href: '/pay',
              variant: 'outline',
              size: 'sm',
              selfAlignClass: 'ml-auto',
              tailwindClasses: 'border-white/25 text-white hover:bg-white/15',
            },
          },
        ],
      },
    },
  ],
  zones: {},
};

const DEFAULT_FOOTER_DATA = {
  root: { props: {} },
  content: [
    {
      type: 'FooterLayoutBlock',
      props: {
        id: 'default-footer-1',
        variant: 'columns',
        bgColor: '',
        textColor: '#ffffff',
        showSocialBar: false,
        showContactDetails: false,
        tagline: '',
        columns: [],
        copyrightSuffix: '',
        topSlot: [],
        mainSlot: [
          {
            type: 'FooterBrandElement',
            props: {
              id: 'def-ft-brand-1',
              tagline: 'Committed to academic excellence, progressive research, and holistic student development.',
              showAddress: true,
              showPhone: true,
              showEmail: true,
              widthSpanClass: 'lg:col-span-2',
            },
          },
          {
            type: 'FooterLinkColumnElement',
            props: {
              id: 'def-ft-col-1',
              heading: 'Academics',
              linksText: 'Departments|/departments\nCourses|/courses\nFaculty Directory|/teachers\nClass Programs|/classes\nExam Results|/results',
            },
          },
          {
            type: 'FooterLinkColumnElement',
            props: {
              id: 'def-ft-col-2',
              heading: 'Admissions & Fees',
              linksText: 'Admission Circulars|/admission\nApply Online|/admission/apply\nPay Fees Online|/pay\nTuition Schedule|/student-fees\nVerify Student|/verify-student',
            },
          },
          {
            type: 'FooterLinkColumnElement',
            props: {
              id: 'def-ft-col-3',
              heading: 'Campus Life',
              linksText: 'Official Notices|/notices\nUpcoming Events|/events\nCampus News|/news\nClubs & Societies|/clubs\nFacilities & Hostels|/facilities',
            },
          },
        ],
        bottomSlot: [
          {
            type: 'TailwindTextBlock',
            props: {
              id: 'def-ft-copy-1',
              text: '© Campus Institutional Portal. Powered by institutional portal management.',
              fontSizeClass: 'text-xs',
              textColor: '#ffffff',
              paddingClass: 'p-0',
              tailwindClasses: 'opacity-85 mr-auto',
            },
          },
          {
            type: 'TailwindButton',
            props: {
              id: 'def-ft-btn-1',
              label: 'Campus Policies',
              href: '/policies',
              variant: 'outline',
              size: 'sm',
              tailwindClasses: 'border-white/25 text-white hover:bg-white/10',
            },
          },
          {
            type: 'TailwindButton',
            props: {
              id: 'def-ft-btn-2',
              label: 'FAQs',
              href: '/faqs',
              variant: 'outline',
              size: 'sm',
              tailwindClasses: 'border-white/25 text-white hover:bg-white/10',
            },
          },
          {
            type: 'TailwindButton',
            props: {
              id: 'def-ft-btn-3',
              label: 'Contact Office',
              href: '/contact',
              variant: 'outline',
              size: 'sm',
              tailwindClasses: 'border-white/25 text-white hover:bg-white/10',
            },
          },
        ],
      },
    },
  ],
  zones: {},
};

const DEFAULT_SIDEBAR_DATA = {
  root: { props: {} },
  content: [
    {
      type: 'SidebarDrawerBlock',
      props: {
        id: 'default-sidebar-1',
        position: 'right',
        surfaceStyle: 'clean',
        showQuickActions: false,
        showPortalFooter: false,
        sections: [],
        headerSlot: [
          {
            type: 'SidebarHeaderElement',
            props: {
              id: 'def-sb-hdr-1',
              subtitle: 'Navigation Menu',
            },
          },
        ],
        bodySlot: [
          {
            type: 'TailwindActionGroup',
            props: {
              id: 'def-sb-actions-1',
              alignment: 'justify-center',
              gapClass: 'gap-2',
              tailwindClasses: 'p-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40',
              content: [
                {
                  type: 'TailwindButton',
                  props: { id: 'def-sb-pay-1', label: 'Pay Fees', href: '/pay', variant: 'outline', size: 'sm' },
                },
                {
                  type: 'TailwindButton',
                  props: { id: 'def-sb-apply-1', label: 'Apply Online', href: '/admission/apply', variant: 'primary', size: 'sm' },
                },
              ],
            },
          },
          {
            type: 'SidebarLinkGroupElement',
            props: {
              id: 'def-sb-grp-1',
              title: 'Academics',
              linksText: 'Home|/\nAbout Us|/about\nDepartments|/departments\nCourses|/courses\nTeachers|/teachers\nClasses|/classes',
            },
          },
          {
            type: 'SidebarLinkGroupElement',
            props: {
              id: 'def-sb-grp-2',
              title: 'Campus Updates',
              linksText: 'Notices|/notices\nEvents|/events\nNews|/news\nAwards|/awards\nGallery|/gallery',
            },
          },
          {
            type: 'SidebarLinkGroupElement',
            props: {
              id: 'def-sb-grp-3',
              title: 'Admissions & Verify',
              linksText: 'Admission Circulars|/admission\nResults|/results\nVerify ID Card|/verify-id-card\nVerify Student|/verify-student\nContact|/contact',
            },
          },
        ],
        footerSlot: [
          {
            type: 'TailwindActionGroup',
            props: {
              id: 'def-sb-ft-actions-1',
              alignment: 'justify-center',
              gapClass: 'gap-2',
              tailwindClasses: 'p-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40',
              content: [
                {
                  type: 'TailwindButton',
                  props: { id: 'def-sb-ft-stu', label: 'Student', href: '/auth/student', variant: 'outline', size: 'sm' },
                },
                {
                  type: 'TailwindButton',
                  props: { id: 'def-sb-ft-stf', label: 'Staff', href: '/auth/access', variant: 'primary', size: 'sm' },
                },
              ],
            },
          },
        ],
      },
    },
  ],
  zones: {},
};

function makeCollectionPage(opts: {
  idPrefix: string;
  title: string;
  slug: string;
  page_type: string;
  eyebrow: string;
  heading: string;
  description: string;
  sourceKey: string;
  layoutMode?: 'grid' | 'list' | 'table' | 'accordion' | 'timeline' | 'gallery';
  columnsDesktop?: number;
  backLabel?: string;
  backHref?: string;
  linkPrefix?: string;
  linkSlugField?: string;
  metaField?: string;
}) {
  return {
    title: opts.title,
    slug: opts.slug,
    page_type: opts.page_type,
    is_homepage: false,
    meta_title: opts.title,
    meta_description: opts.description,
    puck_data: {
      root: { props: { title: opts.title } },
      content: [
        {
          type: 'DynamicPageHeaderBlock',
          props: {
            id: `${opts.idPrefix}-hdr`,
            backLabel: '',
            backHref: opts.backHref || '/',
            eyebrow: '',
            title: '',
            description: '',
            alignment: 'text-left',
            fontFamilyClass: 'font-serif',
            paddingClass: 'py-10 sm:py-14 px-4 sm:px-6 lg:px-8',
            maxWidthClass: 'max-w-6xl mx-auto',
            tailwindClasses: 'border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60',
            content: [
              ...(opts.backLabel
                ? [{
                    type: 'TailwindButton',
                    props: {
                      id: `${opts.idPrefix}-hdr-back`,
                      label: `← ${opts.backLabel}`,
                      href: opts.backHref || '/',
                      variant: 'outline',
                      size: 'sm',
                    },
                  }]
                : []),
              {
                type: 'TailwindBadgePill',
                props: {
                  id: `${opts.idPrefix}-hdr-badge`,
                  text: opts.eyebrow,
                  variant: 'eyebrow',
                },
              },
              {
                type: 'TailwindHeadingText',
                props: {
                  id: `${opts.idPrefix}-hdr-h1`,
                  tag: 'h1',
                  eyebrow: '',
                  text: opts.heading,
                  fontFamilyClass: 'font-serif',
                  fontSizeClass: 'text-3xl sm:text-4xl',
                  fontWeightClass: 'font-bold',
                  paddingClass: 'p-0',
                  tailwindClasses: 'text-slate-900 dark:text-white tracking-tight',
                },
              },
              {
                type: 'TailwindTextBlock',
                props: {
                  id: `${opts.idPrefix}-hdr-desc`,
                  text: opts.description,
                  fontSizeClass: 'text-sm sm:text-base',
                  paddingClass: 'p-0',
                  tailwindClasses: 'text-slate-600 dark:text-slate-400 max-w-2xl',
                },
              },
            ],
          },
        },
        {
          type: 'DynamicApiCollectionBlock',
          props: {
            id: `${opts.idPrefix}-list`,
            sourceKey: opts.sourceKey,
            eyebrow: '',
            heading: '',
            subheading: '',
            layoutMode: opts.layoutMode || 'grid',
            limit: 24,
            enableSearch: true,
            columnsDesktop: opts.columnsDesktop || 3,
            columnsTablet: 2,
            columnsMobile: 1,
            linkPrefix: opts.linkPrefix,
            linkSlugField: opts.linkSlugField,
            metaField: opts.metaField,
            headerSlot: [],
            footerSlot: [],
            cardRadiusClass: 'rounded-2xl',
            cardShadowClass: 'shadow-xs',
            cardPaddingClass: 'p-5',
            paddingClass: 'py-10 px-4 sm:px-6 lg:px-8',
            maxWidthClass: 'max-w-6xl mx-auto',
          },
        },
      ],
      zones: {},
    },
  };
}

function makeModulePage(idPrefix: string, title: string, slug: string, page_type: string, moduleKey: string) {
  return {
    title,
    slug,
    page_type,
    is_homepage: false,
    meta_title: title,
    meta_description: `${title} portal page.`,
    puck_data: {
      root: { props: { title } },
      content: [
        {
          type: 'CampusModuleBlock',
          props: {
            id: `${idPrefix}-mod`,
            moduleKey,
            customTitle: '',
            customSubtitle: '',
            tailwindClasses: '',
          },
        },
      ],
      zones: {},
    },
  };
}

export function buildDefaultThemePages() {
  const homePage = {
    title: 'Home Page',
    slug: 'home',
    page_type: 'home',
    is_homepage: true,
    meta_title: 'Campus Homepage',
    meta_description: 'Official educational portal homepage with live campus metrics, notices, events, courses, and faculty.',
    puck_data: {
      root: { props: { title: 'Home Page' } },
      content: [
        {
          type: 'HeroCampusBlock',
          props: {
            id: 'def-hero-1',
            badgeText: '',
            headline: '',
            subheadline: '',
            alignment: 'center',
            showLiveStats: false,
            primaryCtaLabel: '',
            secondaryCtaLabel: '',
            tertiaryCtaLabel: '',
            bgStyle: 'gradient',
            paddingY: 'lg',
            content: [
              {
                type: 'TailwindBadgePill',
                props: {
                  id: 'def-hero-badge-1',
                  text: '{{institutionType}}',
                  variant: 'eyebrow',
                  textAlignClass: 'text-center justify-center',
                },
              },
              {
                type: 'TailwindHeadingText',
                props: {
                  id: 'def-hero-h1-1',
                  tag: 'h1',
                  eyebrow: '',
                  text: '{{schoolName}}',
                  fontFamilyClass: 'font-sans',
                  fontSizeClass: 'text-4xl sm:text-5xl lg:text-6xl',
                  fontWeightClass: 'font-bold',
                  textAlignClass: 'text-center',
                  selfAlignClass: 'self-center mx-auto',
                  tailwindClasses: 'tracking-tight max-w-4xl leading-[1.1] text-slate-900 dark:text-white',
                },
              },
              {
                type: 'TailwindTextBlock',
                props: {
                  id: 'def-hero-txt-1',
                  text: 'Committed to academic excellence, mentorship, and progressive student success.',
                  fontSizeClass: 'text-base',
                  textAlignClass: 'text-center',
                  selfAlignClass: 'self-center mx-auto',
                  tailwindClasses: 'max-w-2xl text-slate-600 dark:text-slate-300 leading-relaxed',
                },
              },
              {
                type: 'TailwindActionGroup',
                props: {
                  id: 'def-hero-btns-1',
                  alignment: 'justify-center',
                  gapClass: 'gap-3',
                  tailwindClasses: 'pt-2',
                  content: [
                    { type: 'TailwindButton', props: { id: 'def-hero-btn-1', label: 'Apply for Admission', href: '/admission/apply', variant: 'primary', size: 'lg' } },
                    { type: 'TailwindButton', props: { id: 'def-hero-btn-2', label: 'Student Portal', href: '/auth/student', variant: 'outline', size: 'lg' } },
                    { type: 'TailwindButton', props: { id: 'def-hero-btn-3', label: 'Notice Board', href: '/notices', variant: 'outline', size: 'lg' } },
                  ],
                },
              },
              {
                type: 'TailwindDividerLine',
                props: {
                  id: 'def-hero-div-1',
                  lineStyle: 'border-solid',
                  lineThickness: 'border-t-2',
                  lineWidthClass: 'w-24',
                  lineTone: 'border-primary/40 dark:border-primary-light/40',
                  selfAlignClass: 'self-center mx-auto',
                  paddingClass: 'py-2',
                },
              },
              {
                type: 'TailwindFlexGridBox',
                props: {
                  id: 'def-hero-stats-grid',
                  columnsDesktop: 3,
                  columnsTablet: 3,
                  columnsMobile: 1,
                  gapClass: 'gap-4',
                  maxWidthClass: 'max-w-4xl mx-auto',
                  paddingClass: 'pt-4 px-0',
                  col_0: [
                    { type: 'TailwindLiveStatCard', props: { id: 'def-stat-1', metricKey: 'totalStudents', label: 'Enrolled Students', customValue: '1,240', subtitle: 'Active Academic Cohort' } },
                  ],
                  col_1: [
                    { type: 'TailwindLiveStatCard', props: { id: 'def-stat-2', metricKey: 'totalTeachers', label: 'Faculty Members', customValue: '68', subtitle: 'Dedicated Instructors' } },
                  ],
                  col_2: [
                    { type: 'TailwindLiveStatCard', props: { id: 'def-stat-3', metricKey: 'totalClasses', label: 'Class Programs', customValue: '24', subtitle: 'Academic Curriculums' } },
                  ],
                },
              },
            ],
          },
        },
        {
          type: 'FeatureHighlightsBlock',
          props: {
            id: 'def-features-1',
            eyebrow: '',
            heading: '',
            description: '',
            cards: [],
            headerSlot: [
              { type: 'TailwindBadgePill', props: { id: 'def-feat-badge', text: 'Academic Pillars', variant: 'eyebrow', textAlignClass: 'text-center justify-center' } },
              { type: 'TailwindHeadingText', props: { id: 'def-feat-h2', tag: 'h2', eyebrow: '', text: 'Why Families Choose Our Campus', fontFamilyClass: 'font-sans', fontSizeClass: 'text-2xl sm:text-3xl', fontWeightClass: 'font-semibold', textAlignClass: 'text-center', selfAlignClass: 'self-center mx-auto', tailwindClasses: 'text-slate-900 dark:text-white tracking-tight' } },
              { type: 'TailwindTextBlock', props: { id: 'def-feat-desc', text: 'Structured programs built for modern academic excellence and holistic student growth.', textAlignClass: 'text-center', selfAlignClass: 'self-center mx-auto', tailwindClasses: 'max-w-2xl text-slate-600 dark:text-slate-400 leading-relaxed' } },
            ],
            contentSlot: [
              {
                type: 'TailwindFlexGridBox',
                props: {
                  id: 'def-feat-grid',
                  columnsDesktop: 3,
                  columnsTablet: 2,
                  columnsMobile: 1,
                  gapClass: 'gap-5',
                  maxWidthClass: 'max-w-6xl mx-auto',
                  paddingClass: 'p-0',
                  col_0: [
                    {
                      type: 'TailwindCardBox',
                      props: {
                        id: 'def-feat-card-1',
                        paddingClass: 'p-6',
                        tailwindClasses: 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700/80',
                        content: [
                          { type: 'TailwindBadgePill', props: { id: 'def-fc1-b', text: '01 • Curriculum', variant: 'eyebrow' } },
                          { type: 'TailwindHeadingText', props: { id: 'def-fc1-h', tag: 'h3', eyebrow: '', text: 'Structured Curriculum', fontFamilyClass: 'font-sans', fontSizeClass: 'text-base', fontWeightClass: 'font-semibold', paddingClass: 'p-0', tailwindClasses: 'text-slate-900 dark:text-white' } },
                          { type: 'TailwindTextBlock', props: { id: 'def-fc1-t', text: 'Modern syllabus aligned with national and international standards.', paddingClass: 'p-0' } },
                        ],
                      },
                    },
                  ],
                  col_1: [
                    {
                      type: 'TailwindCardBox',
                      props: {
                        id: 'def-feat-card-2',
                        paddingClass: 'p-6',
                        tailwindClasses: 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700/80',
                        content: [
                          { type: 'TailwindBadgePill', props: { id: 'def-fc2-b', text: '02 • Portal', variant: 'eyebrow' } },
                          { type: 'TailwindHeadingText', props: { id: 'def-fc2-h', tag: 'h3', eyebrow: '', text: 'Live Digital Portal', fontFamilyClass: 'font-sans', fontSizeClass: 'text-base', fontWeightClass: 'font-semibold', paddingClass: 'p-0', tailwindClasses: 'text-slate-900 dark:text-white' } },
                          { type: 'TailwindTextBlock', props: { id: 'def-fc2-t', text: 'Real-time attendance, exam results, online fee payment, and notices.', paddingClass: 'p-0' } },
                        ],
                      },
                    },
                  ],
                  col_2: [
                    {
                      type: 'TailwindCardBox',
                      props: {
                        id: 'def-feat-card-3',
                        paddingClass: 'p-6',
                        tailwindClasses: 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700/80',
                        content: [
                          { type: 'TailwindBadgePill', props: { id: 'def-fc3-b', text: '03 • Faculty', variant: 'eyebrow' } },
                          { type: 'TailwindHeadingText', props: { id: 'def-fc3-h', tag: 'h3', eyebrow: '', text: 'Dedicated Mentors', fontFamilyClass: 'font-sans', fontSizeClass: 'text-base', fontWeightClass: 'font-semibold', paddingClass: 'p-0', tailwindClasses: 'text-slate-900 dark:text-white' } },
                          { type: 'TailwindTextBlock', props: { id: 'def-fc3-t', text: 'Experienced faculty committed to guiding every student personally.', paddingClass: 'p-0' } },
                        ],
                      },
                    },
                  ],
                },
              },
            ],
          },
        },
        {
          type: 'DynamicNoticesBlock',
          props: {
            id: 'def-notices-1',
            eyebrow: '',
            heading: '',
            subheading: '',
            limit: 4,
            columnsDesktop: 2,
            showViewAll: false,
            headerSlot: [
              { type: 'TailwindBadgePill', props: { id: 'def-not-badge', text: 'Official Bulletin', variant: 'eyebrow' } },
              { type: 'TailwindHeadingText', props: { id: 'def-not-h2', tag: 'h2', eyebrow: '', text: 'Administrative Notices & Circulars', fontFamilyClass: 'font-sans', fontSizeClass: 'text-2xl sm:text-3xl', fontWeightClass: 'font-semibold', paddingClass: 'p-0', tailwindClasses: 'text-slate-900 dark:text-white tracking-tight' } },
              {
                type: 'TailwindActionGroup',
                props: {
                  id: 'def-not-subbar',
                  alignment: 'justify-between',
                  gapClass: 'gap-3',
                  content: [
                    { type: 'TailwindTextBlock', props: { id: 'def-not-sub', text: 'Updates released by the registrar office and departments.', paddingClass: 'p-0' } },
                    { type: 'TailwindButton', props: { id: 'def-not-all', label: 'All Notices', href: '/notices', variant: 'outline', size: 'sm', showArrow: true } },
                  ],
                },
              },
            ],
          },
        },
        {
          type: 'DynamicEventsBlock',
          props: {
            id: 'def-events-1',
            eyebrow: '',
            heading: '',
            subheading: '',
            limit: 3,
            columnsDesktop: 3,
            showViewAll: false,
            headerSlot: [
              { type: 'TailwindBadgePill', props: { id: 'def-evt-badge', text: 'Campus Calendar', variant: 'eyebrow' } },
              { type: 'TailwindHeadingText', props: { id: 'def-evt-h2', tag: 'h2', eyebrow: '', text: 'Upcoming Events & Programs', fontFamilyClass: 'font-sans', fontSizeClass: 'text-2xl sm:text-3xl', fontWeightClass: 'font-semibold', paddingClass: 'p-0', tailwindClasses: 'text-slate-900 dark:text-white tracking-tight' } },
              {
                type: 'TailwindActionGroup',
                props: {
                  id: 'def-evt-subbar',
                  alignment: 'justify-between',
                  gapClass: 'gap-3',
                  content: [
                    { type: 'TailwindTextBlock', props: { id: 'def-evt-sub', text: 'Seminars, examinations, celebrations, and co-curricular gatherings.', paddingClass: 'p-0' } },
                    { type: 'TailwindButton', props: { id: 'def-evt-all', label: 'All Events', href: '/events', variant: 'outline', size: 'sm', showArrow: true } },
                  ],
                },
              },
            ],
          },
        },
        {
          type: 'DynamicNewsBlock',
          props: {
            id: 'def-news-1',
            eyebrow: '',
            heading: '',
            subheading: '',
            limit: 3,
            columnsDesktop: 3,
            showViewAll: false,
            headerSlot: [
              { type: 'TailwindBadgePill', props: { id: 'def-nws-badge', text: 'Editorial Desk', variant: 'eyebrow' } },
              { type: 'TailwindHeadingText', props: { id: 'def-nws-h2', tag: 'h2', eyebrow: '', text: 'Latest Campus News', fontFamilyClass: 'font-sans', fontSizeClass: 'text-2xl sm:text-3xl', fontWeightClass: 'font-semibold', paddingClass: 'p-0', tailwindClasses: 'text-slate-900 dark:text-white tracking-tight' } },
              {
                type: 'TailwindActionGroup',
                props: {
                  id: 'def-nws-subbar',
                  alignment: 'justify-between',
                  gapClass: 'gap-3',
                  content: [
                    { type: 'TailwindTextBlock', props: { id: 'def-nws-sub', text: 'Stories, student achievements, and academic highlights.', paddingClass: 'p-0' } },
                    { type: 'TailwindButton', props: { id: 'def-nws-all', label: 'All News', href: '/news', variant: 'outline', size: 'sm', showArrow: true } },
                  ],
                },
              },
            ],
          },
        },
        {
          type: 'DynamicTeachersBlock',
          props: {
            id: 'def-teachers-1',
            eyebrow: '',
            heading: '',
            subheading: '',
            limit: 4,
            columnsDesktop: 4,
            showViewAll: false,
            headerSlot: [
              { type: 'TailwindBadgePill', props: { id: 'def-tch-badge', text: 'Academic Leadership', variant: 'eyebrow' } },
              { type: 'TailwindHeadingText', props: { id: 'def-tch-h2', tag: 'h2', eyebrow: '', text: 'Distinguished Faculty', fontFamilyClass: 'font-sans', fontSizeClass: 'text-2xl sm:text-3xl', fontWeightClass: 'font-semibold', paddingClass: 'p-0', tailwindClasses: 'text-slate-900 dark:text-white tracking-tight' } },
              {
                type: 'TailwindActionGroup',
                props: {
                  id: 'def-tch-subbar',
                  alignment: 'justify-between',
                  gapClass: 'gap-3',
                  content: [
                    { type: 'TailwindTextBlock', props: { id: 'def-tch-sub', text: 'Subject specialists mentoring the next generation of scholars.', paddingClass: 'p-0' } },
                    { type: 'TailwindButton', props: { id: 'def-tch-all', label: 'All Faculty', href: '/teachers', variant: 'outline', size: 'sm', showArrow: true } },
                  ],
                },
              },
            ],
          },
        },
        {
          type: 'AdmissionCtaBlock',
          props: {
            id: 'def-adm-cta-1',
            eyebrow: '',
            heading: '',
            description: '',
            primaryLabel: '',
            secondaryLabel: '',
            leftSlot: [
              { type: 'TailwindBadgePill', props: { id: 'def-cta-badge', text: 'Admissions Open', variant: 'eyebrow' } },
              { type: 'TailwindHeadingText', props: { id: 'def-cta-h2', tag: 'h2', eyebrow: '', text: 'Begin Your Academic Journey Today', fontFamilyClass: 'font-sans', fontSizeClass: 'text-2xl sm:text-3xl', fontWeightClass: 'font-semibold', paddingClass: 'p-0', tailwindClasses: 'text-slate-900 dark:text-white tracking-tight' } },
              { type: 'TailwindTextBlock', props: { id: 'def-cta-desc', text: 'Submit your online admission application, download admit cards, or check admission merit results.', paddingClass: 'p-0' } },
            ],
            rightSlot: [
              { type: 'TailwindButton', props: { id: 'def-cta-b1', label: 'Apply Online', href: '/admission/apply', variant: 'primary', size: 'lg', showArrow: true } },
              { type: 'TailwindButton', props: { id: 'def-cta-b2', label: 'Admission Info', href: '/admission', variant: 'outline', size: 'lg' } },
            ],
          },
        },
        {
          type: 'DesktopAppDownloadBlock',
          props: {
            id: 'def-desktop-app-1',
            downloadButtonLabel: 'Download Windows App (.exe)',
            customTargetUrl: '',
            customAppName: '',
            alignment: 'split',
            showDomainBadge: true,
            showPlatformNote: true,
            bgColor: '',
            textColor: '',
            borderColor: '',
            accentColor: 'var(--primary)',
            tailwindClasses: '',
            headerSlot: [
              { type: 'TailwindBadgePill', props: { id: 'def-dsk-badge', text: 'Desktop App • Windows WebView', variant: 'eyebrow' } },
              {
                type: 'TailwindHeadingText',
                props: {
                  id: 'def-dsk-h2',
                  tag: 'h2',
                  eyebrow: '',
                  text: 'Install Our Campus Portal on Windows',
                  fontFamilyClass: 'font-sans',
                  fontSizeClass: 'text-2xl sm:text-3xl',
                  fontWeightClass: 'font-semibold',
                  paddingClass: 'p-0',
                  tailwindClasses: 'text-slate-900 dark:text-white tracking-tight',
                },
              },
              {
                type: 'TailwindTextBlock',
                props: {
                  id: 'def-dsk-desc',
                  text: 'Download the standalone Windows WebView (.exe) app pre-bound to this domain or subdomain—instant access for students, guardians, and staff.',
                  paddingClass: 'p-0',
                },
              },
            ],
            featuresSlot: [
              { type: 'TailwindChecklistItem', props: { id: 'def-dsk-f1', text: 'Auto-configured for this live tenant domain or subdomain' } },
              { type: 'TailwindChecklistItem', props: { id: 'def-dsk-f2', text: 'Dedicated app window powered by Windows Edge/Chromium WebView' } },
              { type: 'TailwindChecklistItem', props: { id: 'def-dsk-f3', text: 'Single ~12 KB executable with isolated login profile' } },
            ],
            actionsSlot: [],
          },
        },
        {
          type: 'ContactStripBlock',
          props: {
            id: 'def-contact-1',
            heading: '',
            ctaLabel: '',
            leftSlot: [
              { type: 'TailwindHeadingText', props: { id: 'def-ct-h3', tag: 'h3', eyebrow: '', text: 'Need Assistance? Contact Our Campus Office', fontFamilyClass: 'font-sans', fontSizeClass: 'text-lg sm:text-xl', fontWeightClass: 'font-semibold', paddingClass: 'p-0', tailwindClasses: 'text-slate-900 dark:text-white' } },
              {
                type: 'TailwindActionGroup',
                props: {
                  id: 'def-ct-items',
                  alignment: 'justify-start',
                  gapClass: 'gap-4',
                  content: [
                    { type: 'TailwindContactItem', props: { id: 'def-ct-phone', contactType: 'phone' } },
                    { type: 'TailwindContactItem', props: { id: 'def-ct-email', contactType: 'email' } },
                    { type: 'TailwindContactItem', props: { id: 'def-ct-addr', contactType: 'address' } },
                  ],
                },
              },
            ],
            rightSlot: [
              { type: 'TailwindButton', props: { id: 'def-ct-btn', label: 'Send Inquiry', href: '/contact', variant: 'primary', size: 'md', showArrow: true } },
            ],
          },
        },
      ],
      zones: {},
    },
  };

  return [
    homePage,
    // About & Governance
    makeCollectionPage({ idPrefix: 'about', title: 'About Institution', slug: 'about', page_type: 'about', eyebrow: 'Institutional Profile', heading: 'About Our Institution', description: 'Learn about our mission, educational philosophy, leadership, and campus community.', sourceKey: 'about', layoutMode: 'grid', columnsDesktop: 2 }),
    makeCollectionPage({ idPrefix: 'board', title: 'Governing Board', slug: 'about/board', page_type: 'about', eyebrow: 'Leadership', heading: 'Governing Board & Trustees', description: 'Leadership members guiding institutional governance and policy.', sourceKey: 'board_members', layoutMode: 'grid', columnsDesktop: 3, backLabel: 'Back to About', backHref: '/about', metaField: 'designation' }),
    makeCollectionPage({ idPrefix: 'history', title: 'Heritage & History', slug: 'about/history', page_type: 'about', eyebrow: 'Our Story', heading: 'Heritage & Institutional History', description: 'Milestones, founding ethos, and institutional growth over the years.', sourceKey: 'history', layoutMode: 'timeline', columnsDesktop: 1, backLabel: 'Back to About', backHref: '/about', metaField: 'year' }),
    makeCollectionPage({ idPrefix: 'mission', title: 'Mission Statement', slug: 'about/mission', page_type: 'about', eyebrow: 'Purpose', heading: 'Our Mission', description: 'Core educational commitments driving teaching and student development.', sourceKey: 'mission', layoutMode: 'grid', columnsDesktop: 2, backLabel: 'Back to About', backHref: '/about' }),
    makeCollectionPage({ idPrefix: 'vision', title: 'Vision & Goals', slug: 'about/vision', page_type: 'about', eyebrow: 'Future Focus', heading: 'Our Vision', description: 'Long-term aspirations for academic innovation and community impact.', sourceKey: 'vision', layoutMode: 'grid', columnsDesktop: 2, backLabel: 'Back to About', backHref: '/about' }),

    // Academic Directories & Profiles
    makeCollectionPage({ idPrefix: 'depts', title: 'Academic Departments', slug: 'departments', page_type: 'departments', eyebrow: 'Academics', heading: 'Departments Directory', description: 'Explore faculties, specialized departments, and academic programs.', sourceKey: 'departments', layoutMode: 'grid', columnsDesktop: 3, linkPrefix: '/departments', linkSlugField: 'slug', metaField: 'code' }),
    makeModulePage('dept-det', 'Department Detail', 'departments/[slug]', 'departments', 'departments/[slug]'),
    makeCollectionPage({ idPrefix: 'classes', title: 'Class & Grade Directory', slug: 'classes', page_type: 'classes', eyebrow: 'Curriculum', heading: 'Classes & Grade Levels', description: 'Structured classes, sessions, and subject curricula.', sourceKey: 'classes', layoutMode: 'grid', columnsDesktop: 3, linkPrefix: '/classes', linkSlugField: 'id', metaField: 'code' }),
    makeModulePage('cls-det', 'Class Detail', 'classes/[id]', 'classes', 'classes/[id]'),
    makeCollectionPage({ idPrefix: 'teachers', title: 'Faculty & Teachers', slug: 'teachers', page_type: 'teachers', eyebrow: 'Mentors', heading: 'Faculty Directory', description: 'Meet our educators, department heads, and subject specialists.', sourceKey: 'teachers', layoutMode: 'grid', columnsDesktop: 4, linkPrefix: '/teachers', linkSlugField: 'username', metaField: 'designation' }),
    makeModulePage('tea-det', 'Teacher Profile', 'teachers/[username]', 'teachers', 'teachers/[username]'),
    makeModulePage('courses-list', 'Courses Catalog', 'courses', 'courses', 'courses'),
    makeModulePage('courses-det', 'Course Detail', 'courses/[slug]', 'courses', 'courses/[slug]'),

    // Media & Bulletins
    makeCollectionPage({ idPrefix: 'notices', title: 'Notices & Circulars', slug: 'notices', page_type: 'notices', eyebrow: 'Official Bulletin', heading: 'Notices & Circulars', description: 'Exam schedules, holidays, circulars, and academic notifications.', sourceKey: 'notices', layoutMode: 'list', columnsDesktop: 1, linkPrefix: '/notices', linkSlugField: 'slug', metaField: 'published_at' }),
    makeModulePage('notice-det', 'Notice Detail', 'notices/[slug]', 'notices', 'notices/[slug]'),
    makeCollectionPage({ idPrefix: 'events', title: 'Campus Events', slug: 'events', page_type: 'events', eyebrow: 'Calendar', heading: 'Events & Gatherings', description: 'Upcoming academic seminars, cultural festivals, and sports meets.', sourceKey: 'events', layoutMode: 'grid', columnsDesktop: 3, linkPrefix: '/events', linkSlugField: 'slug', metaField: 'event_date' }),
    makeModulePage('event-det', 'Event Detail', 'events/[slug]', 'events', 'events/[slug]'),
    makeCollectionPage({ idPrefix: 'news', title: 'Campus News', slug: 'news', page_type: 'news', eyebrow: 'Editorial Desk', heading: 'Campus News & Stories', description: 'Latest achievements, campus announcements, and feature articles.', sourceKey: 'news', layoutMode: 'grid', columnsDesktop: 3, linkPrefix: '/news', linkSlugField: 'slug', metaField: 'published_at' }),
    makeModulePage('news-det', 'News Detail', 'news/[slug]', 'news', 'news/[slug]'),
    makeCollectionPage({ idPrefix: 'awards', title: 'Awards & Honors', slug: 'awards', page_type: 'awards', eyebrow: 'Recognition', heading: 'Institutional Awards & Honors', description: 'Academic accolades, national distinctions, and student achievements.', sourceKey: 'awards', layoutMode: 'grid', columnsDesktop: 3, linkPrefix: '/awards', linkSlugField: 'slug', metaField: 'year' }),
    makeModulePage('award-det', 'Award Detail', 'awards/[slug]', 'awards', 'awards/[slug]'),
    makeCollectionPage({ idPrefix: 'gallery', title: 'Campus Gallery', slug: 'gallery', page_type: 'gallery', eyebrow: 'Media Archive', heading: 'Photo Gallery', description: 'Visual moments from campus events, labs, sports, and convocations.', sourceKey: 'gallery', layoutMode: 'gallery', columnsDesktop: 3, metaField: 'category' }),

    // Student Life, Clubs & Facilities
    makeCollectionPage({ idPrefix: 'clubs', title: 'Clubs & Societies', slug: 'clubs', page_type: 'clubs', eyebrow: 'Student Life', heading: 'Clubs & Co-Curricular Societies', description: 'Join student organizations, debate forums, science guilds, and sports teams.', sourceKey: 'clubs', layoutMode: 'grid', columnsDesktop: 3, linkPrefix: '/clubs', linkSlugField: 'slug', metaField: 'category' }),
    makeModulePage('club-det', 'Club Detail', 'clubs/[slug]', 'clubs', 'clubs/[slug]'),
    makeCollectionPage({ idPrefix: 'club-news', title: 'Club News', slug: 'club-news', page_type: 'clubs', eyebrow: 'Student Media', heading: 'Club Announcements & News', description: 'Updates and event dispatches from student societies.', sourceKey: 'club_news', layoutMode: 'grid', columnsDesktop: 3, linkPrefix: '/club-news', linkSlugField: 'slug', metaField: 'published_at' }),
    makeModulePage('club-news-det', 'Club News Detail', 'club-news/[slug]', 'clubs', 'club-news/[slug]'),
    makeCollectionPage({ idPrefix: 'alumni', title: 'Alumni Network', slug: 'alumni', page_type: 'alumni', eyebrow: 'Graduates', heading: 'Alumni Directory', description: 'Celebrating graduates making an impact across industries and academia.', sourceKey: 'alumni', layoutMode: 'grid', columnsDesktop: 3, metaField: 'graduation_year' }),
    makeCollectionPage({ idPrefix: 'collab', title: 'Collaborations', slug: 'collaborations', page_type: 'collaborations', eyebrow: 'Partners', heading: 'Institutional Collaborations & MoUs', description: 'Academic partnerships, research alliances, and industry linkages.', sourceKey: 'collaborations', layoutMode: 'grid', columnsDesktop: 3, metaField: 'partner_type' }),
    makeCollectionPage({ idPrefix: 'fac', title: 'Campus Facilities', slug: 'facilities', page_type: 'facilities', eyebrow: 'Campus Infrastructure', heading: 'Facilities & Learning Spaces', description: 'Smart classrooms, research laboratories, libraries, and residential halls.', sourceKey: 'facilities', layoutMode: 'grid', columnsDesktop: 3, metaField: 'category' }),
    makeCollectionPage({ idPrefix: 'fac-cls', title: 'Classrooms & Labs', slug: 'facilities/classrooms', page_type: 'facilities', eyebrow: 'Learning Spaces', heading: 'Classrooms & Laboratories', description: 'Equipped lecture halls, computer labs, and studio spaces.', sourceKey: 'classrooms', layoutMode: 'grid', columnsDesktop: 3, backLabel: 'Back to Facilities', backHref: '/facilities', metaField: 'capacity' }),
    makeCollectionPage({ idPrefix: 'fac-hostels', title: 'Residential Hostels', slug: 'facilities/hostels', page_type: 'facilities', eyebrow: 'Student Housing', heading: 'Campus Hostels & Dormitories', description: 'Safe residential halls with dedicated wardens and dining.', sourceKey: 'hostels', layoutMode: 'grid', columnsDesktop: 3, backLabel: 'Back to Facilities', backHref: '/facilities', linkPrefix: '/facilities/hostels', linkSlugField: 'id', metaField: 'hostel_type' }),
    makeModulePage('fac-hostel-det', 'Hostel Detail', 'facilities/hostels/[id]', 'facilities', 'facilities/hostels/[id]'),
    makeModulePage('fac-hostel-apply', 'Apply for Hostel Seat', 'facilities/hostels/apply', 'facilities', 'facilities/hostels/apply'),
    makeCollectionPage({ idPrefix: 'fac-infra', title: 'Campus Infrastructure', slug: 'facilities/infrastructure', page_type: 'facilities', eyebrow: 'Architecture', heading: 'Campus Infrastructure & Grounds', description: 'Auditoriums, athletic facilities, medical support, and transport.', sourceKey: 'infrastructure', layoutMode: 'grid', columnsDesktop: 3, backLabel: 'Back to Facilities', backHref: '/facilities' }),
    makeCollectionPage({ idPrefix: 'fac-lib', title: 'Digital & Print Library', slug: 'facilities/library', page_type: 'facilities', eyebrow: 'Knowledge Center', heading: 'Campus Library Catalog', description: 'Search books, reference archives, journals, and study resources.', sourceKey: 'library', layoutMode: 'grid', columnsDesktop: 3, backLabel: 'Back to Facilities', backHref: '/facilities', metaField: 'author' }),

    // Policies, FAQs, Contact
    makeCollectionPage({ idPrefix: 'policies', title: 'Institutional Policies', slug: 'policies', page_type: 'policies', eyebrow: 'Governance', heading: 'Campus Policies & Guidelines', description: 'Official code of conduct, academic integrity, and campus rules.', sourceKey: 'policies', layoutMode: 'accordion', columnsDesktop: 1 }),
    makeCollectionPage({ idPrefix: 'faqs', title: 'Frequently Asked Questions', slug: 'faqs', page_type: 'faqs', eyebrow: 'Support Desk', heading: 'Frequently Asked Questions', description: 'Answers regarding admissions, fees, portals, and campus life.', sourceKey: 'faqs', layoutMode: 'accordion', columnsDesktop: 1 }),
    makeModulePage('contact', 'Contact Campus Office', 'contact', 'contact', 'contact'),

    // Admissions & Enrollment
    makeModulePage('adm', 'Admissions Hub', 'admission', 'admission', 'admission'),
    makeModulePage('adm-apply', 'Apply Online', 'admission/apply', 'admission', 'admission/apply'),
    makeModulePage('adm-admit', 'Download Admit Card', 'admission/admit-card', 'admission', 'admission/admit-card'),
    makeModulePage('adm-res', 'Admission Merit Results', 'admission/results', 'admission', 'admission/results'),
    makeModulePage('adm-upload', 'Upload Admission Documents', 'admission/upload/[id]', 'admission', 'admission/upload/[id]'),

    // Payments & Fees
    makeModulePage('pay', 'Online Payment Portal', 'pay', 'pay', 'pay'),
    makeModulePage('pay-adm', 'Pay Admission Fees', 'pay/admission-fees', 'pay', 'pay/admission-fees'),
    makeModulePage('pay-adm-id', 'Admission Fee Checkout', 'pay/admission-fees/[id]', 'pay', 'pay/admission-fees/[id]'),
    makeModulePage('pay-edu', 'Pay Tuition / Education Fees', 'pay/education-fees', 'pay', 'pay/education-fees'),
    makeModulePage('pay-exam', 'Pay Examination Fees', 'pay/exam-fees', 'pay', 'pay/exam-fees'),
    makeModulePage('pay-res', 'Pay Residential / Hostel Fees', 'pay/residential-fees', 'pay', 'pay/residential-fees'),
    makeModulePage('stu-fees', 'Student Fee Schedule', 'student-fees', 'fees', 'student-fees'),

    // Results & Verifications
    makeModulePage('res', 'Results Portal', 'results', 'results', 'results'),
    makeModulePage('res-acad', 'Academic Exam Results', 'results/academic', 'results', 'results/academic'),
    makeModulePage('res-adm', 'Admission Test Results', 'results/admission', 'results', 'results/admission'),
    makeModulePage('ver-id', 'Verify Official ID Card', 'verify-id-card', 'verify', 'verify-id-card'),
    makeModulePage('ver-stu', 'Verify Enrolled Student', 'verify-student', 'verify', 'verify-student'),
    makeModulePage('ver-tc', 'Verify Transfer Certificate', 'verify-tc', 'verify', 'verify-tc'),
    makeModulePage('ver-testi', 'Verify Testimonial', 'verify-testimonial', 'verify', 'verify-testimonial'),
  ];
}

export async function seedDefaultTheme(options: any = {}): Promise<{
  success: boolean;
  theme_id: number;
  theme_name: string;
  pages_seeded: number;
}> {
  console.log('\n======================================================');
  console.log('SEEDING SINGLE DEFAULT RESPONSIVE THEME IN DATABASE');
  console.log('======================================================');

  await query(
    `CREATE UNIQUE INDEX IF NOT EXISTS uq_themes_single_default ON themes ((is_default)) WHERE is_default = TRUE`
  );

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Check if any theme is already set as is_default = TRUE
    const existingDefault = await client.query(
      `SELECT id, name, slug FROM themes WHERE is_default = TRUE ORDER BY id ASC LIMIT 1`
    );

    let themeId: number;
    let themeName = 'Academic Prestige Default';

    if (existingDefault.rows.length > 0 && !options.force) {
      themeId = Number(existingDefault.rows[0].id);
      themeName = existingDefault.rows[0].name;
      await client.query(
        `UPDATE themes
         SET is_published = TRUE, status = 'published', is_active = TRUE, updated_at = CURRENT_TIMESTAMP
         WHERE id = $1`,
        [themeId]
      );
      console.log(`-> Found existing DB Default Theme: #${themeId} "${themeName}"`);
    } else {
      // Clear any stray is_default flags before assigning default theme
      await client.query(`UPDATE themes SET is_default = FALSE WHERE is_default = TRUE`);

      const bySlug = await client.query(`SELECT id, name FROM themes WHERE slug = $1 LIMIT 1`, [DEFAULT_THEME_SLUG]);
      if (bySlug.rows.length > 0) {
        themeId = Number(bySlug.rows[0].id);
        themeName = bySlug.rows[0].name;
        await client.query(
          `UPDATE themes
           SET status = 'published',
               is_published = TRUE,
               is_active = TRUE,
               is_featured = TRUE,
               is_default = TRUE,
               navbar_data = COALESCE(CASE WHEN $2::boolean THEN $3::jsonb ELSE NULL END, navbar_data),
               footer_data = COALESCE(CASE WHEN $2::boolean THEN $4::jsonb ELSE NULL END, footer_data),
               sidebar_data = COALESCE(CASE WHEN $2::boolean THEN $5::jsonb ELSE NULL END, sidebar_data),
               published_at = COALESCE(published_at, CURRENT_TIMESTAMP),
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $1`,
          [
            themeId,
            Boolean(options.force),
            JSON.stringify(DEFAULT_NAVBAR_DATA),
            JSON.stringify(DEFAULT_FOOTER_DATA),
            JSON.stringify(DEFAULT_SIDEBAR_DATA),
          ]
        );
        console.log(`-> Promoted existing theme "${themeName}" (#${themeId}) to DB Default Theme`);
      } else {
        const ins = await client.query(
          `INSERT INTO themes (
            name, slug, category, description,
            status, is_published, is_active, is_featured, is_default,
            published_at, design_tokens, navbar_data, footer_data, sidebar_data, card_styles
          ) VALUES (
            $1, $2, 'University & School',
            'Platform default responsive academic theme with customizable Puck Navbar, Footer, Sidebar, Cards, and complete campus pages.',
            'published', TRUE, TRUE, TRUE, TRUE,
            CURRENT_TIMESTAMP, $3, $4, $5, $6, $7
          ) RETURNING id, name`,
          [
            themeName,
            DEFAULT_THEME_SLUG,
            JSON.stringify(DEFAULT_DESIGN_TOKENS),
            JSON.stringify(DEFAULT_NAVBAR_DATA),
            JSON.stringify(DEFAULT_FOOTER_DATA),
            JSON.stringify(DEFAULT_SIDEBAR_DATA),
            JSON.stringify(DEFAULT_CARD_STYLES),
          ]
        );
        themeId = Number(ins.rows[0].id);
        themeName = ins.rows[0].name;
        console.log(`-> Created new DB Default Theme: "${themeName}" (#${themeId})`);
      }
    }

    const pages = buildDefaultThemePages();
    let seededCount = 0;

    for (let i = 0; i < pages.length; i++) {
      const pg = pages[i];
      if (pg.is_homepage) {
        const hasHome = await client.query(
          `SELECT id FROM themes_pages WHERE theme_id = $1 AND is_homepage = TRUE LIMIT 1`,
          [themeId]
        );
        if (hasHome.rows.length > 0 && !options.force) {
          continue;
        }
        if (hasHome.rows.length > 0 && options.force) {
          await client.query(
            `UPDATE themes_pages
             SET puck_data = $2, updated_at = CURRENT_TIMESTAMP
             WHERE id = $1`,
            [hasHome.rows[0].id, JSON.stringify(pg.puck_data)]
          );
          seededCount++;
          continue;
        }
      }
      const res = options.force
        ? await client.query(
            `INSERT INTO themes_pages (
              theme_id, title, slug, page_type, puck_data, meta_title, meta_description,
              is_homepage, is_published, sort_order
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,TRUE,$9)
            ON CONFLICT (theme_id, slug) DO UPDATE SET
              title = EXCLUDED.title,
              page_type = EXCLUDED.page_type,
              puck_data = EXCLUDED.puck_data,
              meta_title = EXCLUDED.meta_title,
              meta_description = EXCLUDED.meta_description,
              sort_order = EXCLUDED.sort_order,
              updated_at = CURRENT_TIMESTAMP
            RETURNING id`,
            [
              themeId,
              pg.title,
              pg.slug,
              pg.page_type,
              JSON.stringify(pg.puck_data),
              pg.meta_title ?? pg.title,
              pg.meta_description ?? null,
              Boolean(pg.is_homepage),
              i,
            ]
          )
        : await client.query(
            `INSERT INTO themes_pages (
              theme_id, title, slug, page_type, puck_data, meta_title, meta_description,
              is_homepage, is_published, sort_order
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,TRUE,$9)
            ON CONFLICT (theme_id, slug) DO NOTHING
            RETURNING id`,
            [
              themeId,
              pg.title,
              pg.slug,
              pg.page_type,
              JSON.stringify(pg.puck_data),
              pg.meta_title ?? pg.title,
              pg.meta_description ?? null,
              Boolean(pg.is_homepage),
              i,
            ]
          );
      if (res.rows.length > 0) seededCount++;
    }

    const totalPagesRes = await client.query(
      `SELECT COUNT(*)::int AS count FROM themes_pages WHERE theme_id = $1`,
      [themeId]
    );
    const totalPages = totalPagesRes.rows[0]?.count || 0;

    // Seed schema-linked DB cards into themes_cards (website_tables.psql schemas)
    await client.query(`
      CREATE TABLE IF NOT EXISTS themes_cards (
        id BIGSERIAL PRIMARY KEY,
        theme_id BIGINT NOT NULL REFERENCES themes(id) ON DELETE CASCADE,
        title VARCHAR(255) NOT NULL,
        card_key VARCHAR(120) NOT NULL,
        source_table VARCHAR(120) NOT NULL DEFAULT 'website_notices',
        description TEXT,
        puck_data JSONB NOT NULL DEFAULT '{"root":{"props":{}},"content":[],"zones":{}}'::jsonb,
        is_active BOOLEAN DEFAULT TRUE,
        sort_order INT DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT uq_themes_cards_theme_key UNIQUE (theme_id, card_key)
      )
    `);

    const defaultCards = buildDefaultThemeCards();
    let seededCardsCount = 0;
    for (let i = 0; i < defaultCards.length; i++) {
      const cd = defaultCards[i];
      if (options.force) {
        const res = await client.query(
          `INSERT INTO themes_cards (theme_id, title, card_key, source_table, description, puck_data, is_active, sort_order)
           VALUES ($1,$2,$3,$4,$5,$6,TRUE,$7)
           ON CONFLICT (theme_id, card_key) DO UPDATE SET
             title = EXCLUDED.title,
             source_table = EXCLUDED.source_table,
             description = EXCLUDED.description,
             puck_data = EXCLUDED.puck_data,
             updated_at = CURRENT_TIMESTAMP
           RETURNING id`,
          [themeId, cd.title, cd.card_key, cd.source_table, cd.description, JSON.stringify(cd.puck_data), cd.sort_order]
        );
        if (res.rows.length > 0) seededCardsCount++;
      } else {
        const res = await client.query(
          `INSERT INTO themes_cards (theme_id, title, card_key, source_table, description, puck_data, is_active, sort_order)
           VALUES ($1,$2,$3,$4,$5,$6,TRUE,$7)
           ON CONFLICT (theme_id, card_key) DO NOTHING
           RETURNING id`,
          [themeId, cd.title, cd.card_key, cd.source_table, cd.description, JSON.stringify(cd.puck_data), cd.sort_order]
        );
        if (res.rows.length > 0) seededCardsCount++;
      }
    }

    await client.query('COMMIT');
    console.log(`✓ Default Theme "${themeName}" verified in DB (${seededCount} pages added/updated, ${totalPages} total pages, ${seededCardsCount} schema cards synced).`);

    return {
      success: true,
      theme_id: themeId,
      theme_name: themeName,
      pages_seeded: totalPages,
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

if (typeof require !== 'undefined' && require.main === module) {
  seedDefaultTheme()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('✗ Failed seeding default theme:', err);
      process.exit(1);
    })
    .finally(() => {
      pool.end();
    });
}
