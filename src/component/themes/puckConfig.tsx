'use client';
import React from 'react';
import { Config, Viewports } from '@puckeditor/core';
import { ThemeSurface } from 'src/lib/themes/types';
import { useTenantTheme } from 'src/component/themes/TenantThemeContext';
import { calculateColorShades } from 'src/lib/utils/colors';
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
        width: 375,
        height: 'auto',
        label: 'Mobile (375px)',
    },
    {
        width: 768,
        height: 'auto',
        label: 'Tablet (768px)',
    },
    {
        width: 1024,
        height: 'auto',
        label: 'Laptop (1024px)',
    },
    {
        width: 1280,
        height: 'auto',
        label: 'Desktop (1280px)',
    },
    {
        width: '100%',
        height: 'auto',
        label: 'Full Canvas (100%)',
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

function ThemeRootCanvas({ children }: { children: React.ReactNode }) {
    const { designTokens, previewDarkMode } = useTenantTheme();
    const primaryShades = calculateColorShades(designTokens?.primaryColor, '#1e3a8a');
    const secondaryShades = calculateColorShades(designTokens?.secondaryColor, '#0f172a');
    return (
        <div
            className={`${previewDarkMode ? 'dark bg-slate-950 text-slate-100' : 'bg-transparent text-slate-900 dark:text-slate-100'} w-full min-h-full transition-colors`}
            style={{
                ['--primary' as any]: primaryShades.base,
                ['--primary-light' as any]: primaryShades.light,
                ['--primary-dark' as any]: primaryShades.dark,
                ['--secondary' as any]: secondaryShades.base,
                ['--secondary-light' as any]: secondaryShades.light,
                ['--secondary-dark' as any]: secondaryShades.dark,
            }}
        >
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

export function getPuckConfigForSurface(surface: ThemeSurface): Config<any> {
    if (surface === 'navbar') {
        return {
            root: FULL_THEME_PUCK_CONFIG.root,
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
                        'SpacerDivider',
                    ],
                },
            },
            components: ALL_COMPONENTS,
        };
    }

    if (surface === 'footer') {
        return {
            root: FULL_THEME_PUCK_CONFIG.root,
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
                    <ThemeRootCanvas>
                        <div className="w-full min-h-[520px] p-4 flex justify-center bg-slate-100 dark:bg-slate-950">
                            {children}
                        </div>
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
