'use client';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';
import { SUPPORTED_LANGUAGES } from 'src/lib/i18n/dictionaries';
import { WEBSITE_FONT_OPTIONS } from 'src/lib/themes/fonts';

const INSTITUTION_TYPES = [
  { value: 'school', label: 'School' },
  { value: 'university', label: 'University' },
  { value: 'high-school', label: 'High School' },
  { value: 'college', label: 'College' },
  { value: 'coaching academy', label: 'Coaching Academy' },
  { value: 'madrasah', label: 'Madrasah / Religious Institute' },
  { value: 'private institution', label: 'Private Institution' },
  { value: 'training institute', label: 'Vocational & Training Institute' },
];

const PRESET_COLORS = [
  { name: 'Navy Blue', hex: '#1e40af' },
  { name: 'Indigo Royal', hex: '#4338ca' },
  { name: 'Emerald Scholar', hex: '#047857' },
  { name: 'Crimson Pride', hex: '#b91c1c' },
  { name: 'Deep Violet', hex: '#6d28d9' },
  { name: 'Slate Modern', hex: '#0f172a' },
];

const CURRENCIES = [
  { code: 'BDT', symbol: '৳', label: 'BDT (৳) - Bangladeshi Taka' },
  { code: 'USD', symbol: '$', label: 'USD ($) - US Dollar' },
  { code: 'EUR', symbol: '€', label: 'EUR (€) - Euro' },
  { code: 'GBP', symbol: '£', label: 'GBP (£) - British Pound' },
  { code: 'INR', symbol: '₹', label: 'INR (₹) - Indian Rupee' },
  { code: 'CAD', symbol: 'CA$', label: 'CAD ($) - Canadian Dollar' },
  { code: 'AUD', symbol: 'AU$', label: 'AU$ ($) - Australian Dollar' },
  { code: 'AED', symbol: 'AED', label: 'AED (د.إ) - UAE Dirham' },
  { code: 'SAR', symbol: 'SAR', label: 'SAR (﷼) - Saudi Riyal' },
  { code: 'MYR', symbol: 'RM', label: 'MYR (RM) - Malaysian Ringgit' },
  { code: 'SGD', symbol: 'S$', label: 'SGD ($) - Singapore Dollar' },
];

const HIERARCHY_PRESETS = [
  {
    type: 'CLASS_SEC',
    title: 'Class > Section (with Session)',
    subtitle: 'Standard School / High School',
    description: 'Students enroll directly into Classes and optional Sections under an Academic Year / Session.',
    path: ['Session / Year', 'Class', 'Section (optional)'],
    primary_col: 'class',
    config: {
      primary_col: 'class',
      use_department: false,
      require_department: false,
      use_session: true,
      require_session: true,
      use_semester: false,
      require_semester: false,
      use_class: true,
      require_class: true,
      use_section: true,
      require_section: false,
    },
  },
  {
    type: 'DEPT_CLASS_SEC',
    title: 'Department > Class > Section',
    subtitle: 'Group / Shift / Version School or College',
    description: 'Classes belong to specific Departments (e.g., Science/Arts/Commerce, Morning/Day Shift, Bangla/English Version).',
    path: ['Department (Shift/Version)', 'Class', 'Section (optional)'],
    primary_col: 'department',
    config: {
      primary_col: 'department',
      use_department: true,
      require_department: true,
      use_session: true,
      require_session: true,
      use_semester: false,
      require_semester: false,
      use_class: true,
      require_class: true,
      use_section: true,
      require_section: false,
    },
  },
  {
    type: 'DEPT_SESSION_SEC',
    title: 'Department > Session > Section',
    subtitle: 'Higher Ed / University / Academy',
    description: 'Direct enrollment into academic Departments and Sessions / Batches without rigid grade levels.',
    path: ['Department', 'Session (Batch/Year)', 'Section (optional)'],
    primary_col: 'department',
    config: {
      primary_col: 'department',
      use_department: true,
      require_department: true,
      use_session: true,
      require_session: true,
      use_semester: false,
      require_semester: false,
      use_class: false,
      require_class: false,
      use_section: true,
      require_section: false,
    },
  },
  {
    type: 'DEPT_SEMESTER_SEC',
    title: 'Department > Session > Semester',
    subtitle: 'University / Polytechnic Semester Track',
    description: 'Track students, subjects, and tuition billing by Department, Academic Session, and Semester term.',
    path: ['Department', 'Session', 'Semester', 'Section (optional)'],
    primary_col: 'department',
    config: {
      primary_col: 'department',
      use_department: true,
      require_department: true,
      use_session: true,
      require_session: true,
      use_semester: true,
      require_semester: true,
      use_class: false,
      require_class: false,
      use_section: true,
      require_section: false,
    },
  },
  {
    type: 'CUSTOM',
    title: 'Custom Modular Configuration',
    subtitle: 'Tailored Structure',
    description: 'Hand-pick active entities, designate the single Primary point, and mark mandatory fields.',
    path: ['Custom Selected Fields'],
    config: null,
  },
];

const ACADEMIC_DIMENSIONS_META = [
  { key: 'department', useKey: 'use_department', reqKey: 'require_department', title: 'Department', desc: 'Faculty, Shift, or Academic Version group.' },
  { key: 'session', useKey: 'use_session', reqKey: 'require_session', title: 'Session / Year', desc: 'Academic batch (e.g., 2026-2027).' },
  { key: 'semester', useKey: 'use_semester', reqKey: 'require_semester', title: 'Semester', desc: 'Academic semester or term cycle (e.g., 1st Sem, Fall).' },
  { key: 'class', useKey: 'use_class', reqKey: 'require_class', title: 'Class / Grade', desc: 'Standard class level or grade.' },
  { key: 'section', useKey: 'use_section', reqKey: 'require_section', title: 'Section / Group', desc: 'Subdivision batch or stream.' },
];

function hydrateHierarchyState(c: any) {
  const resolvedPrimary =
    c.primary_col ||
    (c.use_department && !c.use_class
      ? 'department'
      : c.use_class
      ? 'class'
      : c.use_department
      ? 'department'
      : c.use_session
      ? 'session'
      : c.use_semester
      ? 'semester'
      : 'section');

  return {
    hierarchy_type: c.hierarchy_type || 'CLASS_SEC',
    primary_col: resolvedPrimary,
    use_department: Boolean(c.use_department),
    use_session: Boolean(c.use_session),
    use_semester: Boolean(c.use_semester),
    use_class: Boolean(c.use_class),
    use_section: Boolean(c.use_section),
    require_department: Boolean(c.require_department),
    require_session: Boolean(c.require_session),
    require_semester: Boolean(c.require_semester),
    require_class: Boolean(c.require_class),
    require_section: Boolean(c.require_section),
    labels: {
      department: c.labels?.department || 'Department',
      session: c.labels?.session || 'Academic Year',
      semester: c.labels?.semester || 'Semester',
      class: c.labels?.class || 'Class',
      section: c.labels?.section || 'Section',
    },
  };
}

function normalizeInstitutionType(raw: any): string {
  const val = String(raw || '').trim().toLowerCase();
  if (!val) return 'school';
  const direct = INSTITUTION_TYPES.find((t) => t.value === val || t.label.toLowerCase() === val);
  if (direct) return direct.value;
  const slugged = val.replace(/\s+/g, '-');
  const slugMatch = INSTITUTION_TYPES.find((t) => t.value === slugged);
  if (slugMatch) return slugMatch.value;
  return 'school';
}

function hydrateProfileState(w: any) {
  return {
    name: w.name || '',
    institution_type: normalizeInstitutionType(w.institution_type),
    eiin_number: w.eiin_number || '',
    currency: String(w.currency || 'BDT').trim().toUpperCase(),
    contact_email: w.contact_email || '',
    contact_phone: w.contact_phone || '',
    address: w.address || '',
    facebook_url: w.facebook_url || '',
    twitter_url: w.twitter_url || '',
    instagram_url: w.instagram_url || '',
    youtube_url: w.youtube_url || '',
    linkedin_url: w.linkedin_url || '',
    primary_color: w.primary_color || '#1e40af',
    secondary_color: w.secondary_color || '#0ea5e9',
    theme_id: w.theme_id ? String(w.theme_id) : '',
    default_language: String(w.default_language || 'en').trim().toLowerCase(),
    font_family: w.font_family || 'Inter',
    heading_font: w.heading_font || 'Inter',
    logo: w.logo || '',
    favicon: w.favicon || '',
    is_maintenance_mode: Boolean(w.is_maintenance_mode),
    maintenance_message:
      w.maintenance_message ||
      'Our campus portal is temporarily under scheduled maintenance. Please check back shortly.',
  };
}

export default function SystemManagementPage() {
  const { t: __t } = useTranslation('common');
  const routeParams: any = useParams();
  const router = useRouter();
  const tenantCtx: any = React.useContext(TenantWebsiteContext);
  const domain = routeParams?.domain || '';
  const apiBase = useMemo(() => (domain ? `/api/${domain}` : '/api'), [domain]);

  const [activeTab, setActiveTab] = useState<string>('hierarchy');
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<{ message: string; status?: number } | null>(null);
  const [savingHierarchy, setSavingHierarchy] = useState<boolean>(false);
  const [savingGeneral, setSavingGeneral] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastError, setToastError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [systemData, setSystemData] = useState<any>(null);
  const [availableThemes, setAvailableThemes] = useState<any[]>([]);

  const [hierarchyConfig, setHierarchyConfig] = useState<any>(() =>
    hydrateHierarchyState({
      hierarchy_type: 'CLASS_SEC',
      primary_col: 'class',
      use_department: false,
      use_session: true,
      use_class: true,
      use_section: true,
      require_department: false,
      require_session: true,
      require_class: true,
      require_section: false,
    })
  );

  const [profileForm, setProfileForm] = useState<any>(() => hydrateProfileState({}));

  const showToast = useCallback((msg: string, isErr = false) => {
    if (isErr) {
      setToastError(msg);
      setTimeout(() => setToastError(null), 4500);
    } else {
      setToastMessage(msg);
      setTimeout(() => setToastMessage(null), 3500);
    }
  }, []);

  const loadSystemData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [res, themesRes] = await Promise.all([
        fetch(`${apiBase}/staff/panel/system`),
        fetch('/api/marketing/themes').catch(() => null),
      ]);
      const data = await res.json().catch(() => ({}));
      const themesJson = themesRes ? await themesRes.json().catch(() => ({})) : {};
      if (themesRes?.ok && themesJson?.success && Array.isArray(themesJson.themes)) {
        setAvailableThemes(themesJson.themes);
      }
      if (res.ok && data.success) {
        setSystemData(data);
        setProfileForm(hydrateProfileState(data.website || {}));
        if (data.academicConfig) {
          setHierarchyConfig(hydrateHierarchyState(data.academicConfig));
        }
      } else {
        const errMsg = data?.error || 'Failed to load system architecture.';
        setLoadError({ message: errMsg, status: res.status });
        showToast(errMsg, true);
      }
    } catch {
      const errMsg = 'Error communicating with system server.';
      setLoadError({ message: errMsg });
      showToast(errMsg, true);
    } finally {
      setLoading(false);
    }
  }, [apiBase, showToast]);

  useEffect(() => {
    loadSystemData();
  }, [loadSystemData]);

  const canEditSystem = Boolean(systemData?.permissions?.canEdit);
  const canEditAcademic = Boolean(systemData?.permissions?.canEditAcademic);

  const handleSelectPreset = (preset: any) => {
    if (!canEditAcademic || !preset) return;
    if (preset.type === 'CUSTOM') {
      setHierarchyConfig((prev: any) => ({ ...prev, hierarchy_type: 'CUSTOM' }));
      return;
    }
    setHierarchyConfig((prev: any) => ({
      ...prev,
      hierarchy_type: preset.type,
      ...preset.config,
    }));
  };

  const handleToggleHierarchyField = (key: string) => {
    if (!canEditAcademic) return;
    setHierarchyConfig((prev: any) => {
      const nextVal = !prev[key];
      const updated: any = { ...prev, [key]: nextVal };
      if (key.startsWith('use_') && !nextVal) {
        const anyLeft = ['department', 'class', 'session', 'semester', 'section'].some((d) => Boolean(updated[`use_${d}`]));
        if (!anyLeft) {
          showToast('At least one academic dimension must remain enabled.', true);
          return prev;
        }
        const dimName = key.replace('use_', '');
        updated[`require_${dimName}`] = false;
        if (updated.primary_col === dimName) {
          const fallbackPrimary =
            ['department', 'class', 'session', 'semester', 'section'].find((d) => Boolean(updated[`use_${d}`])) || 'class';
          updated.primary_col = fallbackPrimary;
          updated[`require_${fallbackPrimary}`] = true;
        }
      }
      updated.hierarchy_type = 'CUSTOM';
      return updated;
    });
  };

  const handleSetPrimaryDimension = (dimension: string) => {
    if (!canEditAcademic) return;
    setHierarchyConfig((prev: any) => ({
      ...prev,
      primary_col: dimension,
      [`use_${dimension}`]: true,
      [`require_${dimension}`]: true,
      hierarchy_type:
        prev.hierarchy_type === 'CUSTOM'
          ? 'CUSTOM'
          : HIERARCHY_PRESETS.find((p) => p.type === prev.hierarchy_type)?.primary_col === dimension
          ? prev.hierarchy_type
          : 'CUSTOM',
    }));
  };

  const handleLabelChange = (field: string, val: string) => {
    if (!canEditAcademic) return;
    setHierarchyConfig((prev: any) => ({
      ...prev,
      labels: {
        ...prev.labels,
        [field]: val,
      },
    }));
  };

  const handleSaveHierarchy = async () => {
    if (!canEditAcademic) {
      showToast('Access Denied: You only have view permission for academic hierarchy settings.', true);
      return;
    }
    const hasAny =
      Boolean(hierarchyConfig.use_department) ||
      Boolean(hierarchyConfig.use_session) ||
      Boolean(hierarchyConfig.use_semester) ||
      Boolean(hierarchyConfig.use_class) ||
      Boolean(hierarchyConfig.use_section);
    if (!hasAny) {
      showToast('At least one academic dimension must remain enabled.', true);
      return;
    }
    try {
      setSavingHierarchy(true);
      const res = await fetch(`${apiBase}/staff/panel/academic-config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(hierarchyConfig),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        showToast('Academic hierarchy configuration saved successfully.');
        if (data.config) {
          setHierarchyConfig(hydrateHierarchyState(data.config));
        }
        if (typeof tenantCtx?.fetchWebsiteData === 'function') {
          await tenantCtx.fetchWebsiteData().catch(() => {});
        }
        router.refresh();
      } else {
        showToast(data.error || 'Failed to save academic hierarchy.', true);
      }
    } catch {
      showToast('Error communicating with server.', true);
    } finally {
      setSavingHierarchy(false);
    }
  };

  const handleProfileChange = (e: any) => {
    if (!canEditSystem) return;
    const { name, value, type, checked } = e.target;
    setProfileForm((prev: any) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleSaveProfile = async () => {
    if (!canEditSystem) {
      showToast('Access Denied: You only have view permission for system configuration.', true);
      return;
    }
    if (!profileForm.name?.trim()) {
      showToast('Institution name is required.', true);
      return;
    }
    try {
      setSavingGeneral(true);
      const res = await fetch(`${apiBase}/staff/panel/system`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(profileForm),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        showToast('System configuration updated successfully.');
        await loadSystemData();
        if (typeof tenantCtx?.fetchWebsiteData === 'function') {
          await tenantCtx.fetchWebsiteData().catch(() => {});
        }
        router.refresh();
      } else {
        showToast(data.error || 'Failed to update system configuration.', true);
      }
    } catch {
      showToast('Error communicating with server.', true);
    } finally {
      setSavingGeneral(false);
    }
  };

  const handleCopy = (text: string, key: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    showToast('Link copied to clipboard!');
    setTimeout(() => setCopiedKey(null), 2500);
  };

  if (loading) {
    return (
      <div className="w-full py-20 flex flex-col items-center justify-center">
        <div className="loader loader-md" role="status" aria-label={__t("Loading")} />
      </div>
    );
  }

  if (loadError && !systemData) {
    return (
      <div className="w-full max-w-xl mx-auto my-10 bg-white dark:bg-slate-900 border border-secondary/30 rounded-xl p-6 text-center space-y-4 shadow-xs">
        <div className="inline-flex px-2.5 py-0.5 rounded text-[11px] font-semibold bg-secondary/10 text-secondary border border-secondary/25">
          {loadError.status === 403 ? 'Access Restricted' : 'System Load Error'}
        </div>
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          {__t("Unable to Load System & Architecture Studio")}</h2>
        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{loadError.message}</p>
        <div className="flex items-center justify-center gap-2 pt-2">
          <button
            type="button"
            onClick={loadSystemData}
            className="px-4 py-2 rounded text-xs font-semibold bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 cursor-pointer"
          >
            {__t("Retry")}</button>
          <Link
            href={domain ? `/${domain}/staff-panel` : '/staff-panel'}
            className="px-4 py-2 rounded text-xs font-semibold border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            {__t("Back to Dashboard")}</Link>
        </div>
      </div>
    );
  }

  const website = systemData?.website || {};
  const domains = systemData?.domains || [];
  const modules = systemData?.modules || [];
  const portals = systemData?.portals || {};

  return (
    <div className="w-full space-y-4">
      {toastMessage && (
        <div className="p-3.5 rounded text-xs bg-primary/10 border border-primary/25 text-primary flex items-center justify-between shadow-xs">
          <span className="font-medium">{toastMessage}</span>
          <button onClick={() => setToastMessage(null)} className="text-[10px] font-mono cursor-pointer hover:underline">
            {__t("DISMISS")}</button>
        </div>
      )}

      {toastError && (
        <div className="p-3.5 rounded text-xs bg-secondary/10 border border-secondary/25 text-secondary flex items-center justify-between shadow-xs">
          <span className="font-medium">{toastError}</span>
          <button onClick={() => setToastError(null)} className="text-[10px] font-mono cursor-pointer hover:underline">
            {__t("DISMISS")}</button>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-lg bg-slate-900 dark:bg-slate-800 text-white flex items-center justify-center font-bold text-lg font-mono">
              {website.name ? website.name.substring(0, 2).toUpperCase() : 'SI'}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {website.name || 'Institution Portal'}
                </h2>
                <span className="text-[10px] uppercase font-semibold px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/25">
                  {website.status || 'Active'}
                </span>
                {profileForm.is_maintenance_mode && (
                  <span className="text-[10px] uppercase font-semibold px-2 py-0.5 rounded bg-secondary/10 text-secondary border border-secondary/25">
                    {__t("Maintenance Mode")}</span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {__t("Slug")}{":"}{' '}<span className="font-mono text-slate-700 dark:text-slate-300">{website.slug}</span> {"| "}{__t("Subdomain")}{":"}{' '}
                <span className="font-mono text-slate-700 dark:text-slate-300">{website.subdomain || website.slug}</span> {"| "}{__t("Plan")}{":"}{' '}
                <span className="font-semibold text-slate-700 dark:text-slate-300">{website.package_name || 'Standard'}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start md:self-center">
            <button
              type="button"
              onClick={loadSystemData}
              className="px-3 py-1.5 rounded text-xs border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              {__t("Refresh Data")}</button>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1 border-b border-slate-200 dark:border-slate-800 overflow-x-auto pb-px">
        {[
          { id: 'hierarchy', label: 'Academic Hierarchy' },
          { id: 'general', label: 'Institutional Profile' },
          { id: 'domains', label: 'Domains & DNS' },
          { id: 'branding', label: 'Appearance & Themes' },
          { id: 'modules', label: `Package & Modules (${modules.length})` },
          { id: 'portals', label: 'Direct Portals' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-3.5 py-2 font-medium text-xs border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
              activeTab === tab.id
                ? 'border-slate-900 dark:border-white text-slate-900 dark:text-white bg-white dark:bg-slate-900 font-semibold'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'hierarchy' && (
        <div className="space-y-4">
          {!canEditAcademic && (
            <div className="p-3 rounded text-xs bg-secondary/10 border border-secondary/25 text-secondary">
              {__t("View-only mode: Your staff permissions do not allow modifying Academic Hierarchy settings.")}</div>
          )}

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-5 shadow-2xs space-y-4">
            <div className="border-b border-slate-100 dark:border-slate-800 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {__t("Modular Student Management Architecture")}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {__t("Choose the academic hierarchy model that matches your institution's workflow. Forms, admissions, and student rosters automatically adapt to your chosen model.")}</p>
              </div>
              <button
                type="button"
                onClick={handleSaveHierarchy}
                disabled={savingHierarchy || !canEditAcademic}
                className="px-4 py-2 rounded text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer self-start sm:self-center shrink-0"
              >
                {savingHierarchy ? 'Saving Architecture...' : !canEditAcademic ? 'View Only Access' : 'Save Architecture Preset'}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              {HIERARCHY_PRESETS.filter((p) => p.type !== 'CUSTOM').map((preset) => {
                const isSelected = hierarchyConfig.hierarchy_type === preset.type;
                return (
                  <div
                    key={preset.type}
                    onClick={() => handleSelectPreset(preset)}
                    className={`p-4 rounded-lg border-2 transition-all flex flex-col justify-between ${
                      canEditAcademic ? 'cursor-pointer' : 'cursor-not-allowed opacity-80'
                    } ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50/30 dark:bg-blue-950/20 shadow-xs'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          {preset.subtitle}
                        </span>
                        {isSelected && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-600 text-white">
                            {__t("ACTIVE")}</span>
                        )}
                      </div>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">{preset.title}</h4>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                        {preset.description}
                      </p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                      <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                        {__t("Data Flow Hierarchy")}</p>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {preset.path.map((node, nIdx) => (
                          <React.Fragment key={nIdx}>
                            <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-medium font-mono">
                              {node}
                            </span>
                            {nIdx < preset.path.length - 1 && (
                              <span className="text-slate-400 text-xs font-bold">&gt;</span>
                            )}
                          </React.Fragment>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-2">
              <div
                onClick={() => handleSelectPreset(HIERARCHY_PRESETS.find((p) => p.type === 'CUSTOM'))}
                className={`p-4 rounded-lg border-2 transition-all ${
                  canEditAcademic ? 'cursor-pointer' : 'cursor-not-allowed opacity-80'
                } ${
                  hierarchyConfig.hierarchy_type === 'CUSTOM'
                    ? 'border-blue-600 bg-blue-50/20 dark:bg-blue-950/20'
                    : 'border-dashed border-slate-300 dark:border-slate-700 hover:border-slate-400 bg-slate-50/50 dark:bg-slate-800/40'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white">{__t("Custom Toggle Mode")}</h4>
                      {hierarchyConfig.hierarchy_type === 'CUSTOM' && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-600 text-white">
                          {__t("ACTIVE")}</span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {__t("Enable or disable individual academic dimensions and designate which are mandatory during registrations.")}</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-semibold text-slate-900 dark:text-white uppercase tracking-wider">
                    {__t("Hierarchy Dimensions, Primary Point & Mandatory Rules")}</h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {__t("Select active academic dimensions and designate one enabled dimension as the institution's Primary Point.")}</p>
                </div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-[11px] font-medium shrink-0">
                  <span>{__t("Primary Point")}{":"}</span>
                  <span className="font-semibold">
                    {hierarchyConfig.labels?.[hierarchyConfig.primary_col] || hierarchyConfig.primary_col || 'Class'}
                  </span>
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                {ACADEMIC_DIMENSIONS_META.map((dim) => {
                  const isUsed = Boolean(hierarchyConfig[dim.useKey]);
                  const isRequired = Boolean(hierarchyConfig[dim.reqKey]);
                  const isPrimary = hierarchyConfig.primary_col === dim.key;
                  const customLabel = hierarchyConfig.labels?.[dim.key] || dim.title;
                  return (
                    <div
                      key={dim.key}
                      className={`p-3 rounded border transition-colors space-y-2.5 ${
                        isPrimary
                          ? 'border-blue-500 bg-blue-50/30 dark:bg-blue-950/20 ring-1 ring-blue-500/20'
                          : isUsed
                          ? 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 opacity-75'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-xs font-semibold text-slate-800 dark:text-white truncate">{customLabel}</span>
                          {isPrimary && (
                            <span className="px-1.5 py-0.5 rounded bg-blue-600 text-white text-[9px] font-medium uppercase shrink-0">
                              {__t("Primary")}</span>
                          )}
                        </div>
                        <input
                          type="checkbox"
                          aria-label={`Use ${dim.title}`}
                          disabled={!canEditAcademic}
                          checked={isUsed}
                          onChange={() => handleToggleHierarchyField(dim.useKey)}
                          className="rounded text-blue-600 w-4 h-4 cursor-pointer disabled:opacity-40"
                        />
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{dim.desc}</p>
                      <div className="pt-1 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                        <label className="flex items-center gap-2 text-[11px] text-slate-700 dark:text-slate-300 cursor-pointer">
                          <input
                            type="radio"
                            name="primary_col"
                            aria-label={`Set ${dim.title} as Primary`}
                            disabled={!canEditAcademic}
                            checked={isPrimary}
                            onChange={() => handleSetPrimaryDimension(dim.key)}
                            className="text-blue-600 w-3.5 h-3.5 cursor-pointer disabled:opacity-40"
                          />
                          <span className={isPrimary ? 'text-blue-700 dark:text-blue-300 font-medium' : ''}>
                            {__t("Primary Point")}</span>
                        </label>
                        <label className="flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-400 cursor-pointer">
                          <input
                            type="checkbox"
                            aria-label={`Require ${dim.title}`}
                            disabled={!canEditAcademic || !isUsed || isPrimary}
                            checked={isRequired || isPrimary}
                            onChange={() => handleToggleHierarchyField(dim.reqKey)}
                            className="rounded text-blue-600 w-3.5 h-3.5 cursor-pointer disabled:opacity-40"
                          />
                          <span>{isPrimary ? 'Required (Primary)' : 'Required Field'}</span>
                        </label>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                  {__t("Custom Academic Terminology")}</h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {__t("Customize the labels displayed across the staff panel, student portal, and admission forms.")}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                {(['department', 'session', 'semester', 'class', 'section'] as const).map((fieldKey) => (
                  <div key={fieldKey}>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1 capitalize">
                      {fieldKey} {__t("Label")}</label>
                    <input
                      type="text"
                      disabled={!canEditAcademic}
                      value={hierarchyConfig.labels[fieldKey]}
                      onChange={(e) => handleLabelChange(fieldKey, e.target.value)}
                      className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden disabled:opacity-60"
                    />
                  </div>
                ))}
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={handleSaveHierarchy}
                  disabled={savingHierarchy || !canEditAcademic}
                  className="px-5 py-2 rounded text-xs font-semibold bg-slate-900 dark:bg-white dark:text-slate-900 hover:opacity-90 text-white transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {savingHierarchy ? 'Saving Changes...' : !canEditAcademic ? 'View Only Access' : 'Save Hierarchy & Labels'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'general' && (
        <div className="space-y-4">
          {!canEditSystem && (
            <div className="p-3 rounded text-xs bg-secondary/10 border border-secondary/25 text-secondary">
              {__t("View-only mode: Your staff permissions do not allow modifying Institutional Profile settings.")}</div>
          )}

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-5 shadow-2xs space-y-4">
            <div className="border-b border-slate-100 dark:border-slate-800 pb-3 flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">{__t("Institutional Identity & Contact")}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {__t("Official accreditation, address, and profile data displayed on the institutional site and receipts.")}</p>
              </div>
              <button
                type="button"
                onClick={handleSaveProfile}
                disabled={savingGeneral || !canEditSystem}
                className="px-4 py-2 rounded text-xs font-semibold bg-primary hover:bg-primary-dark text-white transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer shrink-0"
              >
                {savingGeneral ? 'Saving Profile...' : !canEditSystem ? 'View Only Access' : 'Save Profile Changes'}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {__t("Institution Name")}{' '}<span className="text-secondary">*</span>
                </label>
                <input
                  type="text"
                  name="name"
                  disabled={!canEditSystem}
                  value={profileForm.name}
                  onChange={handleProfileChange}
                  className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {__t("Institution Category")}</label>
                <select
                  name="institution_type"
                  disabled={!canEditSystem}
                  value={profileForm.institution_type}
                  onChange={handleProfileChange}
                  className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden cursor-pointer disabled:opacity-60"
                >
                  {INSTITUTION_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {__t("EIIN / Accreditation Code")}</label>
                <input
                  type="text"
                  name="eiin_number"
                  disabled={!canEditSystem}
                  value={profileForm.eiin_number}
                  onChange={handleProfileChange}
                  className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {__t("Accounting & Fees Currency")}</label>
                <select
                  name="currency"
                  disabled={!canEditSystem}
                  value={profileForm.currency}
                  onChange={handleProfileChange}
                  className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden cursor-pointer disabled:opacity-60"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {__t("Contact Email")}</label>
                <input
                  type="email"
                  name="contact_email"
                  disabled={!canEditSystem}
                  value={profileForm.contact_email}
                  onChange={handleProfileChange}
                  className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {__t("Contact Phone")}</label>
                <input
                  type="text"
                  name="contact_phone"
                  disabled={!canEditSystem}
                  value={profileForm.contact_phone}
                  onChange={handleProfileChange}
                  className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden disabled:opacity-60"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {__t("Campus Physical Address")}</label>
              <textarea
                name="address"
                rows={2}
                disabled={!canEditSystem}
                value={profileForm.address}
                onChange={handleProfileChange}
                className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden disabled:opacity-60"
              />
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
              <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider mb-2">
                {__t("Social Media Channels")}</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  { name: 'facebook_url', label: 'Facebook URL' },
                  { name: 'twitter_url', label: 'Twitter / X URL' },
                  { name: 'instagram_url', label: 'Instagram URL' },
                  { name: 'youtube_url', label: 'YouTube URL' },
                  { name: 'linkedin_url', label: 'LinkedIn URL' },
                ].map((social) => (
                  <div key={social.name}>
                    <label className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">{social.label}</label>
                    <input
                      type="text"
                      name={social.name}
                      disabled={!canEditSystem}
                      value={profileForm[social.name]}
                      onChange={handleProfileChange}
                      className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden disabled:opacity-60"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={handleSaveProfile}
                disabled={savingGeneral || !canEditSystem}
                className="px-5 py-2 rounded text-xs font-semibold bg-slate-900 dark:bg-white dark:text-slate-900 hover:opacity-90 text-white transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {savingGeneral ? 'Saving Changes...' : !canEditSystem ? 'View Only Access' : 'Save Profile'}
              </button>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'domains' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-5 shadow-2xs space-y-4">
            <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">{__t("Institutional Domains & Routing")}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {__t("The primary hostnames assigned to your institutional campus.")}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase text-slate-400">{__t("Default Subdomain")}</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-primary/15 text-primary">
                    {__t("ROUTING ACTIVE")}</span>
                </div>
                <p className="text-sm font-mono font-bold text-slate-900 dark:text-white">
                  {website.subdomain || website.slug}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {__t("Built-in institutional root access for this campus.")}</p>
              </div>

              <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase text-slate-400">{__t("Custom Domain")}</span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      website.custom_domain
                        ? 'bg-blue-100 dark:bg-blue-950/50 text-blue-800 dark:text-blue-300'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {website.custom_domain ? 'CONFIGURED' : 'UNASSIGNED'}
                  </span>
                </div>
                <p className="text-sm font-mono font-bold text-slate-900 dark:text-white">
                  {website.custom_domain || 'None (Using Subdomain)'}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {__t("CNAME pointer configured at institutional DNS registrar.")}</p>
              </div>
            </div>

            {domains.length > 0 && (
              <div className="pt-2">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider mb-2">
                  Registered Domain Records ({domains.length})
                </h4>
                <div className="border border-slate-200 dark:border-slate-800 rounded overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-semibold uppercase text-[10px]">
                      <tr>
                        <th className="py-2.5 px-3">{__t("Domain")}</th>
                        <th className="py-2.5 px-3">{__t("Type")}</th>
                        <th className="py-2.5 px-3">{__t("Primary")}</th>
                        <th className="py-2.5 px-3">{__t("Verified")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {domains.map((d: any) => (
                        <tr key={d.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                          <td className="py-2.5 px-3 font-mono font-semibold text-slate-800 dark:text-white">
                            {d.domain}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400">{d.domain_type}</td>
                          <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">{d.is_primary ? 'Yes' : 'No'}</td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                                d.is_verified
                                  ? 'bg-primary/10 text-primary'
                                  : 'bg-secondary/10 text-secondary'
                              }`}
                            >
                              {d.is_verified ? 'Verified' : 'Pending'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'branding' && (
        <div className="space-y-4">
          {!canEditSystem && (
            <div className="p-3 rounded text-xs bg-secondary/10 border border-secondary/25 text-secondary">
              {__t("View-only mode: Your staff permissions do not allow modifying Appearance or Maintenance settings.")}</div>
          )}

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-5 shadow-2xs space-y-4">
            <div className="border-b border-slate-100 dark:border-slate-800 pb-3 flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {__t("Appearance, Colors & Maintenance")}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {__t("Customize institution brand identity, color themes, logo/favicon, and public availability mode.")}</p>
              </div>
              <button
                type="button"
                onClick={handleSaveProfile}
                disabled={savingGeneral || !canEditSystem}
                className="px-4 py-2 rounded text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer shrink-0"
              >
                {savingGeneral ? 'Saving...' : !canEditSystem ? 'View Only Access' : 'Save Appearance'}
              </button>
            </div>

            <div className="space-y-3">
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                {__t("Primary Brand Accent Color")}</label>
              <div className="flex flex-wrap items-center gap-2">
                {PRESET_COLORS.map((color) => (
                  <button
                    key={color.hex}
                    type="button"
                    disabled={!canEditSystem}
                    onClick={() => setProfileForm((prev: any) => ({ ...prev, primary_color: color.hex }))}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded border text-xs cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                      profileForm.primary_color === color.hex
                        ? 'border-slate-900 dark:border-white font-bold bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white'
                        : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <span className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: color.hex }} />
                    <span>{color.name}</span>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {__t("Primary Color Hex")}</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      disabled={!canEditSystem}
                      value={/^#[0-9a-fA-F]{6}$/.test(profileForm.primary_color) ? profileForm.primary_color : '#1e40af'}
                      onChange={(e) => setProfileForm((prev: any) => ({ ...prev, primary_color: e.target.value }))}
                      className="h-8 w-9 rounded border border-slate-300 dark:border-slate-700 bg-transparent cursor-pointer disabled:opacity-60"
                    />
                    <input
                      type="text"
                      name="primary_color"
                      disabled={!canEditSystem}
                      value={profileForm.primary_color}
                      onChange={handleProfileChange}
                      className="w-full font-mono text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden disabled:opacity-60"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {__t("Secondary Color Hex")}</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      disabled={!canEditSystem}
                      value={/^#[0-9a-fA-F]{6}$/.test(profileForm.secondary_color) ? profileForm.secondary_color : '#0ea5e9'}
                      onChange={(e) => setProfileForm((prev: any) => ({ ...prev, secondary_color: e.target.value }))}
                      className="h-8 w-9 rounded border border-slate-300 dark:border-slate-700 bg-transparent cursor-pointer disabled:opacity-60"
                    />
                    <input
                      type="text"
                      name="secondary_color"
                      disabled={!canEditSystem}
                      value={profileForm.secondary_color}
                      onChange={handleProfileChange}
                      className="w-full font-mono text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden disabled:opacity-60"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {__t("Website Theme")}</label>
                  <select
                    name="theme_id"
                    disabled={!canEditSystem}
                    value={profileForm.theme_id || ''}
                    onChange={handleProfileChange}
                    className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden cursor-pointer disabled:opacity-60"
                  >
                    <option value="">{__t("Select Website Theme")}</option>
                    {availableThemes.map((thm: any) => (
                      <option key={thm.id} value={String(thm.id)}>
                        {thm.name}{thm.is_default_theme ? ' (Default)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {__t("Default Website Language")}</label>
                  <select
                    name="default_language"
                    disabled={!canEditSystem}
                    value={profileForm.default_language || 'en'}
                    onChange={handleProfileChange}
                    className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden cursor-pointer disabled:opacity-60"
                  >
                    {SUPPORTED_LANGUAGES.map((lang) => (
                      <option key={lang.code} value={lang.code}>
                        {lang.name} ({lang.nativeLabel})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {__t("Body Font Family")}</label>
                  <select
                    name="font_family"
                    disabled={!canEditSystem}
                    value={profileForm.font_family || 'Inter'}
                    onChange={handleProfileChange}
                    className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden cursor-pointer disabled:opacity-60"
                  >
                    {WEBSITE_FONT_OPTIONS.map((f) => (
                      <option key={f.value} value={f.value}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {__t("Heading Font Family")}</label>
                  <select
                    name="heading_font"
                    disabled={!canEditSystem}
                    value={profileForm.heading_font || 'Inter'}
                    onChange={handleProfileChange}
                    className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden cursor-pointer disabled:opacity-60"
                  >
                    {WEBSITE_FONT_OPTIONS.map((f) => (
                      <option key={f.value} value={f.value}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {__t("Logo URL")}</label>
                  <input
                    type="text"
                    name="logo"
                    disabled={!canEditSystem}
                    placeholder={__t("https://...")}
                    value={profileForm.logo}
                    onChange={handleProfileChange}
                    className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden disabled:opacity-60"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {__t("Favicon URL")}</label>
                  <input
                    type="text"
                    name="favicon"
                    disabled={!canEditSystem}
                    placeholder={__t("https://...")}
                    value={profileForm.favicon}
                    onChange={handleProfileChange}
                    className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden disabled:opacity-60"
                  />
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                {__t("Platform Maintenance Mode")}</h4>
              <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-slate-800 dark:text-slate-200">
                <input
                  type="checkbox"
                  name="is_maintenance_mode"
                  disabled={!canEditSystem}
                  checked={profileForm.is_maintenance_mode}
                  onChange={handleProfileChange}
                  className="rounded text-secondary focus:ring-secondary w-4 h-4 cursor-pointer disabled:opacity-60"
                />
                <span>Activate Maintenance Mode (Restricts public access while maintenance is ongoing)</span>
              </label>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {__t("Maintenance Notice for Visitors")}</label>
                <textarea
                  name="maintenance_message"
                  rows={2}
                  disabled={!canEditSystem}
                  value={profileForm.maintenance_message}
                  onChange={handleProfileChange}
                  className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden disabled:opacity-60"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={handleSaveProfile}
                disabled={savingGeneral || !canEditSystem}
                className="px-5 py-2 rounded text-xs font-semibold bg-slate-900 dark:bg-white dark:text-slate-900 hover:opacity-90 text-white transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {savingGeneral ? 'Saving Changes...' : !canEditSystem ? 'View Only Access' : 'Save Appearance & Mode'}
              </button>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'modules' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-5 shadow-2xs space-y-4">
            <div className="border-b border-slate-100 dark:border-slate-800 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {__t("Subscribed Package & Enabled Modules")}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {__t("Plan boundaries and accessible feature scopes available to your institution.")}</p>
              </div>
              <div className="flex items-center gap-2 self-start sm:self-auto">
                {website.subscription_status && (
                  <span className="px-2.5 py-1 rounded text-[10px] font-bold uppercase bg-primary/10 text-primary border border-primary/25">
                    {website.subscription_status}
                    {website.subscription_billing_cycle ? ` • ${website.subscription_billing_cycle}` : ''}
                  </span>
                )}
                <span className="px-3 py-1 rounded text-xs font-bold bg-secondary/10 text-secondary border border-secondary/25">
                  {website.package_name || 'Standard Tier'}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div className="p-3 rounded border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40">
                <span className="text-[10px] font-bold text-slate-400 uppercase">{__t("Active Students")}</span>
                <p className="text-base font-bold font-mono text-slate-900 dark:text-white mt-0.5">
                  {website.headcount ? `${website.headcount.activeStudents} / ${website.headcount.maxStudents}` : (website.package_max_students ?? 'Unlimited')}
                </p>
              </div>

              <div className="p-3 rounded border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40">
                <span className="text-[10px] font-bold text-slate-400 uppercase">{__t("Teachers")}</span>
                <p className="text-base font-bold font-mono text-slate-900 dark:text-white mt-0.5">
                  {website.headcount ? `${website.headcount.activeTeachers} / ${website.headcount.maxTeachers}` : (website.package_max_teachers ?? 'Unlimited')}
                </p>
              </div>

              <div className="p-3 rounded border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40">
                <span className="text-[10px] font-bold text-slate-400 uppercase">{__t("Staff")}</span>
                <p className="text-base font-bold font-mono text-slate-900 dark:text-white mt-0.5">
                  {website.headcount ? `${website.headcount.activeStaff} / ${website.headcount.maxStaff}` : (website.package_max_staff ?? 'Unlimited')}
                </p>
              </div>

              <div className="p-3 rounded border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40">
                <span className="text-[10px] font-bold text-slate-400 uppercase">{__t("Officers")}</span>
                <p className="text-base font-bold font-mono text-slate-900 dark:text-white mt-0.5">
                  {website.headcount ? `${website.headcount.activeOfficers} / ${website.headcount.maxOfficers}` : (website.package_max_officers ?? '10')}
                </p>
              </div>

              <div className="p-3 rounded border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40">
                <span className="text-[10px] font-bold text-slate-400 uppercase">{__t("Storage Limit")}</span>
                <p className="text-base font-bold font-mono text-slate-900 dark:text-white mt-0.5">
                  {website.package_max_storage_mb ? `${website.package_max_storage_mb} MB` : 'Unlimited'}
                </p>
              </div>
            </div>

            <div className="pt-2">
              <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider mb-2">
                Operational Control Modules ({modules.length})
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                {modules.map((m: any) => (
                  <div
                    key={m.id || m.slug}
                    className="p-3 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between"
                  >
                    <div className="min-w-0 pr-2">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{m.name}</p>
                      <span className="text-[10px] font-mono text-slate-400 truncate block">{m.path || m.category}</span>
                    </div>
                    <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'portals' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-5 shadow-2xs space-y-4">
            <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">{__t("Direct Institutional Portals")}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {__t("Quick entry points for students, applicants, faculty, staff, and officers on this campus domain.")}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                {
                  key: 'student',
                  title: 'Student Access Portal',
                  badge: 'PUBLIC',
                  badgeClass: 'bg-primary/10 text-primary',
                  url: portals.student || '/auth/student',
                },
                {
                  key: 'teacher',
                  title: 'Faculty / Teacher Portal',
                  badge: 'SECURE',
                  badgeClass: 'bg-secondary/10 text-secondary',
                  url: portals.teacher || '/auth/access/teacher/login',
                },
                {
                  key: 'staff',
                  title: 'Staff Administration Portal',
                  badge: 'INTERNAL',
                  badgeClass: 'bg-primary/10 text-primary',
                  url: portals.staff || '/auth/access/staff/login',
                },
                {
                  key: 'officer',
                  title: 'Officer / Executive Portal',
                  badge: 'EXECUTIVE',
                  badgeClass: 'bg-secondary/10 text-secondary',
                  url: portals.officer || '/auth/access/officer/login',
                },
              ].map((portal) => (
                <div
                  key={portal.key}
                  className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">{portal.title}</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${portal.badgeClass}`}>
                      {portal.badge}
                    </span>
                  </div>
                  <p className="text-xs font-mono text-slate-600 dark:text-slate-300 break-all bg-slate-50 dark:bg-slate-800 p-2 rounded border border-slate-100 dark:border-slate-700">
                    {portal.url}
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopy(portal.url, portal.key)}
                      className="px-3 py-1.5 rounded text-xs border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      {copiedKey === portal.key ? 'Copied!' : 'Copy URL'}
                    </button>
                    <a
                      href={portal.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded text-xs bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 font-medium"
                    >
                      {__t("Open Portal")}</a>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
