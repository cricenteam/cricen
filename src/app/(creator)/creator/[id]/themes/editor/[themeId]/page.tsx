'use client';
import React from 'react';
import { useParams } from 'next/navigation';
import PuckThemeStudio from 'src/component/themes/PuckThemeStudio';
import useTranslation from 'next-translate/useTranslation';

export default function CreatorThemeEditorPage() {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const creatorId = params?.id;
    const themeId = Number(params?.themeId);

    if (!themeId) {
        return <div className="p-6 text-xs text-secondary">{t("Invalid Theme ID")}</div>;
    }

    return (
        <PuckThemeStudio
            mode="creator"
            themeId={themeId}
            creatorId={creatorId}
            backHref={`/creator/${creatorId}/themes`}
            canEdit={true}
        />
    );
}
