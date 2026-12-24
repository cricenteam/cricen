'use client';
import React, { useContext, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import useTranslation from 'next-translate/useTranslation';
import { FiChevronRight, FiDollarSign } from 'react-icons/fi';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';

const FINANCE_CATEGORIES = [
  {
    key: 'adjust',
    label: '1. Fee Adjustments',
    items: [
      { label: 'Education Configure', href: '/officer/fees-education-configure', slugs: ['fees-education-configure', 'fees'] },
      { label: 'Education Dues', href: '/officer/fees-education-make', slugs: ['fees-education-make', 'fees'] },
      { label: 'Admission Fee', href: '/officer/fees-admissions', slugs: ['fees-admissions', 'fees'] },
      { label: 'Course Fee', href: '/officer/fees-courses', slugs: ['fees-courses', 'courses', 'fees'] },
      { label: 'Exam Fee', href: '/officer/fees-exam', slugs: ['fees-exam', 'fees'] },
      { label: 'Hostel Fees', href: '/officer/fees-hostels', slugs: ['fees-hostels', 'fees'] },
      { label: 'Other Fees', href: '/officer/fees-others', slugs: ['fees-others', 'fees'] },
      { label: 'Fee Heads & Waivers', href: '/officer/fee-accounting', slugs: ['fee-accounting', 'fees'] },
    ],
  },
  {
    key: 'payments',
    label: '2. View Payments',
    items: [
      { label: 'Counter Payment Desk', href: '/officer/finance-counter', slugs: ['finance-counter', 'fees'] },
      { label: 'Education (All)', href: '/officer/payment-education-list', slugs: ['payment-education-list', 'fees'] },
      { label: 'Education (Paid)', href: '/officer/payment-education-paid', slugs: ['payment-education-paid', 'fees'] },
      { label: 'Education (Unpaid)', href: '/officer/payment-education-unpaid', slugs: ['payment-education-unpaid', 'fees'] },
      { label: 'Admission (All)', href: '/officer/payment-admission-list', slugs: ['payment-admission-list', 'fees-admissions', 'fees'] },
      { label: 'Admission (Paid)', href: '/officer/payment-admission-paid', slugs: ['payment-admission-paid', 'fees-admissions', 'fees'] },
      { label: 'Admission (Unpaid)', href: '/officer/payment-admission-unpaid', slugs: ['payment-admission-unpaid', 'fees-admissions', 'fees'] },
      { label: 'Exam (All)', href: '/officer/payment-exam-list', slugs: ['payment-exam-list', 'fees'] },
      { label: 'Exam (Paid)', href: '/officer/payment-exam-paid', slugs: ['payment-exam-paid', 'fees'] },
      { label: 'Exam (Unpaid)', href: '/officer/payment-exam-unpaid', slugs: ['payment-exam-unpaid', 'fees'] },
      { label: 'Hostels (All)', href: '/officer/payment-hostels-list', slugs: ['payment-hostels-list', 'fees'] },
      { label: 'Hostels (Paid)', href: '/officer/payment-hostels-paid', slugs: ['payment-hostels-paid', 'fees'] },
      { label: 'Hostels (Unpaid)', href: '/officer/payment-hostels-unpaid', slugs: ['payment-hostels-unpaid', 'fees'] },
      { label: 'Course Payments', href: '/officer/course-payments', slugs: ['course-payments', 'courses', 'fees'] },
      { label: 'Other (All)', href: '/officer/payment-other-list', slugs: ['payment-other-list', 'fees-others', 'fees'] },
      { label: 'Other (Paid)', href: '/officer/payment-other-paid', slugs: ['payment-other-paid', 'fees-others', 'fees'] },
      { label: 'Other (Unpaid)', href: '/officer/payment-other-unpaid', slugs: ['payment-other-unpaid', 'fees-others', 'fees'] },
      { label: 'All Transactions', href: '/officer/transactions', slugs: ['transactions', 'fees'] },
      { label: 'Course Transactions', href: '/officer/course-transactions', slugs: ['course-transactions', 'courses', 'fees'] },
      { label: 'Payment Gateways', href: '/officer/configure-payments', slugs: ['configure-payments', 'settings', 'fees'] },
    ],
  },
  {
    key: 'withdraws',
    label: '3. Balance & Withdraws',
    items: [
      { label: 'Balance Withdraw', href: '/officer/finance-withdraw', slugs: ['finance-withdraw', 'fees'] },
      { label: 'Withdraw Transactions', href: '/officer/finance-withdraw-transactions', slugs: ['finance-withdraw-transactions', 'finance-withdraw', 'fees'] },
    ],
  },
];

export default function OfficerSidebar({ isOpen, onClose }: any) {
  const { t } = useTranslation('common');
  const pathname = usePathname();
  const { website, tenantUrl, getApiEndpoint } = useContext<any>(TenantWebsiteContext);
  const [officer, setOfficer] = useState<any>(null);
  const [permissions, setPermissions] = useState<any>({});
  const [financeOpen, setFinanceOpen] = useState(true);
  const [openCat, setOpenCat] = useState<Record<string, boolean>>({});

  useEffect(() => {
    async function loadOfficerSession() {
      try {
        const res = await fetch(getApiEndpoint('officer/me'));
        if (res.ok) {
          const data = await res.json();
          setOfficer(data.officer || data.payload?.officer);
          setPermissions(data.permissions || data.payload?.permissions || {});
        }
      } catch (err: any) {
        console.warn('Failed to load officer permissions in Sidebar:', err);
      }
    }
    loadOfficerSession();
  }, [getApiEndpoint]);

  const allowedPkgList = Array.isArray(website?.allowed_control_modules)
    ? website.allowed_control_modules.map((m: any) => String(typeof m === 'string' ? m : m?.slug || m?.module_slug || '').toLowerCase())
    : null;

  const isPkgAllowed = (slugs: string[]) =>
    !allowedPkgList || allowedPkgList.length === 0 || slugs.some((s) => allowedPkgList.includes(s));
  const hasPerm = (slugs: string[]) =>
    Boolean(permissions?.all?.can_view) || slugs.some((s) => Boolean(permissions[s]?.can_view));

  const coreLinks = [
    { label: 'Overview', href: '/officer' },
    { label: 'ID Card', href: '/officer/id-card' },
  ];

  const moduleLinks: any[] = [];
  const deptLower = String(officer?.department || '').toLowerCase();

  const hostelSlugs = ['hostel', 'hostels', 'management-hostels'];
  if (isPkgAllowed(hostelSlugs) && (hasPerm(hostelSlugs) || ['hostel', 'hostels'].includes(deptLower))) {
    moduleLinks.push({ label: 'Hostels', href: '/officer/hostels' });
  }
  const libSlugs = ['library', 'management-library', 'management_library'];
  if (isPkgAllowed(libSlugs) && (hasPerm(libSlugs) || deptLower === 'library')) {
    moduleLinks.push({ label: 'Library', href: '/officer/library' });
  }
  const clubSlugs = ['club', 'clubs', 'management-club', 'management_club'];
  if (isPkgAllowed(clubSlugs) && (hasPerm(clubSlugs) || deptLower === 'club')) {
    moduleLinks.push({ label: 'Clubs', href: '/officer/club' });
  }
  const noticeSlugs = ['notices', 'notice', 'management-notices', 'management_notices'];
  if (isPkgAllowed(noticeSlugs) && hasPerm(noticeSlugs)) {
    moduleLinks.push({ label: 'Notices', href: '/officer/notices' });
  }
  const eventSlugs = ['events', 'event', 'management-events', 'management_events'];
  if (isPkgAllowed(eventSlugs) && hasPerm(eventSlugs)) {
    moduleLinks.push({ label: 'Events', href: '/officer/events' });
  }

  const isAccountsOfficer = ['accounts', 'finance', 'accounting'].includes(deptLower);
  const visibleFinanceCats = FINANCE_CATEGORIES.map((cat) => ({
    ...cat,
    items: cat.items.filter(
      (it) =>
        isPkgAllowed([...it.slugs, 'fees', 'accounting']) &&
        (isAccountsOfficer || hasPerm([...it.slugs, 'accounting', 'finance']))
    ),
  })).filter((cat) => cat.items.length > 0);

  const accountLinks = [
    { label: 'Profile', href: '/officer/profile' },
    { label: 'Settings', href: '/officer/settings' },
  ];

  useEffect(() => {
    onClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 top-14 bg-dark/60 backdrop-blur-xs z-30 md:hidden transition-opacity"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed md:sticky top-14 left-0 z-30 h-[calc(100dvh-3.5rem)] max-h-[calc(100dvh-3.5rem)] w-64 shrink-0 bg-surface border-r border-border flex flex-col justify-between overflow-hidden transition-transform duration-200 ease-in-out md:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 space-y-3">
          {officer && (
            <div className="px-2.5 py-2 bg-surface-muted border border-border rounded space-y-0.5">
              <div className="text-xs font-semibold text-fg truncate">{officer.name}</div>
              <div className="text-[10px] text-fg-subtle truncate">
                {officer.designation || 'Officer'} • {officer.department || 'General'}
              </div>
            </div>
          )}

          <div className="space-y-0.5">
            <p className="text-[10px] font-semibold text-fg-subtle uppercase tracking-wider px-2.5 pt-1 pb-1">
              {t('Operations')}
            </p>
            <nav className="flex flex-col space-y-0.5">
              {coreLinks.map((link: any) => {
                const target = tenantUrl(link.href);
                const isRoot = link.href === '/officer';
                const isActive = pathname === target || pathname === link.href || (!isRoot && (pathname?.startsWith(`${target}/`) || pathname?.startsWith(`${link.href}/`)));
                return (
                  <Link
                    key={link.href}
                    href={target}
                    onClick={onClose}
                    className={`px-2.5 py-1.5 rounded text-xs transition-colors flex items-center justify-between border ${
                      isActive
                        ? 'bg-primary-soft text-primary border-primary-border font-semibold'
                        : 'text-fg-muted border-transparent hover:bg-surface-hover hover:text-fg font-medium'
                    }`}
                  >
                    <span>{t(link.label)}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          {moduleLinks.length > 0 && (
            <div className="space-y-0.5 pt-1">
              <p className="text-[10px] font-semibold text-fg-subtle uppercase tracking-wider px-2.5 pt-1 pb-1">
                {t('Modules')}
              </p>
              <nav className="flex flex-col space-y-0.5">
                {moduleLinks.map((link: any) => {
                  const target = tenantUrl(link.href);
                  const isActive = pathname === target || pathname === link.href || pathname?.startsWith(`${target}/`) || pathname?.startsWith(`${link.href}/`);
                  return (
                    <Link
                      key={link.href}
                      href={target}
                      onClick={onClose}
                      className={`px-2.5 py-1.5 rounded text-xs transition-colors flex items-center justify-between border ${
                        isActive
                          ? 'bg-primary-soft text-primary border-primary-border font-semibold'
                          : 'text-fg-muted border-transparent hover:bg-surface-hover hover:text-fg font-medium'
                      }`}
                    >
                      <span>{t(link.label)}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>
          )}

          {visibleFinanceCats.length > 0 && (
            <div className="space-y-1 pt-1">
              <button
                type="button"
                onClick={() => setFinanceOpen((v) => !v)}
                className="flex items-center justify-between w-full px-2.5 py-1.5 rounded text-xs font-semibold text-fg bg-surface-muted hover:bg-surface-hover cursor-pointer"
              >
                <span className="flex items-center gap-1.5">
                  <FiDollarSign className="w-3.5 h-3.5 text-primary" />
                  <span>{t('Finance')}</span>
                </span>
                <FiChevronRight className={`w-3.5 h-3.5 transition-transform ${financeOpen ? 'rotate-90 text-primary' : 'text-fg-subtle'}`} />
              </button>
              {financeOpen && (
                <div className="pl-2 border-l border-border ml-2 space-y-1">
                  {visibleFinanceCats.map((cat) => {
                    const hasActiveInCat = cat.items.some((it) => {
                      const target = tenantUrl(it.href);
                      return pathname === target || pathname === it.href;
                    });
                    const catExpanded = openCat[cat.key] !== undefined ? openCat[cat.key] : hasActiveInCat;
                    return (
                      <div key={cat.key} className="space-y-0.5">
                        <button
                          type="button"
                          onClick={() => setOpenCat((prev) => ({ ...prev, [cat.key]: !catExpanded }))}
                          className={`flex items-center justify-between w-full px-2 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                            hasActiveInCat
                              ? 'text-primary bg-primary/5'
                              : 'text-fg-muted hover:bg-surface-hover hover:text-fg'
                          }`}
                        >
                          <span className="truncate">{t(cat.label)}</span>
                          <FiChevronRight className={`w-3 h-3 shrink-0 transition-transform ${catExpanded ? 'rotate-90 text-primary' : 'text-fg-subtle'}`} />
                        </button>
                        {catExpanded && (
                          <div className="pl-2 border-l border-border ml-1.5 flex flex-col space-y-0.5">
                            {cat.items.map((it) => {
                              const target = tenantUrl(it.href);
                              const active = pathname === target || pathname === it.href || pathname?.startsWith(`${target}/`);
                              return (
                                <Link
                                  key={it.href}
                                  href={target}
                                  onClick={onClose}
                                  className={`px-2 py-1 rounded text-[11px] truncate transition-colors ${
                                    active
                                      ? 'bg-primary/10 text-primary font-semibold'
                                      : 'text-fg-muted hover:text-fg hover:bg-surface-hover'
                                  }`}
                                >
                                  {t(it.label)}
                                </Link>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div className="space-y-0.5 pt-1">
            <p className="text-[10px] font-semibold text-fg-subtle uppercase tracking-wider px-2.5 pt-1 pb-1">
              {t('Account')}
            </p>
            <nav className="flex flex-col space-y-0.5">
              {accountLinks.map((link: any) => {
                const target = tenantUrl(link.href);
                const isActive = pathname === target || pathname === link.href;
                return (
                  <Link
                    key={link.href}
                    href={target}
                    onClick={onClose}
                    className={`px-2.5 py-1.5 rounded text-xs transition-colors flex items-center justify-between ${
                      isActive
                        ? 'bg-primary/10 text-primary dark:text-primary-light font-semibold'
                        : 'text-fg-muted hover:bg-bg-subtle hover:bg-surface-hover font-medium'
                    }`}
                  >
                    <span>{t(link.label)}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>

        <div className="p-3 border-t border-border text-[10px] text-fg-subtle shrink-0">
          {t("Campus Officer Desk v2.5")}</div>
      </aside>
    </>
  );
}
