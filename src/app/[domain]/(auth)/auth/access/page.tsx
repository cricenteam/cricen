'use client';
import React from 'react';
import Link from 'next/link';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';
export default function AccessPortalSelectionPage() {
  const { t } = useTranslation('common');
    const { website, tenantUrl } = useTenantWebsite();
    const accessOptions = [
        {
            title: 'Teacher',
            href: tenantUrl('/auth/access/teacher/login'),
            allowed: website?.is_available_teacher_panel !== false,
        },
        {
            title: 'Control',
            href: tenantUrl('/auth/access/admin/login'),
            allowed: website?.is_available_admin_panel !== false,
        },
        {
            title: 'Officer',
            href: tenantUrl('/auth/access/officer/login'),
            allowed: website?.is_available_officer_panel !== false,
        },
    ].filter((opt) => opt.allowed);
    return (<div className="w-full min-h-screen flex flex-col items-center justify-center py-12 px-4 sm:px-6 lg:px-8 animate-fade-in">
      <div className="w-full max-w-md magic-card p-6 sm:p-8 shadow-xs space-y-6 animate-fade-up">
        
        <div className="text-center space-y-2 border-b border-border pb-5">
          {website?.logo && (
            <img
              src={website.logo}
              alt={website.name || 'Campus Logo'}
              className="h-10 w-auto mx-auto object-contain mb-2"
            />
          )}
          <span className="magic-pill magic-pill-primary">
            {website?.name || t("Administration")}
          </span>
          <h1 className="text-xl sm:text-2xl font-semibold text-fg tracking-tight pt-1">
            {t("Institutional Access")}</h1>
          <p className="text-xs text-fg-muted">
            {t("Select your assigned faculty, admin, or department officer desk.")}</p>
        </div>

        <div className="space-y-2.5">
          {accessOptions.map((option: any) => (<Link key={option.title} href={option.href} className="group flex items-center justify-between gap-3 p-4 rounded-xl border border-border hover:border-primary-border hover:bg-primary-soft bg-bg-subtle transition-all cursor-pointer">
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-fg group-hover:text-primary transition-colors">
                    {option.title}
                  </span>
                  {option.tag && (
                    <span className="magic-pill magic-pill-primary text-[10px] uppercase">
                      {option.tag}
                    </span>
                  )}
                </div>
              </div>
              <span className="text-fg-subtle group-hover:text-primary group-hover:translate-x-0.5 transition-all text-sm">
                &rarr;
              </span>
            </Link>))}
        </div>

        <div className="pt-3 border-t border-border flex items-center justify-between text-xs">
          <Link href={tenantUrl('/auth')} className="font-medium text-fg-muted hover:text-fg transition-colors">
            {"← "}{t("Change Portal")}</Link>
          <Link href={tenantUrl('/')} className="font-medium text-fg-muted hover:text-fg transition-colors">
            {t("Home")}</Link>
        </div>

      </div>
    </div>);
}
