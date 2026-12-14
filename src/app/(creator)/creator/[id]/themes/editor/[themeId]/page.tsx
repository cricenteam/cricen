'use client';
import React from 'react';
import { useParams } from 'next/navigation';
import PuckThemeStudio from 'src/component/themes/PuckThemeStudio';

export default function CreatorThemeEditorPage() {
    const params: any = useParams();
    const creatorId = params?.id;
    const themeId = Number(params?.themeId);

    if (!themeId) {
        return <div className="p-6 text-xs text-secondary">Invalid Theme ID</div>;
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
