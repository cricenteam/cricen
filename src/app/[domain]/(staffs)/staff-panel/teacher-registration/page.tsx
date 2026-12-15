'use client';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import { FiUserPlus, FiUser, FiAward, FiUpload, FiTrash2, FiPlus, FiCheck, FiX, FiArrowLeft, FiList, FiCheckCircle, FiMapPin, FiCopy, FiExternalLink, FiDollarSign } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];
const GENDERS = [
    { label: 'Male', value: 'male' },
    { label: 'Female', value: 'female' },
    { label: 'Other', value: 'other' }
];

export default function TeacherRegistrationPage() {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const { tenantUrl, slug } = useTenantWebsite();
    const domain = params?.domain || slug || '';
    const apiBase = domain ? `/api/${domain}` : '/api';
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const [designations, setDesignations] = useState<any[]>([]);
    const [payrolls, setPayrolls] = useState<any[]>([]);
    const [teacherSettings, setTeacherSettings] = useState<any>(null);
    const [permissions, setPermissions] = useState<any>({ canView: true, canCreate: true, canEdit: true, canDelete: true });
    const [hasFetched, setHasFetched] = useState<boolean>(false);

    const [formData, setFormData] = useState<any>({
        name: '',
        email: '',
        number: '',
        emergency_contact: '',
        gender: 'male',
        blood_group: 'O+',
        date_of_birth: '',
        religion: 'Islam',
        address: '',
        permanent_address: '',
        joining_date: new Date().toISOString().split('T')[0],
        payroll_id: '',
        designation_id: '',
        photo_url: '',
        photo_id: '',
        password: '',
        is_active: true
    });
    const [activeTouched, setActiveTouched] = useState<boolean>(false);

    const [qualifications, setQualifications] = useState<any[]>([
        { degree: '', institute: '', board: '', passing_year: '', result: '' }
    ]);
    const [selectedPhotoFile, setSelectedPhotoFile] = useState<File | null>(null);
    const [photoPreview, setPhotoPreview] = useState<string>('');
    const [submitting, setSubmitting] = useState<boolean>(false);
    const [toastMessage, setToastMessage] = useState<string | null>(null);
    const [toastError, setToastError] = useState<string | null>(null);

    const [quickDesigModal, setQuickDesigModal] = useState<boolean>(false);
    const [newDesigTitle, setNewDesigTitle] = useState<string>('');
    const [newDesigDesc, setNewDesigDesc] = useState<string>('');
    const [creatingDesig, setCreatingDesig] = useState<boolean>(false);

    const [createdResult, setCreatedResult] = useState<any>(null);
    const [linkCopied, setLinkCopied] = useState<boolean>(false);

    const showToast = useCallback((msg: string, isErr: boolean = false) => {
        if (isErr) {
            setToastError(msg);
            setTimeout(() => setToastError(null), 4500);
        } else {
            setToastMessage(msg);
            setTimeout(() => setToastMessage(null), 3500);
        }
    }, []);

    useEffect(() => {
        let active = true;
        if (!domain) return;
        Promise.all([
            fetch(`${apiBase}/staff/panel/teacher/designations`).then((r) => r.json()).catch(() => ({})),
            fetch(`${apiBase}/staff/panel/teacher-payrolls`).then((r) => r.json()).catch(() => ({})),
            fetch(`${apiBase}/staff/panel/teacher/settings`).then((r) => r.json()).catch(() => ({}))
        ]).then(([desData, payData, setData]) => {
            if (!active) return;
            if (desData?.success && Array.isArray(desData.designations)) {
                setDesignations(desData.designations);
                if (desData.designations.length > 0) {
                    setFormData((prev: any) => {
                        if (!prev.designation_id || !desData.designations.some((d: any) => String(d.id) === String(prev.designation_id))) {
                            return { ...prev, designation_id: String(desData.designations[0].id) };
                        }
                        return prev;
                    });
                }
            }
            if (payData?.success && Array.isArray(payData.payrolls)) {
                setPayrolls(payData.payrolls.filter((p: any) => p.is_active));
            }
            if (setData?.success) {
                if (setData.settings) {
                    setTeacherSettings(setData.settings);
                    setFormData((prev: any) => (
                        activeTouched ? prev : { ...prev, is_active: !setData.settings.require_verification }
                    ));
                }
                if (setData.permissions) {
                    setPermissions(setData.permissions);
                }
            }
            setHasFetched(true);
        });
        return () => {
            active = false;
        };
    }, [domain, apiBase, activeTouched]);

    useEffect(() => {
        return () => {
            if (photoPreview && photoPreview.startsWith('blob:')) {
                URL.revokeObjectURL(photoPreview);
            }
        };
    }, [photoPreview]);

    const handleInputChange = (e: any) => {
        const { name, value, type, checked } = e.target;
        if (name === 'is_active') {
            setActiveTouched(true);
        }
        setFormData((prev: any) => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : value
        }));
    };

    const handleQualChange = (index: number, field: string, value: string) => {
        setQualifications((prev) => {
            const updated = [...prev];
            updated[index] = { ...updated[index], [field]: value };
            return updated;
        });
    };

    const addQualificationRow = () => {
        setQualifications((prev) => [
            ...prev,
            { degree: '', institute: '', board: '', passing_year: '', result: '' }
        ]);
    };

    const removeQualificationRow = (index: number) => {
        setQualifications((prev) => prev.filter((_, i) => i !== index));
    };

    const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (!file.type.startsWith('image/')) {
            showToast('Please select a valid image file (PNG, JPG, WebP).', true);
            return;
        }
        if (file.size > 5 * 1024 * 1024) {
            showToast('Image size exceeds 5MB limit.', true);
            return;
        }
        if (photoPreview && photoPreview.startsWith('blob:')) {
            URL.revokeObjectURL(photoPreview);
        }
        setSelectedPhotoFile(file);
        const localUrl = URL.createObjectURL(file);
        setPhotoPreview(localUrl);
        setFormData((prev: any) => ({
            ...prev,
            photo_url: localUrl,
            photo_id: ''
        }));
        showToast('Photo selected. It will be uploaded upon registration.');
    };

    const removePhoto = () => {
        if (photoPreview && photoPreview.startsWith('blob:')) {
            URL.revokeObjectURL(photoPreview);
        }
        setSelectedPhotoFile(null);
        setPhotoPreview('');
        setFormData((prev: any) => ({ ...prev, photo_url: '', photo_id: '' }));
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const handleQuickCreateDesignation = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newDesigTitle.trim()) {
            showToast('Designation title is required.', true);
            return;
        }
        try {
            setCreatingDesig(true);
            const res = await fetch(`${apiBase}/staff/panel/teacher/designations`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    title: newDesigTitle.trim(),
                    description: newDesigDesc.trim() || null,
                    display_order: designations.length + 1,
                    is_active: true
                })
            });
            const data = await res.json();
            if (data.success && data.designation?.id) {
                const created = data.designation;
                setDesignations((prev) => [...prev, created]);
                setFormData((prev: any) => ({ ...prev, designation_id: String(created.id) }));
                setNewDesigTitle('');
                setNewDesigDesc('');
                setQuickDesigModal(false);
                showToast(`Designation "${created.title}" created successfully.`);
            } else {
                showToast(data.error || 'Failed to create designation.', true);
            }
        } catch (err) {
            console.error(err);
            showToast('Network error while creating designation.', true);
        } finally {
            setCreatingDesig(false);
        }
    };

    const handleCopyActivationLink = (url: string) => {
        if (!url) return;
        navigator.clipboard.writeText(url);
        setLinkCopied(true);
        showToast('Activation link copied to clipboard.');
        setTimeout(() => setLinkCopied(false), 3000);
    };

    const resetForm = () => {
        if (photoPreview && photoPreview.startsWith('blob:')) {
            URL.revokeObjectURL(photoPreview);
        }
        setActiveTouched(false);
        setFormData({
            name: '',
            email: '',
            number: '',
            emergency_contact: '',
            gender: 'male',
            blood_group: 'O+',
            date_of_birth: '',
            religion: 'Islam',
            address: '',
            permanent_address: '',
            joining_date: new Date().toISOString().split('T')[0],
            payroll_id: '',
            designation_id: designations.length > 0 ? String(designations[0].id) : '',
            photo_url: '',
            photo_id: '',
            password: '',
            is_active: teacherSettings ? !teacherSettings.require_verification : true
        });
        setQualifications([{ degree: '', institute: '', board: '', passing_year: '', result: '' }]);
        setSelectedPhotoFile(null);
        setPhotoPreview('');
        setCreatedResult(null);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (permissions?.canCreate === false) {
            showToast('You do not have permission to register teachers.', true);
            return;
        }
        if (!formData.name.trim()) {
            showToast('Teacher full name is required.', true);
            return;
        }
        if (!formData.email.trim()) {
            showToast('Teacher email address is required.', true);
            return;
        }
        if (!formData.number.trim()) {
            showToast('Teacher phone number is required.', true);
            return;
        }
        if (!formData.designation_id || !Number(formData.designation_id)) {
            showToast('Teacher designation is required.', true);
            return;
        }
        if (formData.password && formData.password.trim().length < 6) {
            showToast('Initial password must be at least 6 characters long.', true);
            return;
        }

        const validQuals = qualifications.filter((q) => q.degree?.trim() && q.institute?.trim());

        try {
            setSubmitting(true);
            const postData = new FormData();
            Object.keys(formData).forEach((key) => {
                if (key === 'designation_id') {
                    postData.append('designation_id', String(Number(formData.designation_id)));
                } else if (key === 'payroll_id') {
                    if (formData.payroll_id && Number(formData.payroll_id)) {
                        postData.append('payroll_id', String(Number(formData.payroll_id)));
                    }
                } else if (key === 'photo_url') {
                    if (formData.photo_url && !formData.photo_url.startsWith('blob:')) {
                        postData.append('photo_url', String(formData.photo_url));
                    }
                } else if (key !== 'salary' && formData[key] !== null && formData[key] !== undefined) {
                    postData.append(key, String(formData[key]));
                }
            });
            postData.append('qualifications', JSON.stringify(validQuals));
            if (selectedPhotoFile) {
                postData.append('photo', selectedPhotoFile);
            }

            const res = await fetch(`${apiBase}/staff/panel/teacher`, {
                method: 'POST',
                body: postData
            });
            const data = await res.json();
            if (!data.success || !data.teacher?.id) {
                showToast(data.error || 'Failed to register teacher.', true);
                return;
            }

            setCreatedResult({
                teacher: data.teacher,
                verificationUrl: data.verificationUrl,
                emailSent: Boolean(data.emailSent),
                message: data.message
            });
            showToast(data.message || `Teacher "${formData.name}" registered successfully.`);
        } catch (err) {
            console.error(err);
            showToast('Network error while registering teacher.', true);
        } finally {
            setSubmitting(false);
        }
    };

    if (!hasFetched) {
        return (
            <div className="w-full min-h-[320px] flex items-center justify-center">
                <div className="loader loader-sm" />
            </div>
        );
    }

    const selectedPayroll = payrolls.find((p) => String(p.id) === String(formData.payroll_id));

    return (
        <div className="w-full space-y-4">
            {toastMessage && (
                <div className="fixed top-5 right-5 z-50 flex items-center gap-2 bg-secondary text-white px-4 py-2.5 rounded shadow-lg text-xs font-medium">
                    <FiCheck className="w-4 h-4 shrink-0" />
                    <span>{toastMessage}</span>
                </div>
            )}
            {toastError && (
                <div className="fixed top-5 right-5 z-50 flex items-center gap-2 bg-primary text-white px-4 py-2.5 rounded shadow-lg text-xs font-medium">
                    <FiX className="w-4 h-4 shrink-0" />
                    <span>{toastError}</span>
                </div>
            )}

            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                <div>
                    <h1 className="text-base font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                        <FiUserPlus className="w-4 h-4 text-primary" />
                        <span>{t("Teacher Registration")}</span>
                    </h1>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {t("Register new institutional faculty members, assign designations, payroll scales, and academic qualifications.")}</p>
                </div>
                <div className="flex items-center gap-2">
                    <Link
                        href={tenantUrl('/staff-panel/teacher-designations')}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                    >
                        <FiAward className="w-3.5 h-3.5 text-primary" />
                        <span>{t("Designations")}</span>
                    </Link>
                    <Link
                        href={tenantUrl('/staff-panel/teacher-list')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold bg-secondary hover:bg-secondary/90 text-white transition"
                    >
                        <FiList className="w-3.5 h-3.5" />
                        <span>{t("Teacher Directory")}</span>
                    </Link>
                </div>
            </div>

            {createdResult && (
                <div className="p-4 rounded border border-secondary/30 bg-secondary/5 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-slate-900 dark:text-white">
                            <FiCheckCircle className="w-5 h-5 text-secondary shrink-0" />
                            <div>
                                <h3 className="text-sm font-bold">{t("Faculty Member Successfully Registered")}</h3>
                                <p className="text-xs text-slate-600 dark:text-slate-300">
                                    {createdResult.teacher.name} ({createdResult.teacher.email})
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <button
                                type="button"
                                onClick={resetForm}
                                className="px-3 py-1.5 rounded text-xs font-medium border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                            >
                                {t("Register Another")}</button>
                            <Link
                                href={tenantUrl('/staff-panel/teacher-list')}
                                className="px-3.5 py-1.5 rounded text-xs font-semibold bg-secondary hover:bg-secondary/90 text-white transition flex items-center gap-1"
                            >
                                <span>{t("Teacher Directory")}</span>
                                <FiArrowLeft className="w-3.5 h-3.5 rotate-180" />
                            </Link>
                        </div>
                    </div>

                    {createdResult.verificationUrl && (
                        <div className="p-2.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs space-y-1.5">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                                <span className="font-semibold text-slate-800 dark:text-slate-200 text-[11px]">
                                    {t("Account Activation & Password Setup Link")}{":"}</span>
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => handleCopyActivationLink(createdResult.verificationUrl)}
                                        className="flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-medium bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 transition cursor-pointer"
                                    >
                                        <FiCopy className="w-3 h-3" />
                                        <span>{linkCopied ? 'Copied' : 'Copy Link'}</span>
                                    </button>
                                    <a
                                        href={createdResult.verificationUrl}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-medium text-primary hover:underline"
                                    >
                                        <span>{t("Open")}</span>
                                        <FiExternalLink className="w-3 h-3" />
                                    </a>
                                </div>
                            </div>
                            <div className="font-mono text-[11px] text-slate-600 dark:text-slate-400 break-all bg-slate-50 dark:bg-slate-800/60 p-2 rounded border border-slate-200 dark:border-slate-700">
                                {createdResult.verificationUrl}
                            </div>
                            <p className="text-[10px] text-slate-500">
                                {createdResult.emailSent
                                    ? 'This invitation link was also dispatched to the teacher email address.'
                                    : 'Email sending skipped or offline. Provide this direct link to the faculty member to complete their profile setup.'}
                            </p>
                        </div>
                    )}
                </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
                {/* 1. Personal Info */}
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs space-y-4">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5 border-b border-slate-100 dark:border-slate-800 pb-2">
                        <FiUser className="w-4 h-4 text-primary" />
                        <span>{t("1. Personal & Contact Information")}</span>
                    </h2>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div className="md:col-span-1 flex flex-col items-center justify-center p-4 border border-dashed border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-800/40 text-center">
                            {formData.photo_url ? (
                                <div className="relative group w-32 h-32 rounded overflow-hidden border-2 border-slate-300 dark:border-slate-700 shadow-sm">
                                    <img src={formData.photo_url} alt="Teacher preview" className="w-full h-full object-cover" />
                                    <button
                                        type="button"
                                        onClick={removePhoto}
                                        className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity text-xs gap-1 cursor-pointer"
                                    >
                                        <FiTrash2 className="w-4 h-4 text-primary" />
                                        <span>{t("Remove")}</span>
                                    </button>
                                </div>
                            ) : (
                                <div className="w-32 h-32 rounded bg-slate-200 dark:bg-slate-800 flex flex-col items-center justify-center text-slate-400">
                                    <FiUser className="w-12 h-12" />
                                    <span className="text-[10px] mt-1 font-medium">{t("No Photo")}</span>
                                </div>
                            )}

                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/png,image/jpeg,image/webp,image/gif"
                                onChange={handlePhotoSelect}
                                className="hidden"
                            />

                            <button
                                type="button"
                                disabled={submitting}
                                onClick={() => fileInputRef.current?.click()}
                                className="mt-3 flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition disabled:opacity-50 cursor-pointer"
                            >
                                <FiUpload className="w-3.5 h-3.5" />
                                <span>{selectedPhotoFile ? 'Change Photo' : 'Select Photo'}</span>
                            </button>
                            <p className="text-[10px] text-slate-400 mt-1">
                                {selectedPhotoFile ? 'Selected — ready to save' : 'Recommended: 300x300 JPG or PNG'}
                            </p>
                        </div>

                        <div className="md:col-span-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                            <div>
                                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                                    {t("Full Name")}{' '}<span className="text-primary">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    name="name"
                                    aria-label={t("Teacher Full Name")}
                                    value={formData.name}
                                    onChange={handleInputChange}
                                    className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
                                />
                            </div>

                            <div>
                                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                                    {t("Email Address")}{' '}<span className="text-primary">*</span>
                                </label>
                                <input
                                    type="email"
                                    required
                                    name="email"
                                    aria-label={t("Teacher Email Address")}
                                    value={formData.email}
                                    onChange={handleInputChange}
                                    className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
                                />
                            </div>

                            <div>
                                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                                    {t("Primary Phone Number")}{' '}<span className="text-primary">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    name="number"
                                    aria-label={t("Teacher Phone Number")}
                                    value={formData.number}
                                    onChange={handleInputChange}
                                    className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
                                />
                            </div>

                            <div>
                                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                                    {t("Emergency Contact")}</label>
                                <input
                                    type="text"
                                    name="emergency_contact"
                                    aria-label={t("Emergency Contact Number")}
                                    value={formData.emergency_contact}
                                    onChange={handleInputChange}
                                    className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
                                />
                            </div>

                            <div>
                                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                                    {t("Gender")}</label>
                                <select
                                    name="gender"
                                    aria-label={t("Gender")}
                                    value={formData.gender}
                                    onChange={handleInputChange}
                                    className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary cursor-pointer"
                                >
                                    {GENDERS.map((g) => (
                                        <option key={g.value} value={g.value}>{g.label}</option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                                    {t("Blood Group")}</label>
                                <select
                                    name="blood_group"
                                    aria-label={t("Blood Group")}
                                    value={formData.blood_group}
                                    onChange={handleInputChange}
                                    className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary cursor-pointer"
                                >
                                    <option value="">{t("Select blood group")}</option>
                                    {BLOOD_GROUPS.map((bg) => (
                                        <option key={bg} value={bg}>{bg}</option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                                    {t("Date of Birth")}</label>
                                <input
                                    type="date"
                                    name="date_of_birth"
                                    aria-label={t("Date of Birth")}
                                    value={formData.date_of_birth}
                                    onChange={handleInputChange}
                                    className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
                                />
                            </div>

                            <div>
                                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                                    {t("Religion")}</label>
                                <input
                                    type="text"
                                    name="religion"
                                    aria-label={t("Religion")}
                                    value={formData.religion}
                                    onChange={handleInputChange}
                                    className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
                                />
                            </div>

                            <div>
                                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                                    Initial Password (Optional)
                                </label>
                                <input
                                    type="password"
                                    name="password"
                                    aria-label={t("Initial Password")}
                                    value={formData.password}
                                    onChange={handleInputChange}
                                    className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
                                />
                                <p className="text-[10px] text-slate-400 mt-1">
                                    Leave blank to auto-generate (min 6 characters if provided).
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <div>
                            <label className="text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1">
                                <FiMapPin className="w-3 h-3 text-slate-400" />
                                <span>{t("Present / Residential Address")}</span>
                            </label>
                            <textarea
                                rows={2}
                                name="address"
                                aria-label={t("Present Address")}
                                value={formData.address}
                                onChange={handleInputChange}
                                className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary resize-none"
                            />
                        </div>

                        <div>
                            <label className="text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1">
                                <FiMapPin className="w-3 h-3 text-slate-400" />
                                <span>{t("Permanent Address")}</span>
                            </label>
                            <textarea
                                rows={2}
                                name="permanent_address"
                                aria-label={t("Permanent Address")}
                                value={formData.permanent_address}
                                onChange={handleInputChange}
                                className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary resize-none"
                            />
                        </div>
                    </div>
                </div>

                {/* 2. Role & Payroll */}
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs space-y-4">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5 border-b border-slate-100 dark:border-slate-800 pb-2">
                        <FiAward className="w-4 h-4 text-secondary" />
                        <span>{t("2. Institutional Role & Employment")}</span>
                    </h2>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <div>
                            <div className="flex items-center justify-between mb-1">
                                <label className="text-[11px] font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1">
                                    <FiAward className="w-3.5 h-3.5 text-secondary" />
                                    <span>{t("Designation")}{' '}<span className="text-primary">*</span></span>
                                </label>
                                {permissions?.canCreate !== false && (
                                    <button
                                        type="button"
                                        onClick={() => setQuickDesigModal(true)}
                                        className="text-[10px] font-semibold text-secondary hover:underline flex items-center gap-0.5 cursor-pointer"
                                    >
                                        <FiPlus className="w-2.5 h-2.5" />
                                        <span>{t("Quick Add")}</span>
                                    </button>
                                )}
                            </div>
                            <select
                                name="designation_id"
                                aria-label={t("Designation")}
                                required
                                value={formData.designation_id}
                                onChange={handleInputChange}
                                className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary cursor-pointer"
                            >
                                <option value="">{"-- "}{t("Choose Designation")}{" --"}</option>
                                {designations.map((d) => (
                                    <option key={d.id} value={d.id}>
                                        {d.title} {d.display_order ? `(#${d.display_order})` : ''}
                                    </option>
                                ))}
                            </select>
                            {designations.length === 0 && (
                                <div className="flex items-center gap-1 mt-1 text-[10px] text-primary">
                                    <span>{t("No designations found.")}</span>
                                    <button type="button" onClick={() => setQuickDesigModal(true)} className="underline font-semibold cursor-pointer">
                                        {t("Add one now")}</button>
                                </div>
                            )}
                        </div>

                        <div>
                            <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                                {t("Joining Date")}</label>
                            <input
                                type="date"
                                name="joining_date"
                                aria-label={t("Joining Date")}
                                value={formData.joining_date}
                                onChange={handleInputChange}
                                className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
                            />
                        </div>

                        <div>
                            <label className="text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1 flex items-center justify-between">
                                <span className="flex items-center gap-1">
                                    <FiDollarSign className="w-3.5 h-3.5 text-secondary" />
                                    <span>{t("Payroll Scale / Grade")}</span>
                                </span>
                                <Link href={tenantUrl('/staff-panel/teacher-payroll')} target="_blank" className="text-[10px] text-primary hover:underline">
                                    {t("Manage")}</Link>
                            </label>
                            <select
                                name="payroll_id"
                                aria-label={t("Payroll Scale")}
                                value={formData.payroll_id}
                                onChange={handleInputChange}
                                className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary cursor-pointer"
                            >
                                <option value="">-- No Payroll Scale (Unassigned) --</option>
                                {payrolls.map((p) => (
                                    <option key={p.id} value={p.id}>
                                        {p.title} ({p.grade_code || 'Scale'}) — Basic: ৳{Number(p.basic_salary).toLocaleString()}
                                    </option>
                                ))}
                            </select>
                            {payrolls.length === 0 && (
                                <p className="text-[10px] text-slate-500 mt-1">
                                    {t("No active payroll scales.")}{' '}
                                    <Link href={tenantUrl('/staff-panel/teacher-payroll')} className="underline font-semibold text-primary">
                                        {t("Create in Payroll")}</Link>
                                </p>
                            )}
                        </div>

                        <div className="flex flex-col justify-center pt-2">
                            <label className="flex items-center gap-2 cursor-pointer">
                                <input
                                    type="checkbox"
                                    name="is_active"
                                    checked={formData.is_active}
                                    onChange={handleInputChange}
                                    className="rounded border-slate-300 text-secondary focus:ring-0 w-4 h-4 cursor-pointer"
                                />
                                <span className="text-xs font-semibold text-slate-900 dark:text-white">{t("Activate Immediately")}</span>
                            </label>
                            <p className="text-[10px] text-slate-400 mt-0.5 ml-6">
                                {formData.is_active
                                    ? 'Account activates immediately upon creation.'
                                    : 'Account stays inactive pending email verification.'}
                            </p>
                        </div>
                    </div>

                    {selectedPayroll && (
                        <div className="mt-3 p-3 rounded border border-secondary/30 bg-secondary/5 text-xs">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-secondary/20 pb-2 mb-2">
                                <div className="flex items-center gap-2">
                                    <span className="font-semibold text-slate-900 dark:text-white text-xs">
                                        {selectedPayroll.title}
                                    </span>
                                    <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-secondary/15 text-secondary">
                                        {selectedPayroll.grade_code || 'STANDARD'}
                                    </span>
                                </div>
                                <div className="flex items-center gap-3 text-xs flex-wrap">
                                    <span className="text-slate-600 dark:text-slate-300">
                                        {t("Gross")}{":"}{' '}<strong className="text-slate-900 dark:text-white">৳{Number(selectedPayroll.gross_salary || 0).toLocaleString()}</strong>
                                    </span>
                                    <span className="text-slate-400">|</span>
                                    <span className="text-primary">
                                        {t("Deductions")}{":"}{' '}<strong>-৳{Number(selectedPayroll.total_deductions || 0).toLocaleString()}</strong>
                                    </span>
                                    <span className="text-slate-400">|</span>
                                    <span className="text-secondary font-bold">
                                        {t("Net Monthly: ৳")}{Number(selectedPayroll.net_salary || 0).toLocaleString()}
                                    </span>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 text-[11px] text-slate-600 dark:text-slate-400">
                                <div>
                                    <span className="block text-[10px] uppercase text-slate-400">{t("Basic")}</span>
                                    <span className="font-medium text-slate-800 dark:text-slate-200">৳{Number(selectedPayroll.basic_salary || 0).toLocaleString()}</span>
                                </div>
                                <div>
                                    <span className="block text-[10px] uppercase text-slate-400">{t("House Rent")}</span>
                                    <span className="font-medium text-slate-800 dark:text-slate-200">৳{Number(selectedPayroll.house_rent || 0).toLocaleString()}</span>
                                </div>
                                <div>
                                    <span className="block text-[10px] uppercase text-slate-400">{t("Medical")}</span>
                                    <span className="font-medium text-slate-800 dark:text-slate-200">৳{Number(selectedPayroll.medical_allowance || 0).toLocaleString()}</span>
                                </div>
                                <div>
                                    <span className="block text-[10px] uppercase text-slate-400">{t("Transport")}</span>
                                    <span className="font-medium text-slate-800 dark:text-slate-200">৳{Number(selectedPayroll.transport_allowance || 0).toLocaleString()}</span>
                                </div>
                                <div>
                                    <span className="block text-[10px] uppercase text-slate-400">{t("Other Allow.")}</span>
                                    <span className="font-medium text-slate-800 dark:text-slate-200">৳{Number(selectedPayroll.other_allowance || 0).toLocaleString()}</span>
                                </div>
                                <div>
                                    <span className="block text-[10px] uppercase text-slate-400">{t("PF Ded.")}</span>
                                    <span className="font-medium text-primary">৳{Number(selectedPayroll.provident_fund || 0).toLocaleString()}</span>
                                </div>
                                <div>
                                    <span className="block text-[10px] uppercase text-slate-400">{t("Tax Ded.")}</span>
                                    <span className="font-medium text-primary">৳{Number(selectedPayroll.tax_deduction || 0).toLocaleString()}</span>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* 3. Qualifications */}
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                            <FiCheckCircle className="w-4 h-4 text-primary" />
                            <span>3. Educational Degrees &amp; Qualifications (Optional)</span>
                        </h2>

                        <button
                            type="button"
                            onClick={addQualificationRow}
                            className="flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                        >
                            <FiPlus className="w-3 h-3" />
                            <span>{t("Add Degree")}</span>
                        </button>
                    </div>

                    <div className="space-y-3">
                        {qualifications.map((qual, idx) => (
                            <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 p-3 rounded border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/20 items-end">
                                <div className="sm:col-span-3">
                                    <label className="block text-[10px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                                        {t("Degree / Certificate")}</label>
                                    <input
                                        type="text"
                                        aria-label={t("Degree or Certificate")}
                                        value={qual.degree}
                                        onChange={(e) => handleQualChange(idx, 'degree', e.target.value)}
                                        className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
                                    />
                                </div>

                                <div className="sm:col-span-3">
                                    <label className="block text-[10px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                                        {t("Institute / University")}</label>
                                    <input
                                        type="text"
                                        aria-label={t("Institute or University")}
                                        value={qual.institute}
                                        onChange={(e) => handleQualChange(idx, 'institute', e.target.value)}
                                        className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
                                    />
                                </div>

                                <div className="sm:col-span-2">
                                    <label className="block text-[10px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                                        {t("Board / Department")}</label>
                                    <input
                                        type="text"
                                        aria-label={t("Board or Department")}
                                        value={qual.board}
                                        onChange={(e) => handleQualChange(idx, 'board', e.target.value)}
                                        className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
                                    />
                                </div>

                                <div className="sm:col-span-2">
                                    <label className="block text-[10px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                                        {t("Passing Year")}</label>
                                    <input
                                        type="number"
                                        min="1950"
                                        max="2035"
                                        aria-label={t("Passing Year")}
                                        value={qual.passing_year}
                                        onChange={(e) => handleQualChange(idx, 'passing_year', e.target.value)}
                                        className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
                                    />
                                </div>

                                <div className="sm:col-span-1">
                                    <label className="block text-[10px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                                        {t("GPA / Result")}</label>
                                    <input
                                        type="text"
                                        aria-label={t("GPA or Result")}
                                        value={qual.result}
                                        onChange={(e) => handleQualChange(idx, 'result', e.target.value)}
                                        className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
                                    />
                                </div>

                                <div className="sm:col-span-1 flex justify-end">
                                    {qualifications.length > 1 && (
                                        <button
                                            type="button"
                                            onClick={() => removeQualificationRow(idx)}
                                            className="p-1.5 text-primary hover:bg-primary/10 rounded transition cursor-pointer"
                                            title={t("Remove Degree")}
                                        >
                                            <FiTrash2 className="w-4 h-4" />
                                        </button>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Actions */}
                <div className="flex items-center justify-end gap-3 p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded shadow-2xs">
                    <Link
                        href={tenantUrl('/staff-panel/teacher-list')}
                        className="px-4 py-2 rounded text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                    >
                        {t("Cancel")}</Link>
                    {permissions?.canCreate !== false && (
                        <button
                            type="submit"
                            disabled={submitting}
                            className="flex items-center gap-2 px-6 py-2 rounded text-xs font-semibold bg-primary hover:bg-primary/90 text-white disabled:opacity-50 transition shadow-sm cursor-pointer"
                        >
                            <FiCheck className="w-4 h-4" />
                            <span>{submitting ? 'Registering Teacher...' : 'Complete Teacher Registration'}</span>
                        </button>
                    )}
                </div>
            </form>

            {/* Quick Add Designation Modal */}
            {quickDesigModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl w-full max-w-sm p-5 space-y-4">
                        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                                <FiAward className="w-4 h-4 text-secondary" />
                                <span>{t("Quick Add Designation")}</span>
                            </h3>
                            <button
                                type="button"
                                onClick={() => setQuickDesigModal(false)}
                                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded cursor-pointer"
                            >
                                <FiX className="w-4 h-4" />
                            </button>
                        </div>

                        <form onSubmit={handleQuickCreateDesignation} className="space-y-3">
                            <div>
                                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                                    {t("Designation Title")}{' '}<span className="text-primary">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    autoFocus
                                    aria-label={t("New Designation Title")}
                                    value={newDesigTitle}
                                    onChange={(e) => setNewDesigTitle(e.target.value)}
                                    className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
                                />
                            </div>

                            <div>
                                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                                    Description (Optional)
                                </label>
                                <textarea
                                    rows={2}
                                    aria-label={t("New Designation Description")}
                                    value={newDesigDesc}
                                    onChange={(e) => setNewDesigDesc(e.target.value)}
                                    className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary resize-none"
                                />
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                                <button
                                    type="button"
                                    onClick={() => setQuickDesigModal(false)}
                                    className="px-3 py-1.5 rounded text-xs border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                                >
                                    {t("Cancel")}</button>
                                <button
                                    type="submit"
                                    disabled={creatingDesig}
                                    className="px-4 py-1.5 rounded text-xs font-semibold bg-secondary hover:bg-secondary/90 text-white disabled:opacity-50 transition cursor-pointer"
                                >
                                    {creatingDesig ? 'Creating...' : 'Create & Select'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
