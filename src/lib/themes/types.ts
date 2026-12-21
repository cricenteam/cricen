export type ThemeSurface = 'pages' | 'navbar' | 'footer' | 'sidebar' | 'cards';

export interface ThemeDesignTokens {
    primaryColor?: string;
    secondaryColor?: string;
    accentColor?: string;
    backgroundColor?: string;
    surfaceColor?: string;
    textColor?: string;
    mutedTextColor?: string;
    borderColor?: string;
    headingFont?: 'sans' | 'serif' | 'mono' | string;
    bodyFont?: 'sans' | 'serif' | 'mono' | string;
    containerMaxWidth?: '1024px' | '1152px' | '1280px' | '1440px' | '100%' | string;
    borderRadius?: string;
    buttonRadius?: string;
    customCss?: string;
}

export interface ThemeCardStyles {
    variant?: 'elevated' | 'bordered' | 'glass' | 'minimal' | 'editorial' | 'accent-top';
    borderRadius?: string;
    shadow?: 'none' | 'sm' | 'md' | 'lg' | 'xl';
    padding?: 'compact' | 'normal' | 'spacious';
    hoverEffect?: 'lift' | 'glow' | 'border' | 'none';
    imageAspect?: '16/9' | '4/3' | '1/1' | 'auto';
    badgeStyle?: 'pill' | 'rounded' | 'square';
    backgroundColor?: string;
    borderColor?: string;
    accentColor?: string;
    showImages?: boolean;
    showMeta?: boolean;
    customCss?: string;
    cards?: ThemeCardRecord[];
}

export interface PuckDataShape {
    root: {
        props?: Record<string, any>;
    };
    content: Array<{
        type: string;
        props: Record<string, any>;
    }>;
    zones?: Record<string, Array<{
        type: string;
        props: Record<string, any>;
    }>>;
}

export interface ThemePageRecord {
    id: number;
    website_id?: number;
    theme_id?: number;
    custom_theme_id?: number;
    creator_theme_id?: number;
    source_theme_page_id?: number | null;
    title: string;
    slug: string;
    page_type: string;
    puck_data: PuckDataShape;
    meta_title?: string | null;
    meta_description?: string | null;
    is_homepage: boolean;
    is_published: boolean;
    sort_order: number;
    created_at?: string;
    updated_at?: string;
}

export interface ThemeCardRecord {
    id: number;
    theme_id?: number;
    creator_theme_id?: number;
    source_theme_card_id?: number | null;
    title: string;
    card_key: string;
    source_table: string;
    description?: string | null;
    puck_data: PuckDataShape;
    is_active: boolean;
    sort_order: number;
    created_at?: string;
    updated_at?: string;
}

export interface ThemeImageRecord {
    id: number;
    theme_id: number;
    title: string;
    image: string;
    image_id: string;
    created_by_developer_id?: number | null;
    created_at?: string;
    updated_at?: string;
}

export interface ThemeRecord {
    id: number;
    name: string;
    slug: string;
    category: string;
    description?: string | null;
    cover_image?: string | null;
    cover_image_id?: string | null;
    image?: string | null;
    image_id?: string | null;
    status: 'draft' | 'published' | 'archived';
    is_published: boolean;
    is_active: boolean;
    is_featured?: boolean;
    is_default?: boolean;
    created_by_developer_id?: number | null;
    updated_by_developer_id?: number | null;
    created_by_name?: string | null;
    published_at?: string | null;
    design_tokens: ThemeDesignTokens;
    navbar_data: PuckDataShape;
    footer_data: PuckDataShape;
    sidebar_data: PuckDataShape;
    card_styles: ThemeCardStyles;
    announcement_card?: Record<string, any>;
    config?: Record<string, any>;
    pages?: ThemePageRecord[];
    pages_count?: number;
    cards?: ThemeCardRecord[];
    cards_count?: number;
    images?: ThemeImageRecord[];
    created_at?: string;
    updated_at?: string;
}

export interface CreatorThemeRecord {
    id: number;
    creator_id: number;
    website_id?: number | null;
    website_name?: string | null;
    website_slug?: string | null;
    theme_id?: number | null;
    source_theme_id?: number | null;
    source_theme_name?: string | null;
    name: string;
    slug: string;
    category: string;
    description?: string | null;
    cover_image?: string | null;
    cover_image_id?: string | null;
    image?: string | null;
    image_id?: string | null;
    design_tokens: ThemeDesignTokens;
    navbar_data: PuckDataShape;
    footer_data: PuckDataShape;
    sidebar_data: PuckDataShape;
    card_styles: ThemeCardStyles;
    announcement_card?: Record<string, any>;
    is_active: boolean;
    is_default_theme?: boolean;
    pages?: ThemePageRecord[];
    pages_count?: number;
    cards?: ThemeCardRecord[];
    cards_count?: number;
    images?: ThemeImageRecord[];
    created_at?: string;
    updated_at?: string;
}

export const DEFAULT_DESIGN_TOKENS: ThemeDesignTokens = {
    primaryColor: '#1e40af',
    secondaryColor: '#0f172a',
    accentColor: '#f59e0b',
    backgroundColor: '#f8fafc',
    surfaceColor: '#ffffff',
    textColor: '#0f172a',
    mutedTextColor: '#475569',
    borderColor: '#e2e8f0',
    headingFont: 'sans',
    bodyFont: 'sans',
    containerMaxWidth: '1280px',
    borderRadius: '16px',
    buttonRadius: '12px',
    customCss: '',
};

export const DEFAULT_CARD_STYLES: ThemeCardStyles = {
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

export function emptyPuckData(rootProps: Record<string, any> = {}): PuckDataShape {
    return {
        root: { props: rootProps },
        content: [],
        zones: {},
    };
}

export function normalizePuckData(raw: any): PuckDataShape {
    let parsed = raw;
    if (typeof raw === 'string') {
        try {
            parsed = JSON.parse(raw);
        } catch {
            parsed = null;
        }
    }
    if (!parsed || typeof parsed !== 'object') {
        return emptyPuckData();
    }
    return {
        root: parsed.root && typeof parsed.root === 'object'
            ? { props: parsed.root.props || {} }
            : { props: {} },
        content: Array.isArray(parsed.content) ? parsed.content : [],
        zones: parsed.zones && typeof parsed.zones === 'object' ? parsed.zones : {},
    };
}
