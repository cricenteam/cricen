'use client';
import React, { useContext, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { Context } from 'src/component/helper/Context';
import PuckThemeStudio from 'src/component/themes/PuckThemeStudio';
import ModularThemeStudio from 'src/component/themes/ModularThemeStudio';
import useTranslation from 'next-translate/useTranslation';

function canEditThemes(user: any): boolean {
    if (!user) return false;
    const isOwner = Number(user.id) === 1 || String(user.email || '').toLowerCase() === 'tanvir004006@gmail.com';
    if (isOwner) return true;
    const perm = user.permissionsMap?.themes || user.permissionsMap?.theme;
    if (perm) return Boolean(perm.can_edit || perm.can_create);
    const perms = (user.permissions || []).map((x: any) => String(x).toLowerCase().trim());
    return perms.includes('themes') || perms.includes('theme');
}

export default function DeveloperThemeBuilderPage() {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const searchParams = useSearchParams();
    const { user } = useContext<any>(Context) || {};
    const themeId = Number(params?.id);
    const [studioMode, setStudioMode] = useState<'modular' | 'visual'>(
        searchParams?.get('editor') === 'visual' ? 'visual' : 'modular'
    );

    if (!themeId) {
        return <div className="p-6 text-xs text-secondary">{t("Invalid Theme ID")}</div>;
    }

    if (studioMode === 'modular') {
        return (
            <ModularThemeStudio
                mode="developer"
                themeId={themeId}
                backHref="/developer/themes"
                canEdit={canEditThemes(user)}
                onSwitchToVisual={() => setStudioMode('visual')}
            />
        );
    }

    return (
        <div className="flex flex-col min-h-screen bg-bg text-fg">
            <div className="px-4 py-1.5 bg-surface text-fg border-b border-border flex items-center justify-between text-xs">
                <span className="font-medium">Visual Theme Studio (Legacy Puck Blocks)</span>
                <button
                    type="button"
                    onClick={() => setStudioMode('modular')}
                    className="magic-btn-primary px-2.5 py-1 text-xs font-semibold cursor-pointer"
                >
                    Switch to Modular Code IDE
                </button>
            </div>
            <PuckThemeStudio
                mode="developer"
                themeId={themeId}
                backHref="/developer/themes"
                canEdit={canEditThemes(user)}
            />
        </div>
    );
}
