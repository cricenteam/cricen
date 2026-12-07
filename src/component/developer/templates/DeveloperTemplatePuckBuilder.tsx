'use client';
import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import PuckDocumentStudio from 'src/component/templates/PuckDocumentStudio';
import IdCardPuckStudio from 'src/component/templates/IdCardPuckStudio';
import { isIdCardTaskKey } from 'src/lib/templates/idCardPuckStarter';

export default function DeveloperTemplatePuckBuilder({
    taskKey,
    exitUrl,
    title = 'Template Studio',
}: {
    taskKey: string;
    exitUrl: string;
    title?: string;
}) {
    const params: any = useParams();
    const router = useRouter();
    const id = params?.id;

    const [template, setTemplate] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!id) return;
        let cancelled = false;
        setLoading(true);
        fetch(`/api/marketing/developer/templates/${id}?task=${encodeURIComponent(taskKey)}`, { cache: 'no-store' })
            .then((r) => r.json())
            .then((data) => {
                if (cancelled) return;
                if (data.success && data.record) {
                    setTemplate(data.record);
                } else {
                    setError(data.error || `${title} not found`);
                }
            })
            .catch((e) => {
                if (!cancelled) setError(e.message || 'Error fetching template');
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [id, taskKey, title]);

    const handleSave = async (payload: any) => {
        const res = await fetch(`/api/marketing/developer/templates/${id}?task=${encodeURIComponent(taskKey)}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
            throw new Error(data.error || 'Failed to save template');
        }
    };

    if (loading) {
        return (
            <div className="h-screen w-screen flex flex-col items-center justify-center bg-slate-950 text-slate-300 text-xs gap-2">
                <span className="font-mono uppercase tracking-wider text-sky-400">{title}</span>
                <span>Loading Puck Document Studio...</span>
            </div>
        );
    }

    if (error || !template) {
        return (
            <div className="h-screen w-screen flex flex-col items-center justify-center bg-slate-950 text-slate-200 gap-3 p-6 text-center">
                <h2 className="text-base font-semibold text-white">{error || 'Template not found'}</h2>
                <button
                    type="button"
                    onClick={() => router.push(exitUrl)}
                    className="px-3 py-1.5 rounded bg-sky-600 hover:bg-sky-500 text-white font-medium text-xs cursor-pointer"
                >
                    Return to Templates
                </button>
            </div>
        );
    }

    if (isIdCardTaskKey(taskKey)) {
        return (
            <IdCardPuckStudio
                mode="developer"
                initialTemplate={template}
                taskKey={taskKey}
                onSave={handleSave}
                onExitUrl={exitUrl}
            />
        );
    }

    return (
        <PuckDocumentStudio
            mode="developer"
            initialTemplate={template}
            taskKey={taskKey}
            onSave={handleSave}
            onExitUrl={exitUrl}
        />
    );
}
