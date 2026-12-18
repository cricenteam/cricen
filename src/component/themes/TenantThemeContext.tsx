'use client';
import React, { createContext, useContext, useMemo, useState, useEffect, useCallback } from 'react';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import {
    CreatorThemeRecord,
    DEFAULT_CARD_STYLES,
    DEFAULT_DESIGN_TOKENS,
    ThemeCardRecord,
    ThemeCardStyles,
    ThemeDesignTokens,
    ThemePageRecord,
} from 'src/lib/themes/types';
import { matchThemePageByPath } from 'src/lib/themes/homePagesPreset';
import { calculateColorShades } from 'src/lib/utils/colors';
import { getWebsiteFontStack, buildGoogleFontsStylesheetUrl } from 'src/lib/themes/fonts';

export interface TenantThemeContextValue {
    activeTheme: CreatorThemeRecord | null;
    hasCustomTheme: boolean;
    designTokens: ThemeDesignTokens;
    cardStyles: ThemeCardStyles;
    pages: ThemePageRecord[];
    findPageBySlug: (slug: string) => ThemePageRecord | null;
    cards: ThemeCardRecord[];
    findCardByKey: (cardKey: string) => ThemeCardRecord | null;
    homepage: ThemePageRecord | null;
    refreshTheme: () => Promise<void>;
    previewDarkMode?: boolean;
}

const DEFAULT_CONTEXT_VALUE: TenantThemeContextValue = {
    activeTheme: null,
    hasCustomTheme: false,
    designTokens: DEFAULT_DESIGN_TOKENS,
    cardStyles: DEFAULT_CARD_STYLES,
    pages: [],
    findPageBySlug: () => null,
    cards: [],
    findCardByKey: () => null,
    homepage: null,
    refreshTheme: async () => {},
    previewDarkMode: false,
};

export const TenantThemeContext = createContext<TenantThemeContextValue>(DEFAULT_CONTEXT_VALUE);

export function useTenantTheme(): TenantThemeContextValue {
    return useContext(TenantThemeContext) || DEFAULT_CONTEXT_VALUE;
}

/**
 * Computes consistent card classes & inline styles when an active custom theme
 * is loaded on the public tenant frontend ((home) route group only).
 * In panels (staff/student/teacher/officer/learner) TenantThemeProvider is absent,
 * so this returns empty overrides and preserves default panel UI untouched.
 */
export function useThemeCardStyle() {
    const { hasCustomTheme, cardStyles, designTokens } = useTenantTheme();

    return useMemo(() => {
        if (!hasCustomTheme) {
            return {
                isCustom: false,
                cardStyles: DEFAULT_CARD_STYLES,
                cardClassName: '',
                cardStyle: undefined as React.CSSProperties | undefined,
                paddingClassName: '',
                badgeClassName: '',
                imageAspectClass: 'aspect-[16/9]',
                showImages: true,
                showMeta: true,
            };
        }

        const variant = cardStyles.variant || 'elevated';
        const shadowMap: Record<string, string> = {
            none: 'shadow-none',
            sm: 'shadow-xs',
            md: 'shadow-md',
            lg: 'shadow-lg',
            xl: 'shadow-xl',
        };
        const hoverMap: Record<string, string> = {
            lift: 'hover:-translate-y-1 hover:shadow-lg transition-transform duration-200',
            glow: 'hover:shadow-xl hover:shadow-primary/15 transition-shadow duration-200',
            border: 'hover:border-primary transition-colors duration-200',
            none: '',
        };
        const paddingMap: Record<string, string> = {
            compact: '!p-3 sm:!p-3.5',
            normal: '',
            spacious: '!p-5 sm:!p-6',
        };
        const aspectMap: Record<string, string> = {
            '16/9': 'aspect-[16/9]',
            '4/3': 'aspect-[4/3]',
            '1/1': 'aspect-square',
            auto: 'aspect-auto',
        };
        const badgeMap: Record<string, string> = {
            pill: 'rounded-full',
            rounded: 'rounded-md',
            square: 'rounded-none',
        };

        let variantClasses = '';
        if (variant === 'bordered') {
            variantClasses = 'border-2 shadow-none';
        } else if (variant === 'glass') {
            variantClasses = 'bg-white/75 dark:bg-slate-900/70 backdrop-blur-md border border-white/60 dark:border-slate-700/60';
        } else if (variant === 'minimal') {
            variantClasses = 'border-transparent bg-transparent dark:bg-transparent shadow-none hover:bg-white dark:hover:bg-slate-900';
        } else if (variant === 'editorial') {
            variantClasses = 'border-t-2 border-x-0 border-b border-slate-200 dark:border-slate-800 rounded-none shadow-none';
        } else if (variant === 'accent-top') {
            variantClasses = 'border-t-4 border-t-primary';
        }

        const radius = variant === 'editorial' ? '0px' : (cardStyles.borderRadius || designTokens.borderRadius || '16px');
        const inlineStyle: React.CSSProperties & Record<string, any> = {
            borderRadius: radius,
        };
        if (cardStyles.backgroundColor) inlineStyle['--theme-card-bg'] = cardStyles.backgroundColor;
        if (cardStyles.borderColor) inlineStyle.borderColor = cardStyles.borderColor;
        if (variant === 'accent-top' && (cardStyles.accentColor || designTokens.primaryColor)) {
            inlineStyle.borderTopColor = cardStyles.accentColor || designTokens.primaryColor;
        }

        return {
            isCustom: true,
            cardStyles,
            cardClassName: [
                'tenant-themed-card',
                shadowMap[cardStyles.shadow || 'sm'] || '',
                hoverMap[cardStyles.hoverEffect || 'lift'] || '',
                variantClasses,
            ].filter(Boolean).join(' '),
            cardStyle: inlineStyle,
            paddingClassName: paddingMap[cardStyles.padding || 'normal'] || '',
            badgeClassName: badgeMap[cardStyles.badgeStyle || 'pill'] || 'rounded-full',
            imageAspectClass: aspectMap[cardStyles.imageAspect || '16/9'] || 'aspect-[16/9]',
            showImages: cardStyles.showImages !== false,
            showMeta: cardStyles.showMeta !== false,
        };
    }, [hasCustomTheme, cardStyles, designTokens]);
}

function buildFontStack(font?: string): string {
    return getWebsiteFontStack(font, 'Inter');
}

export function TenantThemeProvider({
    children,
    initialTheme = null,
    domainSlug = '',
    previewDarkMode = false,
}: {
    children: React.ReactNode;
    initialTheme?: CreatorThemeRecord | null;
    domainSlug?: string;
    previewDarkMode?: boolean;
}) {
    const [activeTheme, setActiveTheme] = useState<CreatorThemeRecord | null>(initialTheme);
    const websiteCtx = useContext(TenantWebsiteContext);

    useEffect(() => {
        setActiveTheme(initialTheme);
    }, [initialTheme]);

    const refreshTheme = useCallback(async () => {
        if (!domainSlug) return;
        try {
            const res = await fetch(`/api/${encodeURIComponent(domainSlug)}/theme`, { cache: 'no-store' });
            if (res.ok) {
                const json = await res.json();
                if (json.success) {
                    setActiveTheme(json.theme || null);
                }
            }
        } catch (err) {
            console.warn('Failed to refresh tenant theme:', err);
        }
    }, [domainSlug]);

    const designTokens = useMemo<ThemeDesignTokens>(() => {
        const merged = { ...DEFAULT_DESIGN_TOKENS, ...(activeTheme?.design_tokens || {}) };
        if (activeTheme?.is_default_theme) {
            if (websiteCtx?.website?.primary_color) {
                merged.primaryColor = websiteCtx.website.primary_color;
            }
            if (websiteCtx?.website?.secondary_color) {
                merged.secondaryColor = websiteCtx.website.secondary_color;
            }
        }
        return merged;
    }, [activeTheme, websiteCtx?.website?.primary_color, websiteCtx?.website?.secondary_color]);
    const cardStyles = useMemo<ThemeCardStyles>(
        () => ({ ...DEFAULT_CARD_STYLES, ...(activeTheme?.card_styles || {}) }),
        [activeTheme]
    );
    const pages = useMemo<ThemePageRecord[]>(
        () => (Array.isArray(activeTheme?.pages) ? activeTheme!.pages : []),
        [activeTheme]
    );
    const cards = useMemo<ThemeCardRecord[]>(
        () => (Array.isArray(activeTheme?.cards) ? activeTheme!.cards : []),
        [activeTheme]
    );

    const homepage = useMemo(() => {
        if (!pages.length) return null;
        return (
            pages.find((p) => p.is_homepage && p.is_published) ||
            pages.find((p) => (p.slug === 'home' || p.page_type === 'home') && p.is_published) ||
            null
        );
    }, [pages]);

    const findPageBySlug = useCallback(
        (slug: string) => {
            const matched = matchThemePageByPath(pages, slug);
            return matched ? matched.page : null;
        },
        [pages]
    );

    const findCardByKey = useCallback(
        (cardKey: string) => {
            const key = String(cardKey || '').trim().toLowerCase();
            if (!key) return null;
            return cards.find((c) => c.card_key === key && c.is_active !== false) || null;
        },
        [cards]
    );

    const hasCustomTheme = Boolean(activeTheme && activeTheme.id);

    const scopedStyles = useMemo(() => {
        if (!hasCustomTheme) return '';
        const primaryShades = calculateColorShades(designTokens.primaryColor, '#1e40af');
        const secondaryShades = calculateColorShades(designTokens.secondaryColor, '#0f172a');
        const hasExplicitBodyFont = Boolean(designTokens.bodyFont && designTokens.bodyFont !== 'sans');
        const hasExplicitHeadingFont = Boolean(designTokens.headingFont && designTokens.headingFont !== 'sans');
        const headingStack = hasExplicitHeadingFont
            ? buildFontStack(designTokens.headingFont)
            : `var(--website-font-heading, ${buildFontStack(designTokens.headingFont)})`;
        const bodyStack = hasExplicitBodyFont
            ? buildFontStack(designTokens.bodyFont)
            : `var(--website-font-body, ${buildFontStack(designTokens.bodyFont)})`;
        const customCss = [designTokens.customCss || '', cardStyles.customCss || ''].filter(Boolean).join('\n');

        return `
          .tenant-home-theme-scope {
            --primary: ${primaryShades.base};
            --primary-light: ${primaryShades.light};
            --primary-dark: ${primaryShades.dark};
            --secondary: ${secondaryShades.base};
            --secondary-light: ${secondaryShades.light};
            --secondary-dark: ${secondaryShades.dark};
            --theme-accent: ${designTokens.accentColor || '#f59e0b'};
            --theme-bg: ${designTokens.backgroundColor || '#f8fafc'};
            --theme-surface: ${designTokens.surfaceColor || '#ffffff'};
            --theme-text: ${designTokens.textColor || '#0f172a'};
            --theme-muted: ${designTokens.mutedTextColor || '#475569'};
            --theme-border: ${designTokens.borderColor || '#e2e8f0'};
            --theme-radius: ${designTokens.borderRadius || '16px'};
            --theme-btn-radius: ${designTokens.buttonRadius || '12px'};
            background-color: var(--theme-bg);
            color: var(--theme-text);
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
          .tenant-home-theme-scope .tenant-themed-card {
            background-color: var(--theme-card-bg, var(--theme-surface));
            border-color: var(--theme-border);
          }
          html.dark .tenant-home-theme-scope .tenant-themed-card,
          .tenant-home-theme-scope.dark .tenant-themed-card {
            background-color: #0f172a;
            border-color: #1e293b;
            color: #f1f5f9;
          }
          .tenant-home-theme-scope h1,
          .tenant-home-theme-scope h2,
          .tenant-home-theme-scope h3,
          .tenant-home-theme-scope h4 {
            font-family: ${headingStack};
          }
          ${customCss}
        `;
    }, [hasCustomTheme, designTokens, cardStyles]);

    const themeGoogleFontsUrl = useMemo(() => {
        if (!hasCustomTheme) return null;
        return buildGoogleFontsStylesheetUrl([designTokens.bodyFont, designTokens.headingFont]);
    }, [hasCustomTheme, designTokens.bodyFont, designTokens.headingFont]);

    const value = useMemo<TenantThemeContextValue>(
        () => ({
            activeTheme,
            hasCustomTheme,
            designTokens,
            cardStyles,
            pages,
            findPageBySlug,
            cards,
            findCardByKey,
            homepage,
            refreshTheme,
            previewDarkMode,
        }),
        [activeTheme, hasCustomTheme, designTokens, cardStyles, pages, findPageBySlug, cards, findCardByKey, homepage, refreshTheme, previewDarkMode]
    );

    return (
        <TenantThemeContext.Provider value={value}>
            {themeGoogleFontsUrl && <link rel="stylesheet" href={themeGoogleFontsUrl} />}
            {hasCustomTheme && scopedStyles && (
                <style dangerouslySetInnerHTML={{ __html: scopedStyles }} />
            )}
            <div className={hasCustomTheme ? `tenant-home-theme-scope ${previewDarkMode ? 'dark' : ''} w-full flex-1 flex flex-col` : `${previewDarkMode ? 'dark' : ''} w-full flex-1 flex flex-col`}>
                {children}
            </div>
        </TenantThemeContext.Provider>
    );
}
