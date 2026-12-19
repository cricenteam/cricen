import { z } from 'zod';

export type ModularFileKind = 'layout' | 'partial' | 'page' | 'style';

export interface DataBindingSpec {
    as: string;
    api: string;
    filters?: Record<string, string | number | boolean>;
    single?: boolean;
}

export interface ThemeFileRecord {
    id: number;
    theme_id?: number;
    website_id?: number;
    custom_theme_id?: number;
    source_file_id?: number | null;
    folder_path: string;
    file_name: string;
    file_kind: ModularFileKind;
    route_path?: string | null;
    layout_file_id?: number | null;
    data_bindings: DataBindingSpec[];
    content: string;
    meta_title?: string | null;
    meta_description?: string | null;
    is_homepage: boolean;
    is_published: boolean;
    sort_order: number;
    created_at?: string;
    updated_at?: string;
}

export interface RouteMatchResult {
    file: ThemeFileRecord;
    params: Record<string, string>;
}

export interface ModularThemeRenderInput {
    pageFile: ThemeFileRecord;
    allFiles: ThemeFileRecord[];
    data: Record<string, any>;
    website: Record<string, any>;
    params: Record<string, string>;
    designTokens?: Record<string, any>;
}

export const DataBindingSpecSchema = z.object({
    as: z
        .string()
        .trim()
        .min(1, 'Binding variable alias "as" is required')
        .max(64)
        .regex(/^[a-zA-Z_][a-zA-Z0-9_]*$/, 'Alias must be a valid identifier'),
    api: z.string().trim().min(1, 'Endpoint path "api" is required').max(255),
    filters: z
        .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
        .optional()
        .default({}),
    single: z.boolean().optional().default(false),
});

export const ModularFileCreateSchema = z.object({
    folder_path: z
        .string()
        .trim()
        .min(1)
        .max(120)
        .regex(/^[a-z0-9/_-]+$/i, 'Invalid folder_path')
        .default('pages'),
    file_name: z
        .string()
        .trim()
        .min(1, 'file_name is required')
        .max(150)
        .regex(/^[a-z0-9._-]+$/i, 'Invalid file_name'),
    file_kind: z.enum(['layout', 'partial', 'page', 'style']),
    route_path: z
        .string()
        .trim()
        .max(255)
        .optional()
        .nullable()
        .transform((v) => (v && v.trim() ? v.trim() : null)),
    layout_file_id: z.coerce.number().int().positive().optional().nullable(),
    data_bindings: z.array(DataBindingSpecSchema).optional().default([]),
    content: z.string().max(500_000).optional().default(''),
    meta_title: z.string().trim().max(255).optional().nullable(),
    meta_description: z.string().trim().max(1000).optional().nullable(),
    is_homepage: z.boolean().optional().default(false),
    is_published: z.boolean().optional().default(true),
    sort_order: z.coerce.number().int().min(0).max(9999).optional().default(0),
});

export const ModularFileUpdateSchema = ModularFileCreateSchema.partial();
