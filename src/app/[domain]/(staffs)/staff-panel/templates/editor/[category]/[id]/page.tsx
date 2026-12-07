'use client';
import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import PuckDocumentStudio from 'src/component/templates/PuckDocumentStudio';
import IdCardPuckStudio from 'src/component/templates/IdCardPuckStudio';
import { isIdCardTaskKey } from 'src/lib/templates/idCardPuckStarter';

const CATEGORY_BACK_ROUTE: Record<string, string> = {
    student_id_card: '/staff-panel/student-id-card-templates',
    teacher_id_card: '/staff-panel/teacher-id-card-templates',
    officer_id_card: '/staff-panel/officer-id-card-templates',
    tc: '/staff-panel/tc-templates',
    testimonial: '/staff-panel/testimonial-templates',
    certificate: '/staff-panel/certificate-templates',
    payment_receipt: '/staff-panel/payment-receipt-templates',
    admit_card: '/staff-panel/admit-card-templates',
    poster: '/staff-panel/poster-templates',
};

export default function StaffDocumentTemplatePuckEditorPage() {
    const params: any = useParams();
    const router = useRouter();
    const { getApiEndpoint } = useTenantWebsite();

    const category = decodeURIComponent(String(params?.category || 'student_id_card'));
    const id = params?.id;
    const backHref = CATEGORY_BACK_ROUTE[category] || '/staff-panel';

    const [loading, setLoading] = useState(true);
    const [template, setTemplate] = useState<any>(null);
    const [taskKey, setTaskKey] = useState<string>(category);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!id) return;
        let cancelled = false;
        setLoading(true);
        fetch(getApiEndpoint(`staff/panel/templates?category=${encodeURIComponent(category)}&id=${encodeURIComponent(String(id))}`), { cache: 'no-store' })
            .then((r) => r.json())
            .then((data) => {
                if (cancelled) return;
                if (data.success && data.record) {
                    setTemplate(data.record);
                    setTaskKey(data.task_key || data.record.task_key || category);
                } else {
                    setError(data.error || 'Template not found');
                }
            })
            .catch((e) => {
                if (!cancelled) setError(e.message || 'Failed to load template');
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [id, category, getApiEndpoint]);

    const handleSave = async (payload: any) => {
        const res = await fetch(getApiEndpoint('staff/panel/templates'), {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                id: Number(id),
                category,
                name: payload.name,
                description: payload.description,
                dimension_width: payload.dimension_width,
                dimension_height: payload.dimension_height,
                dimension_unit: payload.dimension_unit,
                custom_puck_data: payload.custom_puck_data,
                custom_puck_back_data: payload.custom_puck_back_data,
            }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
            throw new Error(data.error || 'Failed to save template');
        }
    };

    if (loading) {
        return (
            <div className="h-screen w-screen flex items-center justify-center bg-slate-950 text-slate-300 text-xs">
                Loading School Document Puck Studio...
            </div>
        );
    }

    if (error || !template) {
        return (
            <div className="h-screen w-screen flex flex-col items-center justify-center bg-slate-950 text-slate-200 gap-3 p-6 text-center text-xs">
                <h2 className="text-sm font-semibold text-white">{error || 'Template not found'}</h2>
                <button
                    type="button"
                    onClick={() => router.push(backHref)}
                    className="px-3 py-1.5 rounded bg-sky-600 text-white font-medium cursor-pointer"
                >
                    Back to Templates
                </button>
            </div>
        );
    }

    if (isIdCardTaskKey(taskKey || category)) {
        return (
            <IdCardPuckStudio
                mode="staff"
                initialTemplate={template}
                taskKey={taskKey}
                onSave={handleSave}
                onExitUrl={backHref}
            />
        );
    }

    return (
        <PuckDocumentStudio
            mode="staff"
            initialTemplate={template}
            taskKey={taskKey}
            onSave={handleSave}
            onExitUrl={backHref}
        />
    );
}
