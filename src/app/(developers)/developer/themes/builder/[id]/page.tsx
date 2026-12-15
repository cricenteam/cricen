'use client';
import React, { useContext } from 'react';
import { useParams } from 'next/navigation';
import { Context } from 'src/component/helper/Context';
import PuckThemeStudio from 'src/component/themes/PuckThemeStudio';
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
    const { user } = useContext<any>(Context) || {};
    const themeId = Number(params?.id);

    if (!themeId) {
        return <div className="p-6 text-xs text-secondary">{t("Invalid Theme ID")}</div>;
    }

    return (
        <PuckThemeStudio
            mode="developer"
            themeId={themeId}
            backHref="/developer/themes"
            canEdit={canEditThemes(user)}
        />
    );
}
