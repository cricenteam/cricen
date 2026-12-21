'use client';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import { FiUserPlus, FiUser, FiMail, FiPhone, FiCalendar, FiDollarSign, FiUpload, FiTrash2, FiCheck, FiX, FiArrowLeft, FiList, FiCheckCircle, FiLock, FiMapPin, FiBriefcase, FiCopy } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';
const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];
const GENDERS = [
    { label: 'Male', value: 'male' },
    { label: 'Female', value: 'female' },
    { label: 'Other', value: 'other' }
];
const DEPARTMENTS = [
    { value: 'Administration', label: 'Administration' },
    { value: 'Accounts', label: 'Accounts & Finance' },
    { value: 'Hall', label: 'Hall & Dormitory' },
    { value: 'Library', label: 'Library & Archival' },
    { value: 'Club', label: 'Student Clubs & Activities' },
    { value: 'Hostel', label: 'Hostel Management' },
    { value: 'Inventory', label: 'Inventory & Procurement' },
    { value: 'General', label: 'General Administration' }
];
const RELIGIONS = ['Islam', 'Hinduism', 'Christianity', 'Buddhism', 'Other'];
export default function OfficerRegistrationPage() {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const router = useRouter();
    const { website } = useTenantWebsite();
    const domain = params?.domain || '';
    const currency = website?.currency_symbol || (website?.currency ? `${website.currency} ` : 'BDT ');
    const fileInputRef = useRef<any>(null);
    const [payrolls, setPayrolls] = useState<any>([]);
    const [loadingPayrolls, setLoadingPayrolls] = useState<any>(true);
    const [formData, setFormData] = useState<any>({
        name: '',
        email: '',
        phone: '',
        department: 'Administration',
        designation: 'Officer',
        nid_number: '',
        gender: 'male',
        blood_group: 'O+',
        date_of_birth: '',
        religion: 'Islam',
        address: '',
        permanent_address: '',
        joining_date: new Date().toISOString().split('T')[0],
        payroll_id: '',
        photo_url: '',
        photo_id: '',
        password: '',
        bio: '',
        is_active: true
    });
    const [selectedPhotoFile, setSelectedPhotoFile] = useState<any>(null);
    const [photoPreview, setPhotoPreview] = useState<any>('');
    const [submitting, setSubmitting] = useState<any>(false);
    const [successData, setSuccessData] = useState<any>(null);
    const [copiedLink, setCopiedLink] = useState<any>(false);
    const [toastMessage, setToastMessage] = useState<any>(null);
    const [toastError, setToastError] = useState<any>(null);
    const showToast = useCallback((msg: any, isErr: any = false) => {
        if (isErr) {
            setToastError(msg);
            setTimeout(() => setToastError(null), 4500);
        }
        else {
            setToastMessage(msg);
            setTimeout(() => setToastMessage(null), 3500);
        }
    }, []);
    useEffect(() => {
        async function loadPayrolls() {
            if (!domain)
                return;
            try {
                setLoadingPayrolls(true);
                const res = await fetch(`/api/${domain}/staff-panel/officer-payrolls`);
                const data = await res.json();
                if (data.success && Array.isArray(data.payrolls)) {
                    setPayrolls(data.payrolls.filter((p: any) => p.is_active));
                }
            }
            catch (err: any) {
                console.error('Failed to load officer payroll scales:', err);
            }
            finally {
                setLoadingPayrolls(false);
            }
        }
        loadPayrolls();
    }, [domain]);
    const selectedPayroll = payrolls.find((p: any) => String(p.id) === String(formData.payroll_id));
    const handlePhotoSelect = (e: any) => {
        const file = e.target.files?.[0];
        if (!file)
            return;
        if (!file.type.startsWith('image/')) {
            showToast('Please select a valid image file (PNG, JPG, WEBP).', true);
            return;
        }
        if (file.size > 5 * 1024 * 1024) {
            showToast('Image size exceeds 5MB limit.', true);
            return;
        }
        setSelectedPhotoFile(file);
        if (photoPreview && photoPreview.startsWith('blob:')) {
            URL.revokeObjectURL(photoPreview);
        }
        const objectUrl = URL.createObjectURL(file);
        setPhotoPreview(objectUrl);
    };
    useEffect(() => {
        return () => {
            if (photoPreview && photoPreview.startsWith('blob:')) {
                URL.revokeObjectURL(photoPreview);
            }
        };
    }, [photoPreview]);
    const handleRemovePhoto = () => {
        setSelectedPhotoFile(null);
        if (photoPreview) {
            URL.revokeObjectURL(photoPreview);
            setPhotoPreview('');
        }
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };
    const handleChange = (e: any) => {
        const { name, value, type, checked } = e.target;
        setFormData((prev: any) => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : value
        }));
    };
    const handleSubmit = async (e: any) => {
        e.preventDefault();
        if (!formData.name.trim()) {
            showToast('Officer full name is required.', true);
            return;
        }
        if (!formData.email.trim()) {
            showToast('Officer email address is required.', true);
            return;
        }
        if (!formData.phone.trim()) {
            showToast('Officer phone number is required.', true);
            return;
        }
        if (!formData.department) {
            showToast('Department placement is required.', true);
            return;
        }
        try {
            setSubmitting(true);
            const submissionData = new FormData();
            submissionData.append('name', formData.name.trim() as any);
            submissionData.append('email', formData.email.trim() as any);
            submissionData.append('phone', formData.phone.trim() as any);
            submissionData.append('department', formData.department as any);
            submissionData.append('designation', formData.designation.trim() || 'Officer' as any);
            submissionData.append('nid_number', formData.nid_number.trim() as any);
            submissionData.append('gender', formData.gender as any);
            submissionData.append('blood_group', formData.blood_group || '' as any);
            submissionData.append('date_of_birth', formData.date_of_birth || '' as any);
            submissionData.append('religion', formData.religion || '' as any);
            submissionData.append('address', formData.address.trim() as any);
            submissionData.append('permanent_address', formData.permanent_address.trim() as any);
            submissionData.append('joining_date', formData.joining_date || '' as any);
            submissionData.append('bio', formData.bio.trim() as any);
            submissionData.append('is_active', formData.is_active as any);
            if (formData.payroll_id) {
                submissionData.append('payroll_id', formData.payroll_id as any);
            }
            if (formData.password) {
                submissionData.append('password', formData.password as any);
            }
            if (selectedPhotoFile) {
                submissionData.append('file', selectedPhotoFile as any);
            }
            const res = await fetch(`/api/${domain}/staff-panel/officers`, {
                method: 'POST',
                body: submissionData
            });
            const data = await res.json();
            if (data.success) {
                showToast('Officer registered successfully!');
                setSuccessData(data);
            }
            else {
                showToast(data.error || 'Failed to register officer.', true);
            }
        }
        catch (err: any) {
            console.error('Registration error:', err);
            showToast('An error occurred during submission. Please check network.', true);
        }
        finally {
            setSubmitting(false);
        }
    };
    const handleCopyLink = () => {
        if (successData?.verificationUrl) {
            navigator.clipboard.writeText(successData.verificationUrl);
            setCopiedLink(true);
            setTimeout(() => setCopiedLink(false), 2500);
        }
    };
    const handleResetForm = () => {
        setSuccessData(null);
        handleRemovePhoto();
        setFormData({
            name: '',
            email: '',
            phone: '',
            department: 'Administration',
            designation: 'Officer',
            nid_number: '',
            gender: 'male',
            blood_group: 'O+',
            date_of_birth: '',
            religion: 'Islam',
            address: '',
            permanent_address: '',
            joining_date: new Date().toISOString().split('T')[0],
            payroll_id: '',
            photo_url: '',
            photo_id: '',
            password: '',
            bio: '',
            is_active: true
        });
    };
    return (<div className="w-full space-y-6 pb-16">
      {toastMessage && (<div className="fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-3 bg-primary text-light text-sm font-medium rounded-lg animate-in fade-in slide-in-from-top-2 duration-200">
          <FiCheck className="w-4 h-4 shrink-0"/>
          <span>{toastMessage}</span>
        </div>)}
      {toastError && (<div className="fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-3 bg-secondary text-light text-sm font-medium rounded-lg animate-in fade-in slide-in-from-top-2 duration-200">
          <FiX className="w-4 h-4 shrink-0"/>
          <span>{toastError}</span>
        </div>)}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs text-fg-subtle mb-1">
            <Link href={`/${domain}/staff-panel`} className="hover:text-primary transition-colors">
              {t("Staff Portal")}</Link>
            <span>/</span>
            <Link href={`/${domain}/staff-panel/officer-list`} className="hover:text-primary transition-colors">
              {t("Officers")}</Link>
            <span>/</span>
            <span className="text-fg font-medium">{t("New Registration")}</span>
          </div>
          <h1 className="text-2xl font-bold text-fg flex items-center gap-2.5">
            <FiUserPlus className="text-primary w-6 h-6"/>
            {t("Officer Registration")}</h1>
          <p className="text-xs sm:text-sm text-fg-subtle mt-0.5">
            {t("Enroll an administrative officer and directly assign an institutional payroll scale.")}</p>
        </div>

        <div className="flex items-center gap-2">
          <Link href={`/${domain}/staff-panel/officer-list`} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border bg-surface bg-surface-hover hover:bg-bg-subtle hover:bg-surface-muted text-fg-muted text-fg text-xs font-medium transition">
            <FiList className="w-3.5 h-3.5"/>
            {t("Officer Roster")}</Link>
          <Link href={`/${domain}/staff-panel/officer-payroll`} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border bg-surface bg-surface-hover hover:bg-bg-subtle hover:bg-surface-muted text-fg-muted text-fg text-xs font-medium transition">
            <FiDollarSign className="w-3.5 h-3.5"/>
            {t("Payroll Scales")}</Link>
        </div>
      </div>

      {successData && (<div className="p-5 rounded-xl border border-primary/30 bg-primary/10 text-fg space-y-4">
          <div className="flex items-start gap-3">
            <FiCheckCircle className="w-6 h-6 text-primary shrink-0 mt-0.5"/>
            <div className="space-y-1">
              <h3 className="font-semibold text-base text-fg">
                {t("Officer")}{' '}{successData.officer?.name} {t("registered successfully!")}</h3>
              <p className="text-xs text-fg-muted">
                {t("A verification invitation link has been generated. The officer can use this link to establish their password and verify their account.")}</p>
            </div>
          </div>

          {successData.verificationUrl && (<div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-primary/20">
              <input type="text" readOnly value={successData.verificationUrl} className="w-full text-xs font-mono px-3 py-2 rounded-lg bg-surface border border-primary/30 text-fg select-all"/>
              <button type="button" onClick={handleCopyLink} className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-primary hover:bg-primary-dark text-light text-xs font-medium shrink-0 cursor-pointer transition">
                {copiedLink ? <FiCheck className="w-3.5 h-3.5"/> : <FiCopy className="w-3.5 h-3.5"/>}
                {copiedLink ? 'Copied' : 'Copy Link'}
              </button>
            </div>)}

          <div className="flex items-center gap-3 pt-2">
            <Link href={`/${domain}/staff-panel/officer-list`} className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-dark text-light text-xs font-medium transition cursor-pointer">
              {t("Go to Officer List")}{" →"}</Link>
            <button type="button" onClick={handleResetForm} className="px-4 py-2 rounded-lg border border-primary/40 text-primary hover:bg-primary/10 text-xs font-medium transition cursor-pointer">
              {t("Register Another Officer")}</button>
          </div>
        </div>)}

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="p-5 rounded-xl border border-border bg-surface space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-border">
                <FiUser className="w-4 h-4 text-primary"/>
                <h2 className="text-sm font-semibold text-fg uppercase tracking-wider">
                  {t("1. Personal Information")}</h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-fg-muted mb-1">
                    {t("Officer Full Name")}{' '}<span className="text-secondary">*</span>
                  </label>
                  <input type="text" name="name" value={formData.name} onChange={handleChange} required placeholder={t("e.g. Tariqul Islam")} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface bg-surface-hover text-fg placeholder:text-fg-subtle focus:outline-hidden focus:ring-2 focus:ring-primary"/>
                </div>

                <div>
                  <label className="block text-xs font-medium text-fg-muted mb-1">
                    {t("Official Email")}{' '}<span className="text-secondary">*</span>
                  </label>
                  <div className="relative">
                    <FiMail className="w-3.5 h-3.5 text-fg-subtle absolute left-3 top-3 pointer-events-none"/>
                    <input type="email" name="email" value={formData.email} onChange={handleChange} required placeholder={t("officer@institution.edu")} className="w-full text-xs pl-8 pr-3 py-2 rounded-lg border border-border bg-surface bg-surface-hover text-fg placeholder:text-fg-subtle focus:outline-hidden focus:ring-2 focus:ring-primary"/>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-fg-muted mb-1">
                    {t("Primary Contact Phone")}{' '}<span className="text-secondary">*</span>
                  </label>
                  <div className="relative">
                    <FiPhone className="w-3.5 h-3.5 text-fg-subtle absolute left-3 top-3 pointer-events-none"/>
                    <input type="tel" name="phone" value={formData.phone} onChange={handleChange} required placeholder={t("+880 1XXX-XXXXXX")} className="w-full text-xs pl-8 pr-3 py-2 rounded-lg border border-border bg-surface bg-surface-hover text-fg placeholder:text-fg-subtle focus:outline-hidden focus:ring-2 focus:ring-primary"/>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-fg-muted mb-1">
                    National ID (NID / Smart Card)
                  </label>
                  <input type="text" name="nid_number" value={formData.nid_number} onChange={handleChange} placeholder={t("NID or Smart Card number")} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface bg-surface-hover text-fg placeholder:text-fg-subtle focus:outline-hidden focus:ring-2 focus:ring-primary"/>
                </div>

                <div>
                  <label className="block text-xs font-medium text-fg-muted mb-1">
                    {t("Date of Birth")}</label>
                  <div className="relative">
                    <FiCalendar className="w-3.5 h-3.5 text-fg-subtle absolute left-3 top-3 pointer-events-none"/>
                    <input type="date" name="date_of_birth" value={formData.date_of_birth} onChange={handleChange} className="w-full text-xs pl-8 pr-3 py-2 rounded-lg border border-border bg-surface bg-surface-hover text-fg placeholder:text-fg-subtle focus:outline-hidden focus:ring-2 focus:ring-primary"/>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-fg-muted mb-1">
                    {t("Gender")}</label>
                  <select name="gender" value={formData.gender} onChange={handleChange} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:ring-2 focus:ring-primary">
                    {GENDERS.map((g: any) => (<option key={g.value} value={g.value}>
                        {g.label}
                      </option>))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-fg-muted mb-1">
                    {t("Blood Group")}</label>
                  <select name="blood_group" value={formData.blood_group} onChange={handleChange} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:ring-2 focus:ring-primary">
                    <option value="">{t("Select Blood Group")}</option>
                    {BLOOD_GROUPS.map((bg: any) => (<option key={bg} value={bg}>
                        {bg}
                      </option>))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-fg-muted mb-1">
                    {t("Religion")}</label>
                  <select name="religion" value={formData.religion} onChange={handleChange} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:ring-2 focus:ring-primary">
                    {RELIGIONS.map((rel: any) => (<option key={rel} value={rel}>
                        {rel}
                      </option>))}
                  </select>
                </div>
              </div>
            </div>

            <div className="p-5 rounded-xl border border-border bg-surface space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-border">
                <FiBriefcase className="w-4 h-4 text-primary"/>
                <h2 className="text-sm font-semibold text-fg uppercase tracking-wider">
                  {t("2. Department & Administrative Designation")}</h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-fg-muted mb-1">
                    {t("Department Unit")}{' '}<span className="text-secondary">*</span>
                  </label>
                  <select name="department" value={formData.department} onChange={handleChange} required className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface bg-surface-hover text-fg font-medium focus:outline-hidden focus:ring-2 focus:ring-primary">
                    {DEPARTMENTS.map((dept: any) => (<option key={dept.value} value={dept.value}>
                        {dept.label}
                      </option>))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-fg-muted mb-1">
                    {t("Designation Title")}{' '}<span className="text-secondary">*</span>
                  </label>
                  <input type="text" name="designation" value={formData.designation} onChange={handleChange} required placeholder={t("e.g. Senior Officer")} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface bg-surface-hover text-fg placeholder:text-fg-subtle focus:outline-hidden focus:ring-2 focus:ring-primary"/>
                </div>

                <div>
                  <label className="block text-xs font-medium text-fg-muted mb-1">
                    {t("Date of Joining")}</label>
                  <input type="date" name="joining_date" value={formData.joining_date} onChange={handleChange} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:ring-2 focus:ring-primary"/>
                </div>
              </div>
            </div>

            <div className="p-5 rounded-xl border border-border bg-surface space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-border">
                <FiMapPin className="w-4 h-4 text-primary"/>
                <h2 className="text-sm font-semibold text-fg uppercase tracking-wider">
                  {t("3. Address & Biography")}</h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-fg-muted mb-1">
                    {t("Current / Present Address")}</label>
                  <textarea rows={2} name="address" value={formData.address} onChange={handleChange} placeholder={t("Present residential address")} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface bg-surface-hover text-fg placeholder:text-fg-subtle focus:outline-hidden focus:ring-2 focus:ring-primary resize-none"/>
                </div>

                <div>
                  <label className="block text-xs font-medium text-fg-muted mb-1">
                    {t("Permanent Address")}</label>
                  <textarea rows={2} name="permanent_address" value={formData.permanent_address} onChange={handleChange} placeholder={t("Permanent residential address")} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface bg-surface-hover text-fg placeholder:text-fg-subtle focus:outline-hidden focus:ring-2 focus:ring-primary resize-none"/>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-fg-muted mb-1">
                    {t("Professional Biography & Responsibilities")}</label>
                  <textarea rows={3} name="bio" value={formData.bio} onChange={handleChange} placeholder={t("Key duties and administrative background...")} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface bg-surface-hover text-fg placeholder:text-fg-subtle focus:outline-hidden focus:ring-2 focus:ring-primary resize-none"/>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="p-5 rounded-xl border-2 border-primary/25 bg-primary/5 bg-surface space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-primary/15">
                <div className="flex items-center gap-2">
                  <FiDollarSign className="w-5 h-5 text-primary"/>
                  <div>
                    <h2 className="text-sm font-semibold text-fg">
                      {t("Payroll Scale Assignment")}</h2>
                    <p className="text-[10px] text-fg-subtle">
                      Direct mapping (no separate salary entry required)
                    </p>
                  </div>
                </div>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                  {t("Direct Sync")}</span>
              </div>

              <div>
                <label className="block text-xs font-medium text-fg-muted mb-1">
                  {t("Assign Officer Payroll Scale")}</label>
                <select name="payroll_id" value={formData.payroll_id} onChange={handleChange} className="w-full text-xs px-3 py-2.5 rounded-lg border border-border bg-surface bg-surface-hover text-fg font-medium focus:outline-hidden focus:ring-2 focus:ring-primary">
                  <option value="">-- No Scale Assigned (0.00) --</option>
                  {loadingPayrolls ? (<option disabled>{t("Loading payroll scales...")}</option>) : (payrolls.map((p: any) => (<option key={p.id} value={p.id}>
                        {p.title} ({p.grade_code || 'STANDARD'}) — Net: {currency}{Number(p.net_salary || 0).toLocaleString()}
                      </option>)))}
                </select>
                <p className="text-[11px] text-fg-subtle mt-1">
                  {t("Select grade scale to automatically link salary components upon creation.")}</p>
              </div>

              {selectedPayroll ? (<div className="p-3.5 rounded-lg border border-primary/25 bg-surface bg-surface-hover space-y-2.5 text-xs animate-in fade-in duration-200">
                  <div className="flex items-center justify-between font-semibold text-fg border-b border-border pb-2">
                    <span>{t("Grade Scale")}{":"}</span>
                    <span className="font-mono text-primary">
                      {selectedPayroll.grade_code || selectedPayroll.title}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-y-1.5 text-fg-muted text-[11px]">
                    <span>{t("Basic Salary")}{":"}</span>
                    <span className="text-right font-mono font-medium">
                      {currency}{Number(selectedPayroll.basic_salary || 0).toLocaleString()}
                    </span>

                    <span>{t("House Rent")}{":"}</span>
                    <span className="text-right font-mono">
                      +{currency}{Number(selectedPayroll.house_rent || 0).toLocaleString()}
                    </span>

                    <span>{t("Medical Allowance")}{":"}</span>
                    <span className="text-right font-mono">
                      +{currency}{Number(selectedPayroll.medical_allowance || 0).toLocaleString()}
                    </span>

                    <span>{t("Transport / Other")}{":"}</span>
                    <span className="text-right font-mono">
                      +{currency}{(Number(selectedPayroll.transport_allowance || 0) + Number(selectedPayroll.other_allowance || 0)).toLocaleString()}
                    </span>

                    <span className="text-fg-subtle pt-1 border-t border-border">{t("Gross Monthly")}{":"}</span>
                    <span className="text-right font-mono font-semibold pt-1 border-t border-border text-fg">
                      {currency}{Number(selectedPayroll.gross_salary || 0).toLocaleString()}
                    </span>

                    <span className="text-secondary">{t("Total Deductions")}{":"}</span>
                    <span className="text-right font-mono text-secondary">
                      -{currency}{Number(selectedPayroll.total_deductions || 0).toLocaleString()}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-md bg-primary/10 border border-primary/20 flex items-center justify-between text-primary font-bold">
                    <span>{t("Net Monthly Pay")}{":"}</span>
                    <span className="font-mono text-sm">
                      {currency}{Number(selectedPayroll.net_salary || 0).toLocaleString()}
                    </span>
                  </div>
                </div>) : (<div className="p-3 rounded-lg border border-dashed border-border bg-bg-subtle bg-surface-hover text-center text-xs text-fg-subtle">
                  {t("No payroll scale selected. Officer can be assigned to a scale later or choose one above.")}</div>)}
            </div>

            <div className="p-5 rounded-xl border border-border bg-surface space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-border">
                <FiUpload className="w-4 h-4 text-primary"/>
                <h2 className="text-sm font-semibold text-fg uppercase tracking-wider">
                  {t("Officer Photo")}</h2>
              </div>

              <div className="flex flex-col items-center justify-center text-center">
                {photoPreview ? (<div className="relative group mb-3">
                    <img src={photoPreview} alt="Officer Preview" className="w-32 h-32 rounded-xl object-cover border-2 border-primary"/>
                    <button type="button" onClick={handleRemovePhoto} className="absolute -top-2 -right-2 p-1.5 rounded-full bg-secondary hover:bg-secondary-dark text-light transition cursor-pointer" title={t("Remove Photo")}>
                      <FiTrash2 className="w-3.5 h-3.5"/>
                    </button>
                  </div>) : (<div onClick={() => fileInputRef.current?.click()} className="w-full py-8 border-2 border-dashed border-border hover:border-primary rounded-xl flex flex-col items-center justify-center gap-2 cursor-pointer transition bg-bg-subtle bg-surface-hover">
                    <div className="p-3 rounded-full bg-primary/10 text-primary">
                      <FiUpload className="w-5 h-5"/>
                    </div>
                    <span className="text-xs font-medium text-fg-muted">
                      {t("Click to choose officer photo")}</span>
                    <span className="text-[10px] text-fg-subtle">
                      {t("PNG, JPG, WEBP up to 5MB")}</span>
                  </div>)}

                <input ref={fileInputRef} type="file" accept="image/*" onChange={handlePhotoSelect} className="hidden"/>
              </div>
            </div>

            <div className="p-5 rounded-xl border border-border bg-surface space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-border">
                <FiLock className="w-4 h-4 text-primary"/>
                <h2 className="text-sm font-semibold text-fg uppercase tracking-wider">
                  {t("Account Credentials")}</h2>
              </div>

              <div>
                <label className="block text-xs font-medium text-fg-muted mb-1">
                  {t("Temporary Initial Password")}</label>
                <input type="text" name="password" value={formData.password} onChange={handleChange} placeholder={t("Leave blank for email setup link")} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface bg-surface-hover text-fg placeholder:text-fg-subtle focus:outline-hidden focus:ring-2 focus:ring-primary font-mono"/>
                <p className="text-[10px] text-fg-subtle mt-1">
                  {t("The officer will configure their permanent password through the verification link.")}</p>
              </div>

              <div className="pt-2 flex items-center justify-between border-t border-border">
                <div>
                  <span className="text-xs font-medium text-fg block">
                    {t("Active Officer Status")}</span>
                  <span className="text-[10px] text-fg-subtle block">
                    {t("Allow login and active duty upon verification")}</span>
                </div>
                <input type="checkbox" name="is_active" checked={formData.is_active} onChange={handleChange} className="w-4 h-4 rounded accent-primary focus:ring-primary cursor-pointer"/>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 rounded-xl border border-border bg-surface">
          <Link href={`/${domain}/staff-panel/officer-list`} className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg border border-border text-fg-muted hover:bg-bg-subtle hover:bg-surface-hover text-xs font-medium transition cursor-pointer">
            <FiArrowLeft className="w-3.5 h-3.5"/>
            {t("Cancel & Return to List")}</Link>

          <button type="submit" disabled={submitting} className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg bg-primary hover:bg-primary-dark text-light text-xs font-semibold transition disabled:opacity-50 cursor-pointer min-w-[200px]">
            {submitting ? (<div className="loader loader-sm loader-white"/>) : (<>
                <FiUserPlus className="w-4 h-4"/>
                Register Officer & Link Payroll
              </>)}
          </button>
        </div>
      </form>
    </div>);
}
