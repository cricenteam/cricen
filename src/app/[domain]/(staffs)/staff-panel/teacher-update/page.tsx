'use client';
import React, { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import { FiEdit2, FiUser, FiMail, FiDollarSign, FiAward, FiUpload, FiTrash2, FiCheck, FiX, FiArrowLeft, FiMapPin, FiBookOpen } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];
const GENDERS = [
    { label: 'Male', value: 'male' },
    { label: 'Female', value: 'female' },
    { label: 'Other', value: 'other' }
];

function TeacherUpdateContent() {
  const { t: __t } = useTranslation('common');
    const params: any = useParams();
    const searchParams = useSearchParams();
    const router = useRouter();
    const { tenantUrl, slug } = useTenantWebsite();
    const domain = params?.domain || slug || '';
    const apiBase = domain ? `/api/${domain}` : '/api';
    const initialTeacherId = searchParams.get('id') || '';
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const [allTeachers, setAllTeachers] = useState<any[]>([]);
    const [selectedTeacherId, setSelectedTeacherId] = useState<string>(initialTeacherId);
    const [designations, setDesignations] = useState<any[]>([]);
    const [payrolls, setPayrolls] = useState<any[]>([]);
    const [permissions, setPermissions] = useState<any>({ canView: true, canCreate: true, canEdit: true, canDelete: true });

    const [hasFetched, setHasFetched] = useState<boolean>(false);
    const [loading, setLoading] = useState<boolean>(false);
    const [submitting, setSubmitting] = useState<boolean>(false);
    const [selectedPhotoFile, setSelectedPhotoFile] = useState<File | null>(null);
    const [blobUrl, setBlobUrl] = useState<string>('');
    const [resendingVerification, setResendingVerification] = useState<boolean>(false);

    const [formData, setFormData] = useState<any>({
        id: '',
        name: '',
        email: '',
        number: '',
        emergency_contact: '',
        gender: 'male',
        blood_group: '',
        date_of_birth: '',
        religion: '',
        address: '',
        permanent_address: '',
        joining_date: '',
        payroll_id: '',
        designation_id: '',
        photo_url: '',
        photo_id: '',
        password: '',
        is_active: true,
        is_registered: false
    });

    const [toastMessage, setToastMessage] = useState<string | null>(null);
    const [toastError, setToastError] = useState<string | null>(null);

    const showToast = useCallback((msg: string, isErr: boolean = false) => {
        if (isErr) {
            setToastError(msg);
            setTimeout(() => setToastError(null), 4000);
        } else {
            setToastMessage(msg);
            setTimeout(() => setToastMessage(null), 3000);
        }
    }, []);

    useEffect(() => {
        return () => {
            if (blobUrl && blobUrl.startsWith('blob:')) {
                URL.revokeObjectURL(blobUrl);
            }
        };
    }, [blobUrl]);

    useEffect(() => {
        let active = true;
        if (!domain) return;
        Promise.all([
            fetch(`${apiBase}/staff/panel/teacher/designations`).then((r) => r.json()).catch(() => ({})),
            fetch(`${apiBase}/staff/panel/teacher-payrolls`).then((r) => r.json()).catch(() => ({})),
            fetch(`${apiBase}/staff/panel/teacher?limit=100`).then((r) => r.json()).catch(() => ({}))
        ]).then(([desData, payData, teachersData]) => {
            if (!active) return;
            if (desData?.success) {
                setDesignations(desData.designations || []);
            }
            if (payData?.success && Array.isArray(payData.payrolls)) {
                setPayrolls(payData.payrolls.filter((p: any) => p.is_active));
            }
            if (teachersData?.success) {
                const list = teachersData.teachers || [];
                setAllTeachers(list);
                if (teachersData.permissions) {
                    setPermissions(teachersData.permissions);
                }
                if (!initialTeacherId && list.length > 0) {
                    setSelectedTeacherId(String(list[0].id));
                } else if (list.length === 0) {
                    setHasFetched(true);
                }
            } else {
                setHasFetched(true);
            }
        });
        return () => {
            active = false;
        };
    }, [domain, apiBase, initialTeacherId]);

    const fetchTeacherDetail = useCallback(async (teacherId: string) => {
        if (!domain || !teacherId) return;
        try {
            setLoading(true);
            const res = await fetch(`${apiBase}/staff/panel/teacher?id=${teacherId}`);
            const data = await res.json();
            if (data.success && data.teacher) {
                const t = data.teacher;
                if (data.permissions) {
                    setPermissions(data.permissions);
                }
                setFormData({
                    id: t.id,
                    name: t.name || '',
                    email: t.email || '',
                    number: t.number || '',
                    emergency_contact: t.emergency_contact || '',
                    gender: t.gender || 'male',
                    blood_group: t.blood_group || '',
                    date_of_birth: t.date_of_birth ? String(t.date_of_birth).split('T')[0] : '',
                    religion: t.religion || '',
                    address: t.address || '',
                    permanent_address: t.permanent_address || '',
                    joining_date: t.joining_date ? String(t.joining_date).split('T')[0] : '',
                    payroll_id: t.payroll_id ? String(t.payroll_id) : '',
                    designation_id: t.designation_id ? String(t.designation_id) : '',
                    photo_url: t.photo_url || '',
                    photo_id: t.photo_id || '',
                    password: '',
                    is_active: Boolean(t.is_active),
                    is_registered: Boolean(t.is_registered)
                });
            } else {
                showToast(data.error || 'Teacher not found.', true);
            }
        } catch (err) {
            console.error(err);
            showToast('Failed to load teacher profile.', true);
        } finally {
            setLoading(false);
            setHasFetched(true);
        }
    }, [domain, apiBase, showToast]);

    useEffect(() => {
        if (selectedTeacherId) {
            fetchTeacherDetail(selectedTeacherId);
        }
    }, [selectedTeacherId, fetchTeacherDetail]);

    const handleInputChange = (e: any) => {
        const { name, value, type, checked } = e.target;
        setFormData((prev: any) => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : value
        }));
    };

    const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (!file.type.startsWith('image/')) {
            showToast('Please select a valid image file.', true);
            return;
        }
        if (file.size > 10 * 1024 * 1024) {
            showToast('Image size exceeds 10MB limit.', true);
            return;
        }
        if (blobUrl && blobUrl.startsWith('blob:')) {
            URL.revokeObjectURL(blobUrl);
        }
        setSelectedPhotoFile(file);
        const objectUrl = URL.createObjectURL(file);
        setBlobUrl(objectUrl);
        setFormData((prev: any) => ({
            ...prev,
            photo_url: objectUrl
        }));
        showToast('Photo selected. Click "Save Profile Changes" to upload.');
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const removePhoto = () => {
        if (blobUrl && blobUrl.startsWith('blob:')) {
            URL.revokeObjectURL(blobUrl);
        }
        setBlobUrl('');
        setSelectedPhotoFile(null);
        setFormData((prev: any) => ({ ...prev, photo_url: '', photo_id: '' }));
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const handleResendVerification = async () => {
        if (!formData.id || !domain) return;
        try {
            setResendingVerification(true);
            const res = await fetch(`${apiBase}/staff/panel/teacher/resend-verification`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ teacherId: formData.id })
            });
            const data = await res.json();
            if (data.success) {
                showToast(data.message || 'Verification link resent successfully.');
            } else {
                showToast(data.error || 'Failed to resend verification link.', true);
            }
        } catch (err) {
            console.error(err);
            showToast('Network error while resending verification link.', true);
        } finally {
            setResendingVerification(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (permissions?.canEdit === false) {
            showToast('You do not have permission to edit teacher profiles.', true);
            return;
        }
        if (!formData.name.trim()) {
            showToast('Name is required.', true);
            return;
        }
        if (!formData.email.trim()) {
            showToast('Email is required.', true);
            return;
        }
        if (!formData.number.trim()) {
            showToast('Phone number is required.', true);
            return;
        }
        if (!formData.designation_id) {
            showToast('Teacher designation is required.', true);
            return;
        }
        if (formData.password && formData.password.trim().length < 6) {
            showToast('New password must be at least 6 characters long.', true);
            return;
        }

        try {
            setSubmitting(true);
            const putData = new FormData();
            Object.keys(formData).forEach((key) => {
                if (key === 'designation_id') {
                    putData.append('designation_id', String(Number(formData.designation_id)));
                } else if (key === 'payroll_id') {
                    putData.append('payroll_id', formData.payroll_id ? String(Number(formData.payroll_id)) : '');
                } else if (key === 'photo_url') {
                    if (!String(formData.photo_url || '').startsWith('blob:')) {
                        putData.append('photo_url', String(formData.photo_url || ''));
                    }
                } else if (key !== 'salary' && formData[key] !== null && formData[key] !== undefined) {
                    putData.append(key, String(formData[key]));
                }
            });
            if (selectedPhotoFile) {
                putData.append('photo', selectedPhotoFile);
            }

            const res = await fetch(`${apiBase}/staff/panel/teacher`, {
                method: 'PUT',
                body: putData
            });
            const data = await res.json();
            if (data.success) {
                showToast('Teacher profile updated successfully.');
                setSelectedPhotoFile(null);
                if (blobUrl && blobUrl.startsWith('blob:')) {
                    URL.revokeObjectURL(blobUrl);
                    setBlobUrl('');
                }
                await fetchTeacherDetail(String(formData.id));
            } else {
                showToast(data.error || 'Failed to update teacher.', true);
            }
        } catch (err) {
            console.error(err);
            showToast('Error connecting to server.', true);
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
                    <div className="flex items-center gap-2 text-[11px] text-slate-500 mb-0.5">
                        <Link href={tenantUrl('/staff-panel/teacher-list')} className="hover:text-slate-900 dark:hover:text-white flex items-center gap-1">
                            <FiArrowLeft className="w-3 h-3" />
                            <span>{__t("Teacher Directory")}</span>
                        </Link>
                        <span>/</span>
                        <span className="text-slate-800 dark:text-slate-200 font-medium">{__t("Update Teacher Profile")}</span>
                    </div>
                    <h1 className="text-base font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                        <FiEdit2 className="w-4 h-4 text-primary" />
                        <span>{__t("Teacher Profile Editor")}</span>
                    </h1>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {__t("Modify faculty credentials, designated rank, payroll scale, contact records, and portal status.")}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {allTeachers.length > 0 && (
                        <select
                            value={selectedTeacherId}
                            onChange={(e) => {
                                setSelectedTeacherId(e.target.value);
                                router.push(tenantUrl(`/staff-panel/teacher-update?id=${e.target.value}`));
                            }}
                            className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-hidden focus:ring-1 focus:ring-primary cursor-pointer"
                        >
                            {allTeachers.map((t) => (
                                <option key={t.id} value={t.id}>
                                    {t.name} ({t.designation_title || 'No rank'})
                                </option>
                            ))}
                        </select>
                    )}

                    {selectedTeacherId && (
                        <>
                            <Link
                                href={tenantUrl(`/staff-panel/teacher-qualifications?teacher_id=${selectedTeacherId}`)}
                                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                            >
                                <FiAward className="w-3.5 h-3.5 text-primary" />
                                <span>{__t("Qualifications")}</span>
                            </Link>

                            <Link
                                href={tenantUrl(`/staff-panel/teacher-assign?teacher_id=${selectedTeacherId}`)}
                                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                            >
                                <FiBookOpen className="w-3.5 h-3.5 text-secondary" />
                                <span>{__t("Academic Scopes")}</span>
                            </Link>
                        </>
                    )}
                </div>
            </div>

            {allTeachers.length === 0 && !selectedTeacherId ? (
                <div className="p-10 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded space-y-2">
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">{__t("No teachers registered yet")}</p>
                    <p className="text-xs text-slate-500">{__t("Register a faculty member first before editing profiles.")}</p>
                    <Link
                        href={tenantUrl('/staff-panel/teacher-registration')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold bg-primary text-white hover:bg-primary/90 transition mt-2"
                    >
                        {__t("Register Teacher")}</Link>
                </div>
            ) : loading ? (
                <div className="p-14 flex justify-center items-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded">
                    <div className="loader loader-sm" />
                </div>
            ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                    {formData.id && !formData.is_registered && (
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded border border-primary/25 bg-primary/5 text-slate-800 dark:text-slate-200 text-xs">
                            <div>
                                <span className="font-bold flex items-center gap-1.5 text-primary">
                                    <span className="w-2 h-2 rounded-full bg-primary animate-pulse"></span>
                                    <span>{__t("Account Pending Email Verification")}</span>
                                </span>
                                <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                                    {__t("This faculty profile is inactive until verified by the teacher via their invitation link.")}</p>
                            </div>
                            {permissions?.canEdit !== false && (
                                <button
                                    type="button"
                                    onClick={handleResendVerification}
                                    disabled={resendingVerification}
                                    className="px-3 py-1.5 rounded bg-primary hover:bg-primary/90 text-white font-medium text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition shrink-0"
                                >
                                    <FiMail className={`w-3.5 h-3.5 ${resendingVerification ? 'animate-spin' : ''}`} />
                                    <span>{resendingVerification ? 'Sending Link...' : 'Resend Verification Link'}</span>
                                </button>
                            )}
                        </div>
                    )}

                    {/* 1. Personal Info */}
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs space-y-4">
                        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5 border-b border-slate-100 dark:border-slate-800 pb-2">
                            <FiUser className="w-4 h-4 text-primary" />
                            <span>{__t("1. Personal & Contact Information")}</span>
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
                                            <span>{__t("Remove")}</span>
                                        </button>
                                    </div>
                                ) : (
                                    <div className="w-32 h-32 rounded bg-slate-200 dark:bg-slate-800 flex flex-col items-center justify-center text-slate-400">
                                        <FiUser className="w-12 h-12" />
                                        <span className="text-[10px] mt-1 font-medium">{__t("No Photo")}</span>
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
                                    <span>{__t("Change Photo")}</span>
                                </button>
                            </div>

                            <div className="md:col-span-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                <div>
                                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                                        {__t("Full Name")}{' '}<span className="text-primary">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        name="name"
                                        value={formData.name}
                                        onChange={handleInputChange}
                                        className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
                                    />
                                </div>

                                <div>
                                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                                        {__t("Email Address")}{' '}<span className="text-primary">*</span>
                                    </label>
                                    <input
                                        type="email"
                                        required
                                        name="email"
                                        value={formData.email}
                                        onChange={handleInputChange}
                                        className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
                                    />
                                </div>

                                <div>
                                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                                        {__t("Contact Phone Number")}{' '}<span className="text-primary">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        name="number"
                                        value={formData.number}
                                        onChange={handleInputChange}
                                        className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
                                    />
                                </div>

                                <div>
                                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                                        {__t("Emergency Contact")}</label>
                                    <input
                                        type="text"
                                        name="emergency_contact"
                                        value={formData.emergency_contact}
                                        onChange={handleInputChange}
                                        className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
                                    />
                                </div>

                                <div>
                                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                                        {__t("Gender")}</label>
                                    <select
                                        name="gender"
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
                                        {__t("Blood Group")}</label>
                                    <select
                                        name="blood_group"
                                        value={formData.blood_group}
                                        onChange={handleInputChange}
                                        className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary cursor-pointer"
                                    >
                                        <option value="">{__t("Select blood group")}</option>
                                        {BLOOD_GROUPS.map((bg) => (
                                            <option key={bg} value={bg}>{bg}</option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                                        {__t("Date of Birth")}</label>
                                    <input
                                        type="date"
                                        name="date_of_birth"
                                        value={formData.date_of_birth}
                                        onChange={handleInputChange}
                                        className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
                                    />
                                </div>

                                <div>
                                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                                        {__t("Religion")}</label>
                                    <input
                                        type="text"
                                        name="religion"
                                        value={formData.religion}
                                        onChange={handleInputChange}
                                        className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
                                    />
                                </div>

                                <div>
                                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                                        Reset Portal Password (Optional)
                                    </label>
                                    <input
                                        type="password"
                                        name="password"
                                        aria-label={__t("Reset Portal Password")}
                                        value={formData.password}
                                        onChange={handleInputChange}
                                        className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                            <div>
                                <label className="text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1">
                                    <FiMapPin className="w-3 h-3 text-slate-400" />
                                    <span>{__t("Present Address")}</span>
                                </label>
                                <textarea
                                    rows={2}
                                    name="address"
                                    value={formData.address}
                                    onChange={handleInputChange}
                                    className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary resize-none"
                                />
                            </div>

                            <div>
                                <label className="text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1">
                                    <FiMapPin className="w-3 h-3 text-slate-400" />
                                    <span>{__t("Permanent Address")}</span>
                                </label>
                                <textarea
                                    rows={2}
                                    name="permanent_address"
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
                            <span>{__t("2. Institutional Role & Employment")}</span>
                        </h2>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                            <div>
                                <label className="text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1">
                                    <FiAward className="w-3.5 h-3.5 text-secondary" />
                                    <span>{__t("Designation / Rank")}{' '}<span className="text-primary">*</span></span>
                                </label>
                                <select
                                    name="designation_id"
                                    required
                                    value={formData.designation_id}
                                    onChange={handleInputChange}
                                    className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary cursor-pointer"
                                >
                                    <option value="">{"-- "}{__t("Choose Designation")}{" --"}</option>
                                    {designations.map((d) => (
                                        <option key={d.id} value={d.id}>
                                            {d.title} {d.display_order ? `(#${d.display_order})` : ''}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                                    {__t("Joining Date")}</label>
                                <input
                                    type="date"
                                    name="joining_date"
                                    value={formData.joining_date}
                                    onChange={handleInputChange}
                                    className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
                                />
                            </div>

                            <div>
                                <label className="text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1 flex items-center justify-between">
                                    <span className="flex items-center gap-1">
                                        <FiDollarSign className="w-3.5 h-3.5 text-secondary" />
                                        <span>{__t("Payroll Scale / Grade")}</span>
                                    </span>
                                    <Link href={tenantUrl('/staff-panel/teacher-payroll')} target="_blank" className="text-[10px] text-primary hover:underline">
                                        {__t("Manage Scales")}</Link>
                                </label>
                                <select
                                    name="payroll_id"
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
                                        {__t("No active payroll scales.")}{' '}
                                        <Link href={tenantUrl('/staff-panel/teacher-payroll')} className="underline font-semibold text-primary">
                                            {__t("Create in Payroll")}</Link>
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
                                    <span className="text-xs font-semibold text-slate-900 dark:text-white">{__t("Active Faculty Status")}</span>
                                </label>
                                <p className="text-[10px] text-slate-400 mt-0.5 ml-6">{__t("Controls portal authentication access")}</p>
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
                                            {__t("Gross")}{":"}{' '}<strong className="text-slate-900 dark:text-white">৳{Number(selectedPayroll.gross_salary || 0).toLocaleString()}</strong>
                                        </span>
                                        <span className="text-slate-400">|</span>
                                        <span className="text-primary">
                                            {__t("Deductions")}{":"}{' '}<strong>-৳{Number(selectedPayroll.total_deductions || 0).toLocaleString()}</strong>
                                        </span>
                                        <span className="text-slate-400">|</span>
                                        <span className="text-secondary font-bold">
                                            {__t("Net Monthly: ৳")}{Number(selectedPayroll.net_salary || 0).toLocaleString()}
                                        </span>
                                    </div>
                                </div>
                                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 text-[11px] text-slate-600 dark:text-slate-400">
                                    <div>
                                        <span className="block text-[10px] uppercase text-slate-400">{__t("Basic")}</span>
                                        <span className="font-medium text-slate-800 dark:text-slate-200">৳{Number(selectedPayroll.basic_salary || 0).toLocaleString()}</span>
                                    </div>
                                    <div>
                                        <span className="block text-[10px] uppercase text-slate-400">{__t("House Rent")}</span>
                                        <span className="font-medium text-slate-800 dark:text-slate-200">৳{Number(selectedPayroll.house_rent || 0).toLocaleString()}</span>
                                    </div>
                                    <div>
                                        <span className="block text-[10px] uppercase text-slate-400">{__t("Medical")}</span>
                                        <span className="font-medium text-slate-800 dark:text-slate-200">৳{Number(selectedPayroll.medical_allowance || 0).toLocaleString()}</span>
                                    </div>
                                    <div>
                                        <span className="block text-[10px] uppercase text-slate-400">{__t("Transport")}</span>
                                        <span className="font-medium text-slate-800 dark:text-slate-200">৳{Number(selectedPayroll.transport_allowance || 0).toLocaleString()}</span>
                                    </div>
                                    <div>
                                        <span className="block text-[10px] uppercase text-slate-400">{__t("Other Allow.")}</span>
                                        <span className="font-medium text-slate-800 dark:text-slate-200">৳{Number(selectedPayroll.other_allowance || 0).toLocaleString()}</span>
                                    </div>
                                    <div>
                                        <span className="block text-[10px] uppercase text-slate-400">{__t("PF Ded.")}</span>
                                        <span className="font-medium text-primary">৳{Number(selectedPayroll.provident_fund || 0).toLocaleString()}</span>
                                    </div>
                                    <div>
                                        <span className="block text-[10px] uppercase text-slate-400">{__t("Tax Ded.")}</span>
                                        <span className="font-medium text-primary">৳{Number(selectedPayroll.tax_deduction || 0).toLocaleString()}</span>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="flex items-center justify-end gap-3 p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded shadow-2xs">
                        <Link
                            href={tenantUrl('/staff-panel/teacher-list')}
                            className="px-4 py-2 rounded text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                        >
                            {__t("Cancel")}</Link>
                        {permissions?.canEdit !== false && (
                            <button
                                type="submit"
                                disabled={submitting}
                                className="flex items-center gap-2 px-6 py-2 rounded text-xs font-semibold bg-primary hover:bg-primary/90 text-white disabled:opacity-50 transition shadow-sm cursor-pointer"
                            >
                                <FiCheck className="w-4 h-4" />
                                <span>{submitting ? 'Updating Profile...' : 'Save Profile Changes'}</span>
                            </button>
                        )}
                    </div>
                </form>
            )}
        </div>
    );
}

export default function TeacherUpdatePage() {
    return (
        <Suspense
            fallback={
                <div className="w-full min-h-[320px] flex items-center justify-center">
                    <div className="loader loader-sm" />
                </div>
            }
        >
            <TeacherUpdateContent />
        </Suspense>
    );
}
