'use client';
import React from 'react';
import { Config, Viewports } from '@puckeditor/core';
import { ThemeSurface } from 'src/lib/themes/types';
import { useTenantTheme } from 'src/component/themes/TenantThemeContext';
import { calculateColorShades } from 'src/lib/utils/colors';
import { getWebsiteFontStack, buildGoogleFontsStylesheetUrl } from 'src/lib/themes/fonts';
import {
    NavbarHeaderBlock,
    NavbarAnnouncementBlock,
    NavbarBrandElement,
    NavbarLinkItemElement,
    NavbarLinksElement,
    NavbarActionsElement,
    NavbarThemeToggleElement,
    NavbarMobileMenuButtonElement,
    FooterLayoutBlock,
    FooterBrandElement,
    FooterLinkColumnElement,
    SidebarDrawerBlock,
    SidebarHeaderElement,
    SidebarLinkGroupElement,
    SidebarPortalFooterElement,
    CardShowcaseBlock,
} from './blocks/ChromeBlocks';
import {
    ResponsiveSection,
    ResponsiveGrid,
    HeroCampusBlock,
    FeatureHighlightsBlock,
    SplitShowcaseBlock,
    AdmissionCtaBlock,
    DynamicNoticesBlock,
    DynamicEventsBlock,
    DynamicNewsBlock,
    DynamicTeachersBlock,
    DynamicAwardsBlock,
    DynamicClubsBlock,
    DynamicCoursesBlock,
    RichTextSectionBlock,
    FaqItemBlock,
    FaqAccordionBlock,
    ContactStripBlock,
    DesktopAppDownloadBlock,
    ImageBannerBlock,
    SpacerDivider,
} from './blocks/PageBlocks';
import {
    TailwindSectionBox,
    TailwindFlexGridBox,
    TailwindHeadingText,
    TailwindTextBlock,
    TailwindBadgePill,
    TailwindButton,
    TailwindActionGroup,
    TailwindDividerLine,
    TailwindChecklistItem,
    TailwindLiveStatCard,
    TailwindContactItem,
    TailwindCardBox,
    TailwindButtonRow,
    TailwindMediaBox,
    TailwindShapeBlock,
} from './blocks/TailwindBlocks';
import {
    DynamicApiCollectionBlock,
    DynamicPageHeaderBlock,
    DynamicDetailRecordBlock,
} from './blocks/DynamicApiBlocks';
import {
    CardContainerBlock,
    CardDataTextBlock,
    CardDataBadgeBlock,
    CardDataImageBlock,
    CardDataActionLinkBlock,
} from './blocks/CardDataBlocks';
import { CampusModuleBlock } from './blocks/CampusModuleBlock';

export const PUCK_RESPONSIVE_VIEWPORTS: Viewports = [
    {
        width: '100%',
        height: 'auto',
        label: 'Full Canvas (100%)',
    },
    {
        width: 1280,
        height: 'auto',
        label: 'Desktop (1280px)',
    },
    {
        width: 1024,
        height: 'auto',
        label: 'Laptop (1024px)',
    },
    {
        width: 768,
        height: 'auto',
        label: 'Tablet (768px)',
    },
    {
        width: 375,
        height: 'auto',
        label: 'Mobile (375px)',
    },
];

const ALL_COMPONENTS = {
    NavbarHeaderBlock,
    NavbarAnnouncementBlock,
    NavbarBrandElement,
    NavbarLinkItemElement,
    NavbarLinksElement,
    NavbarActionsElement,
    NavbarThemeToggleElement,
    NavbarMobileMenuButtonElement,
    FooterLayoutBlock,
    FooterBrandElement,
    FooterLinkColumnElement,
    SidebarDrawerBlock,
    SidebarHeaderElement,
    SidebarLinkGroupElement,
    SidebarPortalFooterElement,
    CardShowcaseBlock,
    ResponsiveSection,
    ResponsiveGrid,
    TailwindSectionBox,
    TailwindFlexGridBox,
    TailwindHeadingText,
    TailwindTextBlock,
    TailwindBadgePill,
    TailwindButton,
    TailwindActionGroup,
    TailwindDividerLine,
    TailwindChecklistItem,
    TailwindLiveStatCard,
    TailwindContactItem,
    TailwindCardBox,
    TailwindButtonRow,
    TailwindMediaBox,
    TailwindShapeBlock,
    CardContainerBlock,
    CardDataTextBlock,
    CardDataBadgeBlock,
    CardDataImageBlock,
    CardDataActionLinkBlock,
    HeroCampusBlock,
    FeatureHighlightsBlock,
    SplitShowcaseBlock,
    AdmissionCtaBlock,
    DynamicApiCollectionBlock,
    DynamicPageHeaderBlock,
    DynamicDetailRecordBlock,
    CampusModuleBlock,
    DynamicNoticesBlock,
    DynamicEventsBlock,
    DynamicNewsBlock,
    DynamicCoursesBlock,
    DynamicTeachersBlock,
    DynamicAwardsBlock,
    DynamicClubsBlock,
    RichTextSectionBlock,
    FaqItemBlock,
    FaqAccordionBlock,
    ContactStripBlock,
    DesktopAppDownloadBlock,
    ImageBannerBlock,
    SpacerDivider,
};

function buildCanvasFontStack(font?: string): string {
    return getWebsiteFontStack(font, 'Inter');
}

function ThemeRootCanvas({
    children,
    surface,
    editorPreview = false,
}: {
    children: React.ReactNode;
    surface?: ThemeSurface;
    editorPreview?: boolean;
}) {
    const { designTokens, cardStyles, previewDarkMode } = useTenantTheme();
    const primaryShades = calculateColorShades(designTokens?.primaryColor, '#1e40af');
    const secondaryShades = calculateColorShades(designTokens?.secondaryColor, '#0f172a');
    const hasExplicitHeadingFont = Boolean(designTokens?.headingFont && designTokens.headingFont !== 'sans');
    const hasExplicitBodyFont = Boolean(designTokens?.bodyFont && designTokens.bodyFont !== 'sans');
    const headingStack = hasExplicitHeadingFont
        ? buildCanvasFontStack(designTokens?.headingFont)
        : `var(--website-font-heading, ${buildCanvasFontStack(designTokens?.headingFont)})`;
    const bodyStack = hasExplicitBodyFont
        ? buildCanvasFontStack(designTokens?.bodyFont)
        : `var(--website-font-body, ${buildCanvasFontStack(designTokens?.bodyFont)})`;
    const fontsUrl = editorPreview ? buildGoogleFontsStylesheetUrl([designTokens?.bodyFont, designTokens?.headingFont]) : null;
    const customCss = [designTokens?.customCss || '', cardStyles?.customCss || ''].filter(Boolean).join('\n');

    const scopedCss = `
      .tenant-home-theme-scope {
        --primary: ${primaryShades.base};
        --primary-light: ${primaryShades.light};
        --primary-dark: ${primaryShades.dark};
        --secondary: ${secondaryShades.base};
        --secondary-light: ${secondaryShades.light};
        --secondary-dark: ${secondaryShades.dark};
        --theme-accent: ${designTokens?.accentColor || '#f59e0b'};
        --theme-bg: ${designTokens?.backgroundColor || '#f8fafc'};
        --theme-surface: ${designTokens?.surfaceColor || '#ffffff'};
        --theme-text: ${designTokens?.textColor || '#0f172a'};
        --theme-muted: ${designTokens?.mutedTextColor || '#475569'};
        --theme-border: ${designTokens?.borderColor || '#e2e8f0'};
        --theme-radius: ${designTokens?.borderRadius || '16px'};
        --theme-btn-radius: ${designTokens?.buttonRadius || '12px'};
        font-family: ${bodyStack};
      }
      html.dark .tenant-home-theme-scope,
      .tenant-home-theme-scope.dark {
        --theme-bg: #020617;
        --theme-surface: #0f172a;
        --theme-text: #f1f5f9;
        --theme-muted: #94a3b8;
        --theme-border: #1e293b;
        background-color: #020617;
        color: #f1f5f9;
      }
      .tenant-home-theme-scope h1,
      .tenant-home-theme-scope h2,
      .tenant-home-theme-scope h3,
      .tenant-home-theme-scope h4 {
        font-family: ${headingStack};
      }
      .chrome-slot-inline,
      [class*="_DropZone_"].chrome-slot-inline {
        width: auto !important;
        height: auto !important;
      }
      .chrome-slot-row,
      [class*="_DropZone_"].chrome-slot-row {
        width: 100% !important;
        height: auto !important;
      }
      .tenant-sidebar-root > div {
        height: 100%;
        width: 100%;
        display: flex;
        flex-direction: column;
        flex: 1 1 auto;
        min-height: 0;
      }
      ${customCss}
    `;

    const surfaceFrameCls = !editorPreview
        ? (surface === 'sidebar'
            ? 'tenant-sidebar-root bg-transparent text-inherit w-full h-full flex flex-col min-h-0'
            : 'bg-transparent text-inherit w-full')
        : surface === 'navbar'
            ? 'min-h-[380px] pb-44 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 w-full min-h-full'
            : surface === 'footer'
                ? 'min-h-[420px] flex flex-col justify-end pt-12 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 w-full min-h-full'
                : 'bg-transparent text-slate-900 dark:text-slate-100 w-full min-h-full';

    return (
        <div
            className={`tenant-home-theme-scope ${previewDarkMode ? 'dark' : ''} ${surfaceFrameCls} transition-colors`}
            style={{
                ['--primary' as any]: primaryShades.base,
                ['--primary-light' as any]: primaryShades.light,
                ['--primary-dark' as any]: primaryShades.dark,
                ['--secondary' as any]: secondaryShades.base,
                ['--secondary-light' as any]: secondaryShades.light,
                ['--secondary-dark' as any]: secondaryShades.dark,
            }}
        >
            {fontsUrl && <link rel="stylesheet" href={fontsUrl} />}
            <style dangerouslySetInnerHTML={{ __html: scopedCss }} />
            {children}
        </div>
    );
}

export const FULL_THEME_PUCK_CONFIG: Config<any> = {
    root: {
        render: ({ children }: any) => <ThemeRootCanvas>{children}</ThemeRootCanvas>,
    },
    components: ALL_COMPONENTS,
};

export function getPuckConfigForSurface(
    surface: ThemeSurface,
    options: { editorPreview?: boolean } = {}
): Config<any> {
    const editorPreview = Boolean(options.editorPreview);
    if (surface === 'navbar') {
        return {
            root: {
                render: ({ children }: any) => (
                    <ThemeRootCanvas surface="navbar" editorPreview={editorPreview}>
                        {children}
                    </ThemeRootCanvas>
                ),
            },
            categories: {
                navbar: {
                    title: 'Navbar Containers & Elements',
                    components: [
                        'NavbarHeaderBlock',
                        'NavbarAnnouncementBlock',
                        'NavbarBrandElement',
                        'NavbarLinksElement',
                        'NavbarLinkItemElement',
                        'NavbarThemeToggleElement',
                        'NavbarMobileMenuButtonElement',
                        'NavbarActionsElement',
                    ],
                },
                layoutBlocks: {
                    title: 'Custom Structure & Elements',
                    components: [
                        'TailwindButton',
                        'TailwindActionGroup',
                        'TailwindBadgePill',
                        'TailwindSectionBox',
                        'TailwindFlexGridBox',
                        'TailwindHeadingText',
                        'TailwindTextBlock',
                        'TailwindDividerLine',
                        'TailwindMediaBox',
                        'TailwindShapeBlock',
                        'SpacerDivider',
                    ],
                },
            },
            components: ALL_COMPONENTS,
        };
    }

    if (surface === 'footer') {
        return {
            root: {
                render: ({ children }: any) => (
                    <ThemeRootCanvas surface="footer" editorPreview={editorPreview}>
                        {children}
                    </ThemeRootCanvas>
                ),
            },
            categories: {
                footer: {
                    title: 'Footer Structures & Columns',
                    components: [
                        'FooterLayoutBlock',
                        'FooterBrandElement',
                        'FooterLinkColumnElement',
                        'ContactStripBlock',
                        'TailwindContactItem',
                    ],
                },
                layoutBlocks: {
                    title: 'Custom Structure & Elements',
                    components: [
                        'TailwindButton',
                        'TailwindActionGroup',
                        'TailwindBadgePill',
                        'TailwindSectionBox',
                        'TailwindFlexGridBox',
                        'TailwindHeadingText',
                        'TailwindTextBlock',
                        'TailwindDividerLine',
                        'TailwindMediaBox',
                        'TailwindShapeBlock',
                        'RichTextSectionBlock',
                        'SpacerDivider',
                    ],
                },
            },
            components: ALL_COMPONENTS,
        };
    }

    if (surface === 'sidebar') {
        return {
            root: {
                render: ({ children }: any) => (
                    <ThemeRootCanvas surface="sidebar" editorPreview={editorPreview}>
                        {editorPreview ? (
                            <div className="w-full min-h-[520px] p-4 flex justify-center bg-slate-100 dark:bg-slate-950">
                                {children}
                            </div>
                        ) : (
                            <div className="w-full h-full flex flex-col min-h-0">
                                {children}
                            </div>
                        )}
                    </ThemeRootCanvas>
                ),
            },
            categories: {
                sidebar: {
                    title: 'Sidebar & Navigation Elements',
                    components: [
                        'SidebarDrawerBlock',
                        'SidebarHeaderElement',
                        'SidebarLinkGroupElement',
                        'SidebarPortalFooterElement',
                    ],
                },
                layoutBlocks: {
                    title: 'Custom Structure & Elements',
                    components: [
                        'TailwindButton',
                        'TailwindActionGroup',
                        'TailwindBadgePill',
                        'TailwindSectionBox',
                        'TailwindHeadingText',
                        'TailwindTextBlock',
                        'TailwindDividerLine',
                        'TailwindMediaBox',
                        'TailwindShapeBlock',
                        'SpacerDivider',
                    ],
                },
            },
            components: ALL_COMPONENTS,
        };
    }

    if (surface === 'cards') {
        return {
            root: {
                render: ({ children }: any) => (
                    <ThemeRootCanvas>
                        <div className="w-full min-h-[420px] p-6 sm:p-10 flex items-center justify-center bg-slate-100 dark:bg-slate-950">
                            <div className="w-full max-w-md mx-auto">
                                {children}
                            </div>
                        </div>
                    </ThemeRootCanvas>
                ),
            },
            categories: {
                cardFields: {
                    title: 'DB Card Elements (website_tables.psql)',
                    components: [
                        'CardContainerBlock',
                        'CardDataImageBlock',
                        'CardDataBadgeBlock',
                        'CardDataTextBlock',
                        'CardDataActionLinkBlock',
                    ],
                },
                layoutBlocks: {
                    title: 'Tailwind Layout, Text & Styling',
                    components: [
                        'TailwindActionGroup',
                        'TailwindFlexGridBox',
                        'TailwindSectionBox',
                        'TailwindHeadingText',
                        'TailwindTextBlock',
                        'TailwindBadgePill',
                        'TailwindButton',
                        'TailwindDividerLine',
                        'TailwindMediaBox',
                        'TailwindCardBox',
                        'TailwindShapeBlock',
                        'CardShowcaseBlock',
                    ],
                },
            },
            components: ALL_COMPONENTS,
        };
    }

    return {
        root: FULL_THEME_PUCK_CONFIG.root,
        categories: {
            tailwindPrimitives: {
                title: 'Tailwind Elements, Containers & Grid',
                components: [
                    'TailwindSectionBox',
                    'TailwindFlexGridBox',
                    'TailwindHeadingText',
                    'TailwindTextBlock',
                    'TailwindBadgePill',
                    'TailwindButton',
                    'TailwindActionGroup',
                    'TailwindDividerLine',
                    'TailwindChecklistItem',
                    'TailwindLiveStatCard',
                    'TailwindContactItem',
                    'TailwindCardBox',
                    'TailwindMediaBox',
                    'TailwindShapeBlock',
                    'TailwindButtonRow',
                    'DynamicPageHeaderBlock',
                    'ResponsiveSection',
                    'ResponsiveGrid',
                    'SpacerDivider',
                ],
            },
            apiAndModules: {
                title: 'DB API Data & Interactive Modules',
                components: [
                    'DynamicApiCollectionBlock',
                    'DynamicDetailRecordBlock',
                    'CampusModuleBlock',
                ],
            },
            heroAndCta: {
                title: 'Hero & Admissions',
                components: ['HeroCampusBlock', 'FeatureHighlightsBlock', 'SplitShowcaseBlock', 'AdmissionCtaBlock'],
            },
            campusFeeds: {
                title: 'Live Campus Feeds & Cards',
                components: [
                    'DynamicNoticesBlock',
                    'DynamicEventsBlock',
                    'DynamicNewsBlock',
                    'DynamicCoursesBlock',
                    'DynamicTeachersBlock',
                    'DynamicAwardsBlock',
                    'DynamicClubsBlock',
                    'CardShowcaseBlock',
                ],
            },
            content: {
                title: 'Editorial, Support & Desktop App',
                components: ['RichTextSectionBlock', 'ImageBannerBlock', 'FaqAccordionBlock', 'FaqItemBlock', 'DesktopAppDownloadBlock', 'ContactStripBlock'],
            },
        },
        components: ALL_COMPONENTS,
    };
}
