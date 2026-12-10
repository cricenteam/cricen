'use client';
import React, { useEffect, useState, use } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import PuckDocumentStudio from 'src/component/templates/PuckDocumentStudio';

export default function StaffPosterStudioPage({ params: paramsPromise }: any) {
    const params: any = use(paramsPromise);
    const router = useRouter();
    const { getApiEndpoint, tenantUrl } = useTenantWebsite();
    const [loading, setLoading] = useState<any>(true);
    const [poster, setPoster] = useState<any>(null);
    const posterId = params?.id;

    useEffect(() => {
        async function loadPoster() {
            if (!posterId) return;
            setLoading(true);
            try {
                const res = await fetch(getApiEndpoint(`staff/panel/posters/${posterId}`), { cache: 'no-store' });
                const data = await res.json();
                if (res.ok && data.success && data.poster) {
                    setPoster(data.poster);
                } else {
                    toast.error(data.error || 'Failed to load poster.');
                    router.push(tenantUrl('/staff-panel/posters'));
                }
            } catch {
                toast.error('Network error loading poster.');
                router.push(tenantUrl('/staff-panel/posters'));
            } finally {
                setLoading(false);
            }
        }
        loadPoster();
    }, [posterId, getApiEndpoint, router, tenantUrl]);

    const handleSave = async (payload: any) => {
        const isNew = !poster?.id || poster.id === 'new';
        const url = isNew
            ? getApiEndpoint('staff/panel/posters')
            : getApiEndpoint(`staff/panel/posters/${poster.id}`);
        const res = await fetch(url, {
            method: isNew ? 'POST' : 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name: payload.name,
                description: payload.description,
                dimension_width: payload.dimension_width,
                dimension_height: payload.dimension_height,
                dimension_unit: payload.dimension_unit,
                puck_data: payload.puck_data,
                custom_puck_data: payload.custom_puck_data,
            }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
            throw new Error(data.error || 'Failed to save poster');
        }
        if (isNew && data.poster?.id) {
            setPoster(data.poster);
            router.replace(tenantUrl(`/staff-panel/posters/studio/${data.poster.id}`));
        }
    };

    if (loading) {
        return (
            <div className="w-full h-screen flex flex-col items-center justify-center bg-slate-950 text-slate-300">
                <div className="text-xs uppercase tracking-wider font-semibold animate-pulse text-primary-light">
                    Loading Poster Puck Studio...
                </div>
            </div>
        );
    }

    return (
        <PuckDocumentStudio
            mode="staff"
            initialTemplate={poster}
            taskKey="poster"
            supportsBackSide={false}
            onSave={handleSave}
            onExitUrl={tenantUrl('/staff-panel/posters')}
        />
    );
}
