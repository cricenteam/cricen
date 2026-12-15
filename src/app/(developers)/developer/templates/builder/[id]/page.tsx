'use client';
import React, { useEffect, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import useTranslation from 'next-translate/useTranslation';
const TASK_ROUTE_MAP: any = {
    student_id: '/developer/templates/student-id-card/builder',
    student_id_card: '/developer/templates/student-id-card/builder',
    teacher_id: '/developer/templates/teacher-id-card/builder',
    teacher_id_card: '/developer/templates/teacher-id-card/builder',
    officer_id: '/developer/templates/officer-id-card/builder',
    officer_id_card: '/developer/templates/officer-id-card/builder',
    club_member_card: '/developer/templates/club-member-card/builder',
    'club-member-card': '/developer/templates/club-member-card/builder',
    developer_id: '/developer/templates/developer-id-card/builder',
    developer_id_card: '/developer/templates/developer-id-card/builder',
    student_tc: '/developer/templates/tc/builder',
    tc: '/developer/templates/tc/builder',
    student_testimonial: '/developer/templates/testimonial/builder',
    testimonial: '/developer/templates/testimonial/builder',
    student_certificate: '/developer/templates/certificate/builder',
    certificate: '/developer/templates/certificate/builder',
    payment_receipt: '/developer/templates/payment-receipt/builder',
    poster: '/developer/templates/poster/builder',
    admit_card: '/developer/templates/admit-card/builder',
    'admit-card': '/developer/templates/admit-card/builder',
    admit_card_templetes: '/developer/templates/admit-card/builder',
    admit_card_templates: '/developer/templates/admit-card/builder',
};
export default function GenericBuilderDispatcherPage() {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const searchParams = useSearchParams();
    const router = useRouter();
    const id = params?.id;
    const taskQuery = searchParams.get('task') || searchParams.get('category');
    const [status, setStatus] = useState<any>('Resolving template studio...');
    const [error, setError] = useState<any>(null);
    useEffect(() => {
        async function dispatch() {
            if (!id)
                return;
            if (taskQuery && TASK_ROUTE_MAP[taskQuery]) {
                router.replace(`${TASK_ROUTE_MAP[taskQuery]}/${id}`);
                return;
            }
            try {
                const res = await fetch(`/api/marketing/developer/templates/${id}`);
                const data = await res.json();
                if (data.success && data.task && data.task.key) {
                    const targetPrefix = TASK_ROUTE_MAP[data.task.key] || TASK_ROUTE_MAP[data.task.category];
                    if (targetPrefix) {
                        router.replace(`${targetPrefix}/${id}`);
                        return;
                    }
                }
                setError(data.error || 'Could not locate template studio for this task');
            }
            catch (e: any) {
                setError(e.message || 'Error locating template');
            }
        }
        dispatch();
    }, [id, taskQuery, router]);
    if (error) {
        return (<div className="h-screen w-full flex flex-col items-center justify-center bg-slate-950 text-slate-200 gap-3 p-6 text-center">
        <span className="text-[10px] uppercase font-semibold text-secondary bg-secondary/90 border border-secondary px-2 py-0.5 rounded">
          {t("Builder Routing Error")}</span>
        <h2 className="text-base font-semibold text-white">{error}</h2>
        <button type="button" onClick={() => router.push('/developer/templates/student-id-card')} className="px-3 py-1.5 rounded bg-primary hover:bg-primary text-white font-medium text-xs transition-colors cursor-pointer">
          {t("Return to Templates")}</button>
      </div>);
    }
    return (<div className="h-screen w-full flex flex-col items-center justify-center bg-slate-950 text-slate-400 gap-2">
      <span className="text-xs font-mono uppercase tracking-wider text-primary">{t("Template Studio Dispatcher")}</span>
      <p className="text-xs text-slate-500">{status}</p>
    </div>);
}
