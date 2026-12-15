'use client';
import React, { useState, useEffect, useMemo, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

const DEFAULT_CONFIG = {
    use_department: false,
    use_session: true,
    use_semester: false,
    use_class: true,
    use_section: true,
    require_department: false,
    require_session: true,
    require_semester: false,
    require_class: true,
    require_section: false,
    labels: {
        department: 'Department',
        session: 'Academic Year',
        semester: 'Semester',
        class: 'Class',
        section: 'Section',
    },
};

function StudentSetupContent() {
  const { t } = useTranslation('common');
    const searchParams = useSearchParams();
    const { getApiEndpoint, tenantUrl } = useTenantWebsite();
    const urlToken = searchParams.get('token') || '';
    const urlEmail = searchParams.get('email') || '';
    const urlRegNo = searchParams.get('registration_no') || '';

    const [academicConfig, setAcademicConfig] = useState<any>(DEFAULT_CONFIG);
    const [departments, setDepartments] = useState<any>([]);
    const [classes, setClasses] = useState<any>([]);
    const [sections, setSections] = useState<any>([]);
    const [sessions, setSessions] = useState<any>([]);
    const [semesters, setSemesters] = useState<any>([]);
    const [loadingInit, setLoadingInit] = useState<any>(true);

    const [checkRegNo, setCheckRegNo] = useState<any>(urlRegNo);
    const [checkDepartmentId, setCheckDepartmentId] = useState<any>('');
    const [checkSessionId, setCheckSessionId] = useState<any>('');
    const [checkSemesterId, setCheckSemesterId] = useState<any>('');
    const [checkClassId, setCheckClassId] = useState<any>('');
    const [checkSectionId, setCheckSectionId] = useState<any>('');
    const [checkingRecord, setCheckingRecord] = useState<any>(false);
    const [alreadyCompletedStudent, setAlreadyCompletedStudent] = useState<any>(null);
    const [admissionFeePendingInfo, setAdmissionFeePendingInfo] = useState<any>(null);

    const [activeToken, setActiveToken] = useState<any>(urlToken);
    const [step, setStep] = useState<any>(0);
    const [emailInput, setEmailInput] = useState<any>(urlEmail);
    const [otpCode, setOtpCode] = useState<any>('');
    const [otpSent, setOtpSent] = useState<any>(false);
    const [sendingOtp, setSendingOtp] = useState<any>(false);
    const [verifyingOtp, setVerifyingOtp] = useState<any>(false);
    const [isEmailVerified, setIsEmailVerified] = useState<any>(false);
    const [submittingStep, setSubmittingStep] = useState<any>(false);
    const [studentData, setStudentData] = useState<any>(null);
    const [submittedSuccess, setSubmittedSuccess] = useState<any>(false);

    const [password, setPassword] = useState<any>('');
    const [confirmPassword, setConfirmPassword] = useState<any>('');
    const [name, setName] = useState<any>('');
    const [email, setEmail] = useState<any>(urlEmail);
    const [number, setNumber] = useState<any>('');
    const [gender, setGender] = useState<any>('Male');
    const [bloodGroup, setBloodGroup] = useState<any>('A+');
    const [dob, setDob] = useState<any>('');
    const [religion, setReligion] = useState<any>('Islam');

    const [fatherName, setFatherName] = useState<any>('');
    const [fatherPhone, setFatherPhone] = useState<any>('');
    const [fatherNid, setFatherNid] = useState<any>('');
    const [fatherOccupation, setFatherOccupation] = useState<any>('');
    const [motherName, setMotherName] = useState<any>('');
    const [motherPhone, setMotherPhone] = useState<any>('');
    const [motherNid, setMotherNid] = useState<any>('');
    const [motherOccupation, setMotherOccupation] = useState<any>('');
    const [guardianName, setGuardianName] = useState<any>('');
    const [guardianRelation, setGuardianRelation] = useState<any>('Father');
    const [guardianPhone, setGuardianPhone] = useState<any>('');
    const [guardianEmail, setGuardianEmail] = useState<any>('');
    const [guardianAddress, setGuardianAddress] = useState<any>('');

    const [presentAddress, setPresentAddress] = useState<any>('');
    const [permanentAddress, setPermanentAddress] = useState<any>('');
    const [city, setCity] = useState<any>('');
    const [district, setDistrict] = useState<any>('');
    const [upazila, setUpazila] = useState<any>('');
    const [postalCode, setPostalCode] = useState<any>('');
    const [country] = useState<any>('Bangladesh');
    const [imageUrl, setImageUrl] = useState<any>('');
    const [signatureUrl, setSignatureUrl] = useState<any>('');

    const hydrateMatchedStudent = (payload: any) => {
        const s = payload.student;
        setStudentData(s);
        if (payload.setup_token) {
            setActiveToken(payload.setup_token);
        }
        else if (s?.verification_token || s?.registration_no) {
            setActiveToken(s.verification_token || s.registration_no);
        }
        if (s?.registration_no) {
            setCheckRegNo(s.registration_no);
        }
        if (s?.email) {
            setEmailInput(s.email);
            setEmail(s.email);
        }
        if (s?.name)
            setName(s.name);
        if (s?.number)
            setNumber(s.number);
        if (s?.gender)
            setGender(s.gender);
        if (s?.blood_group)
            setBloodGroup(s.blood_group);
        if (s?.date_of_birth)
            setDob(String(s.date_of_birth).substring(0, 10));
        if (s?.religion)
            setReligion(s.religion);
        const a = payload.address;
        if (a) {
            if (a.present_address)
                setPresentAddress(a.present_address);
            if (a.permanent_address)
                setPermanentAddress(a.permanent_address);
            if (a.city)
                setCity(a.city);
            if (a.district)
                setDistrict(a.district);
            if (a.upazila)
                setUpazila(a.upazila);
            if (a.postal_code)
                setPostalCode(a.postal_code);
        }
        const g = payload.guardian;
        if (g) {
            if (g.father_name)
                setFatherName(g.father_name);
            if (g.father_phone)
                setFatherPhone(g.father_phone);
            if (g.mother_name)
                setMotherName(g.mother_name);
            if (g.mother_phone)
                setMotherPhone(g.mother_phone);
            if (g.guardian_name)
                setGuardianName(g.guardian_name);
        }
        if (payload.picture?.image_url)
            setImageUrl(payload.picture.image_url);
        if (payload.signature?.signature_url)
            setSignatureUrl(payload.signature.signature_url);
    };

    useEffect(() => {
        const loadInitialSetup = async () => {
            setLoadingInit(true);
            try {
                const params = new URLSearchParams();
                if (urlToken)
                    params.set('token', urlToken);
                else if (urlRegNo)
                    params.set('registration_no', urlRegNo);
                else if (urlEmail)
                    params.set('email', urlEmail);
                const endpoint = getApiEndpoint(`student/setup${params.toString() ? `?${params.toString()}` : ''}`);
                const res = await fetch(endpoint);
                const data = await res.json();
                if (data.admissionFeePending && data.payload?.student) {
                    const p = data.payload;
                    if (p.academic_config) {
                        setAcademicConfig({
                            ...DEFAULT_CONFIG,
                            ...p.academic_config,
                            labels: { ...DEFAULT_CONFIG.labels, ...(p.academic_config.labels || {}) },
                        });
                    }
                    setDepartments(p.departments || []);
                    setClasses(p.classes || []);
                    setSections(p.sections || []);
                    setSessions(p.sessions || []);
                    setSemesters(p.semesters || []);
                    setAdmissionFeePendingInfo({ ...p.student, error: data.error });
                } else if (res.ok && data.success && data.payload) {
                    const p = data.payload;
                    if (p.academic_config) {
                        setAcademicConfig({
                            ...DEFAULT_CONFIG,
                            ...p.academic_config,
                            labels: { ...DEFAULT_CONFIG.labels, ...(p.academic_config.labels || {}) },
                        });
                    }
                    setDepartments(p.departments || []);
                    setClasses(p.classes || []);
                    setSections(p.sections || []);
                    setSessions(p.sessions || []);
                    setSemesters(p.semesters || []);
                    const currentSes = (p.sessions || []).find((s: any) => s.is_current) || (p.sessions || [])[0];
                    if (currentSes) {
                        setCheckSessionId(String(currentSes.id));
                    }
                    if (p.student) {
                        if (data.already_completed || p.student.is_completed) {
                            setAlreadyCompletedStudent(p.student);
                        }
                        else {
                            hydrateMatchedStudent(p);
                            if (p.student.is_verified && p.student.email) {
                                setIsEmailVerified(true);
                                setStep(2);
                            }
                            else {
                                setStep(1);
                            }
                        }
                    }
                }
            }
            catch (err: any) {
                console.error('Error initializing student setup:', err);
            }
            finally {
                setLoadingInit(false);
            }
        };
        loadInitialSetup();
    }, [urlToken, urlEmail, urlRegNo, getApiEndpoint]);

    const labels = academicConfig.labels || DEFAULT_CONFIG.labels;
    const deptLabel = labels.department || 'Department';
    const sessionLabel = labels.session || 'Academic Year';
    const semesterLabel = labels.semester || 'Semester';
    const classLabel = labels.class || 'Class';
    const sectionLabel = labels.section || 'Section';

    const filteredClasses = useMemo(() => {
        return classes.filter((c: any) => {
            if (academicConfig.use_department && checkDepartmentId && c.department_id && String(c.department_id) !== String(checkDepartmentId)) {
                return false;
            }
            if (academicConfig.use_session && checkSessionId && c.session_id && String(c.session_id) !== String(checkSessionId)) {
                return false;
            }
            return true;
        });
    }, [classes, academicConfig.use_department, academicConfig.use_session, checkDepartmentId, checkSessionId]);

    const filteredSections = useMemo(() => {
        return sections.filter((sec: any) => {
            if (academicConfig.use_class && checkClassId && sec.class_id && String(sec.class_id) !== String(checkClassId)) {
                return false;
            }
            return true;
        });
    }, [sections, academicConfig.use_class, checkClassId]);

    const handleCheckStudent = async (e: any) => {
        e.preventDefault();
        const cleanReg = checkRegNo.trim().replace(/^REG-?/i, '');
        if (!cleanReg) {
            toast.error('Please enter your registration number.');
            return;
        }
        if (academicConfig.use_department && academicConfig.require_department && !checkDepartmentId) {
            toast.error(`Please select your ${deptLabel}.`);
            return;
        }
        if (academicConfig.use_session && academicConfig.require_session && !checkSessionId) {
            toast.error(`Please select your ${sessionLabel}.`);
            return;
        }
        if (academicConfig.use_semester && academicConfig.require_semester && !checkSemesterId) {
            toast.error(`Please select your ${semesterLabel}.`);
            return;
        }
        if (academicConfig.use_class && academicConfig.require_class && !checkClassId) {
            toast.error(`Please select your ${classLabel}.`);
            return;
        }
        if (academicConfig.use_section && academicConfig.require_section && !checkSectionId) {
            toast.error(`Please select your ${sectionLabel}.`);
            return;
        }
        setCheckingRecord(true);
        setAlreadyCompletedStudent(null);
        setAdmissionFeePendingInfo(null);
        try {
            const res = await fetch(getApiEndpoint('student/setup'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'check',
                    registration_no: cleanReg,
                    department_id: academicConfig.use_department ? (checkDepartmentId || null) : null,
                    session_id: academicConfig.use_session ? (checkSessionId || null) : null,
                    semester_id: academicConfig.use_semester ? (checkSemesterId || null) : null,
                    class_id: academicConfig.use_class ? (checkClassId || null) : null,
                    section_id: academicConfig.use_section ? (checkSectionId || null) : null,
                }),
            });
            const data = await res.json();
            if (data.admissionFeePending) {
                setAdmissionFeePendingInfo({ ...(data.payload?.student || { registration_no: cleanReg }), error: data.error });
                toast.error(data.error || 'Admission fee payment is required before account setup.');
                return;
            }
            if (!res.ok || !data.success) {
                throw new Error(data.error || 'No matching student record found.');
            }
            if (data.already_completed || data.is_completed) {
                setAlreadyCompletedStudent(data.payload?.student || { registration_no: cleanReg });
                toast.success('Student account setup is already completed. Please log in.');
                return;
            }
            hydrateMatchedStudent(data.payload);
            toast.success(data.message || 'Enrollment verified! Please verify your email.');
            setStep(1);
        }
        catch (err: any) {
            toast.error(err.message);
        }
        finally {
            setCheckingRecord(false);
        }
    };

    const handleSendOtp = async (e: any) => {
        e.preventDefault();
        if (!emailInput.trim()) {
            toast.error('Please enter your email address.');
            return;
        }
        setSendingOtp(true);
        try {
            const sendUrl = getApiEndpoint('student/setup/send-code');
            const res = await fetch(sendUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    student_id: studentData?.id || undefined,
                    email: emailInput.trim(),
                    registration_no: studentData?.registration_no || checkRegNo.trim(),
                }),
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success(data.message || 'Verification code sent to your email.');
                setOtpSent(true);
            }
            else if (data.already_completed) {
                setAlreadyCompletedStudent(studentData || { registration_no: checkRegNo.trim() });
                toast.error(data.error);
            }
            else {
                toast.error(data.error || 'Failed to dispatch verification code.');
            }
        }
        catch (err: any) {
            console.error(err);
            toast.error('Network error requesting verification code.');
        }
        finally {
            setSendingOtp(false);
        }
    };

    const handleVerifyOtp = async (e: any) => {
        e.preventDefault();
        if (!otpCode.trim()) {
            toast.error('Please enter the 6-digit verification code.');
            return;
        }
        setVerifyingOtp(true);
        try {
            const verifyUrl = getApiEndpoint('student/setup/verify-code');
            const res = await fetch(verifyUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    student_id: studentData?.id || undefined,
                    email: emailInput.trim(),
                    code: otpCode.trim(),
                    registration_no: studentData?.registration_no || checkRegNo.trim() || undefined,
                }),
            });
            const data = await res.json();
            if (res.ok && data.success && data.payload) {
                toast.success('Email verified successfully! You may now create your password.');
                setIsEmailVerified(true);
                hydrateMatchedStudent({ ...data.payload, student: { ...studentData, ...data.payload.student } });
                setEmail(data.payload.student?.email || emailInput.trim());
                setStep(2);
            }
            else {
                toast.error(data.error || 'Invalid or expired verification code.');
            }
        }
        catch (err: any) {
            console.error(err);
            toast.error('Network error during code verification.');
        }
        finally {
            setVerifyingOtp(false);
        }
    };

    const handleStep2Password = async (e: any) => {
        e.preventDefault();
        if (!password || password.length < 6) {
            toast.error('Password must be at least 6 characters long.');
            return;
        }
        if (password !== confirmPassword) {
            toast.error('Passwords do not match.');
            return;
        }
        setSubmittingStep(true);
        try {
            const res = await fetch(getApiEndpoint('student/setup'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    step: 2,
                    student_id: studentData?.id,
                    token: activeToken || studentData?.registration_no,
                    registration_no: studentData?.registration_no,
                    email: email.trim(),
                    password,
                }),
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                throw new Error(data.error || 'Failed to setup password.');
            }
            toast.success(data.message || 'Password set up! Enter personal details.');
            setStep(3);
        }
        catch (err: any) {
            toast.error(err.message);
        }
        finally {
            setSubmittingStep(false);
        }
    };

    const handleStep3Personal = async (e: any) => {
        e.preventDefault();
        if (!name.trim()) {
            toast.error('Student full name is required.');
            return;
        }
        setSubmittingStep(true);
        try {
            const res = await fetch(getApiEndpoint('student/setup'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    step: 3,
                    student_id: studentData?.id,
                    token: activeToken || studentData?.registration_no,
                    registration_no: studentData?.registration_no,
                    email: email.trim(),
                    name: name.trim(),
                    number: number.trim(),
                    gender,
                    blood_group: bloodGroup,
                    date_of_birth: dob || null,
                    religion,
                }),
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                throw new Error(data.error || 'Failed to save personal details.');
            }
            toast.success(data.message || 'Personal details saved! Proceed to guardian info.');
            setStep(4);
        }
        catch (err: any) {
            toast.error(err.message);
        }
        finally {
            setSubmittingStep(false);
        }
    };

    const handleStep4Guardian = async (e: any) => {
        e.preventDefault();
        if (!fatherName.trim() && !motherName.trim() && !guardianName.trim()) {
            toast.error('Please provide at least one parent or guardian name.');
            return;
        }
        setSubmittingStep(true);
        try {
            const res = await fetch(getApiEndpoint('student/setup'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    step: 4,
                    student_id: studentData?.id,
                    token: activeToken || studentData?.registration_no,
                    registration_no: studentData?.registration_no,
                    email: email.trim(),
                    father_name: fatherName.trim(),
                    father_phone: fatherPhone.trim(),
                    father_nid: fatherNid.trim(),
                    father_occupation: fatherOccupation.trim(),
                    mother_name: motherName.trim(),
                    mother_phone: motherPhone.trim(),
                    mother_nid: motherNid.trim(),
                    mother_occupation: motherOccupation.trim(),
                    guardian_name: guardianName.trim() || fatherName.trim() || motherName.trim(),
                    guardian_relation: guardianRelation.trim(),
                    guardian_phone: guardianPhone.trim() || fatherPhone.trim() || motherPhone.trim(),
                    guardian_email: guardianEmail.trim(),
                    guardian_address: guardianAddress.trim(),
                }),
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                throw new Error(data.error || 'Failed to save guardian information.');
            }
            toast.success(data.message || 'Guardian information saved! Proceed to address.');
            setStep(5);
        }
        catch (err: any) {
            toast.error(err.message);
        }
        finally {
            setSubmittingStep(false);
        }
    };

    const handleStep5Address = async (e: any) => {
        e.preventDefault();
        if (!presentAddress.trim()) {
            toast.error('Present Address is required.');
            return;
        }
        setSubmittingStep(true);
        try {
            const res = await fetch(getApiEndpoint('student/setup'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    step: 5,
                    student_id: studentData?.id,
                    token: activeToken || studentData?.registration_no,
                    registration_no: studentData?.registration_no,
                    email: email.trim(),
                    present_address: presentAddress.trim(),
                    permanent_address: permanentAddress.trim() || presentAddress.trim(),
                    city: city.trim(),
                    district: district.trim(),
                    upazila: upazila.trim(),
                    postal_code: postalCode.trim(),
                    country: country.trim(),
                    image_url: imageUrl.trim(),
                    signature_url: signatureUrl.trim(),
                }),
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                throw new Error(data.error || 'Failed to complete profile setup.');
            }
            toast.success(data.message || 'Student setup completed successfully!');
            setSubmittedSuccess(true);
        }
        catch (err: any) {
            toast.error(err.message);
        }
        finally {
            setSubmittingStep(false);
        }
    };

    return (<div className="w-full min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 p-4 sm:p-6 lg:p-8 space-y-4">
      <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800 gap-2">
        <div>
          <h1 className="text-base font-semibold text-slate-900 dark:text-white">
            {t("Student Account Setup Workstation")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t("Verify your registration record, confirm your email, and initialize your student portal account.")}</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href={tenantUrl('/auth/student/login')} className="px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-medium transition cursor-pointer">
            {t("Existing Student Login")}</Link>
        </div>
      </div>

      {loadingInit && (<div className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-6 text-center text-xs text-slate-500">
          {t("Loading student setup configuration...")}</div>)}

      {!loadingInit && alreadyCompletedStudent && (<div className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-6 space-y-4">
          <div className="space-y-1">

            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              {t("Your student portal account is already active")}</h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {t("Registration number")}{' '}<strong className="font-mono">{alreadyCompletedStudent.registration_no}</strong> has already completed account setup. Please sign in to the student portal.
            </p>
          </div>

          <div className="p-4 bg-slate-50 dark:bg-slate-800/80 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-mono space-y-1 text-slate-700 dark:text-slate-300">
            <div>{t("Registration No")}{":"}{' '}<strong className="text-slate-900 dark:text-white">{alreadyCompletedStudent.registration_no}</strong></div>
            {academicConfig.use_department && alreadyCompletedStudent.department_name && (<div>{deptLabel}: {alreadyCompletedStudent.department_name}</div>)}
            {academicConfig.use_class && alreadyCompletedStudent.class_name && (<div>{classLabel}: {alreadyCompletedStudent.class_name}</div>)}
            {academicConfig.use_session && alreadyCompletedStudent.session_name && (<div>{sessionLabel}: {alreadyCompletedStudent.session_name}</div>)}
          </div>

          <div className="pt-2 flex flex-wrap items-center gap-2">
            <Link href={tenantUrl('/auth/student/login')} className="px-4 py-2 rounded-md bg-primary hover:bg-primary-dark text-white text-xs font-medium cursor-pointer shadow-xs transition">
              {t("Go to Student Login")}</Link>
            <button type="button" onClick={() => {
            setAlreadyCompletedStudent(null);
            setStep(0);
        }} className="px-3 py-2 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-medium transition cursor-pointer">
              {t("Check Another Registration")}</button>
          </div>
        </div>)}

      {!loadingInit && !alreadyCompletedStudent && !submittedSuccess && (<div className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-3">
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center text-xs">
            {[
                { id: 0, label: '0. Check Record' },
                { id: 1, label: '1. Email OTP' },
                { id: 2, label: '2. Password' },
                { id: 3, label: '3. Personal' },
                { id: 4, label: '4. Guardians' },
                { id: 5, label: '5. Address' },
            ].map((s: any) => (<button key={s.id} type="button" onClick={() => {
                    if (s.id < step || (s.id === 2 && isEmailVerified)) {
                        setStep(s.id);
                    }
                }} disabled={s.id > step && !(s.id === 2 && isEmailVerified)} className={`py-1.5 px-2 rounded text-xs transition cursor-pointer disabled:cursor-not-allowed ${step === s.id
                    ? 'bg-primary/10 text-primary border border-primary/20 font-semibold'
                    : s.id < step
                        ? 'bg-secondary/10 text-secondary-dark dark:bg-secondary/20 dark:text-secondary-light font-medium'
                        : 'text-slate-400 dark:text-slate-600 font-normal'}`}>
                {s.id < step ? `${s.label} [Done]` : s.label}
              </button>))}
          </div>
        </div>)}

      {!loadingInit && !alreadyCompletedStudent && submittedSuccess && (<div className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-6 space-y-4">
          <div className="space-y-1">

            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              {t("Account Setup Completed")}</h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {t("Welcome")}{","}{' '}<strong className="font-semibold text-slate-900 dark:text-white">{name || studentData?.name || 'Student'}</strong>{t("! Your institutional account is active and verified.")}</p>
          </div>

          <div className="p-4 bg-slate-50 dark:bg-slate-800/80 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-mono space-y-1 text-slate-700 dark:text-slate-300">
            <div>{t("Registration Number")}{":"}{' '}<strong className="text-slate-900 dark:text-white">{studentData?.registration_no}</strong></div>
            <div>{t("Registered Email")}{":"}{' '}{email}</div>
            <div>
              {academicConfig.use_class && `${classLabel}: ${studentData?.class_name || 'Assigned'}`}
              {academicConfig.use_session && ` | ${sessionLabel}: ${studentData?.session_name || 'Academic'}`}
            </div>
          </div>

          <div className="pt-2 flex items-center gap-2">
            <Link href={tenantUrl('/auth/student/login')} className="px-3.5 py-1.5 rounded-md bg-primary hover:bg-primary-dark text-white text-xs font-medium cursor-pointer shadow-xs transition">
              {t("Sign In to Student Portal")}</Link>
            <Link href={tenantUrl('/')} className="px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-medium transition cursor-pointer">
              {t("Campus Homepage")}</Link>
          </div>
        </div>)}

      {!loadingInit && !alreadyCompletedStudent && !submittedSuccess && admissionFeePendingInfo && (<div className="w-full bg-white dark:bg-slate-900 border border-primary/40 rounded-md p-5 space-y-3">
          <h2 className="text-sm font-semibold text-primary dark:text-primary-light">
            {t("Admission Fee Payment Required Before Account Setup")}</h2>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            {admissionFeePendingInfo.error || 'Please pay your assigned student admission fee to unlock email verification and portal setup.'}
          </p>
          <div className="p-3 bg-slate-50 dark:bg-slate-800/80 rounded border border-slate-200 dark:border-slate-700 text-xs font-mono space-y-1 text-slate-700 dark:text-slate-300">
            <div>{t("Registration No")}{":"}{' '}<strong className="text-slate-900 dark:text-white">{admissionFeePendingInfo.registration_no}</strong></div>
            {admissionFeePendingInfo.admission_fee_invoice_no && (<div>{t("Invoice No")}{":"}{' '}<strong className="text-slate-900 dark:text-white">{admissionFeePendingInfo.admission_fee_invoice_no}</strong></div>)}
            <div>{t("Amount Due")}{":"}{' '}<strong className="text-primary">{admissionFeePendingInfo.admission_fee_currency || 'BDT'} {Number(admissionFeePendingInfo.admission_fee_amount || 0).toFixed(2)}</strong></div>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Link href={tenantUrl('/pay/education-fees')} className="px-4 py-2 rounded-md bg-primary hover:bg-primary-dark text-white text-xs font-medium cursor-pointer transition">
              {t("Pay Admission Fee Online")}</Link>
            <Link href={tenantUrl('/contact')} className="px-3 py-2 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-medium transition">
              {t("Contact Campus Authority")}</Link>
            <button type="button" onClick={() => setAdmissionFeePendingInfo(null)} className="px-3 py-2 rounded-md text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 cursor-pointer">
              {t("Dismiss")}</button>
          </div>
        </div>)}

      {!loadingInit && !alreadyCompletedStudent && !submittedSuccess && step === 0 && (<form onSubmit={handleCheckStudent} className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-4 sm:p-5 space-y-4">
          <div className="border-b border-slate-100 dark:border-slate-800 pb-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              {t("Step 0: Check Enrollment Record")}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {t("Enter your institutional registration number and academic details to verify setup eligibility.")}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {t("Registration Number")}{" *"}</label>
              <input type="text" required value={checkRegNo} onChange={(e: any) => setCheckRegNo(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary font-mono"/>
            </div>

            {academicConfig.use_department && (<div className="space-y-1">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  {deptLabel} {academicConfig.require_department ? '*' : '(Optional)'}
                </label>
                <select required={Boolean(academicConfig.require_department)} value={checkDepartmentId} onChange={(e: any) => {
                setCheckDepartmentId(e.target.value);
                setCheckClassId('');
                setCheckSectionId('');
            }} className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary cursor-pointer">
                  <option value="">{t("Select")}{' '}{deptLabel}</option>
                  {departments.map((d: any) => (<option key={d.id} value={d.id}>
                      {d.name} {d.code ? `(${d.code})` : ''}
                    </option>))}
                </select>
              </div>)}

            {academicConfig.use_session && (<div className="space-y-1">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  {sessionLabel} {academicConfig.require_session ? '*' : '(Optional)'}
                </label>
                <select required={Boolean(academicConfig.require_session)} value={checkSessionId} onChange={(e: any) => setCheckSessionId(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary cursor-pointer">
                  <option value="">{t("Select")}{' '}{sessionLabel}</option>
                  {sessions.map((s: any) => (<option key={s.id} value={s.id}>
                      {s.name} {s.is_current ? '(Current)' : ''}
                    </option>))}
                </select>
              </div>)}

            {academicConfig.use_semester && (<div className="space-y-1">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  {semesterLabel} {academicConfig.require_semester ? '*' : '(Optional)'}
                </label>
                <select required={Boolean(academicConfig.require_semester)} value={checkSemesterId} onChange={(e: any) => setCheckSemesterId(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary cursor-pointer">
                  <option value="">{t("Select")}{' '}{semesterLabel}</option>
                  {semesters.map((sem: any) => (<option key={sem.id} value={sem.id}>
                      {sem.name} {sem.code ? `(${sem.code})` : ''}
                    </option>))}
                </select>
              </div>)}

            {academicConfig.use_class && (<div className="space-y-1">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  {classLabel} {academicConfig.require_class ? '*' : '(Optional)'}
                </label>
                <select required={Boolean(academicConfig.require_class)} value={checkClassId} onChange={(e: any) => {
                setCheckClassId(e.target.value);
                setCheckSectionId('');
            }} className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary cursor-pointer">
                  <option value="">{t("Select")}{' '}{classLabel}</option>
                  {filteredClasses.map((c: any) => (<option key={c.id} value={c.id}>
                      {c.name} {c.code ? `(${c.code})` : ''}
                    </option>))}
                </select>
              </div>)}

            {academicConfig.use_section && (<div className="space-y-1">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  {sectionLabel} {academicConfig.require_section ? '*' : '(Optional)'}
                </label>
                <select required={Boolean(academicConfig.require_section)} value={checkSectionId} onChange={(e: any) => setCheckSectionId(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary cursor-pointer">
                  <option value="">{t("Select")}{' '}{sectionLabel}</option>
                  {filteredSections.map((sec: any) => (<option key={sec.id} value={sec.id}>
                      {sec.name}
                    </option>))}
                </select>
              </div>)}
          </div>

          <div className="flex justify-end pt-2">
            <button type="submit" disabled={checkingRecord} className="px-4 py-1.5 rounded-md bg-primary hover:bg-primary-dark text-white text-xs font-medium cursor-pointer shadow-xs transition disabled:opacity-50">
              {checkingRecord ? 'Checking Record...' : 'Check Student Record'}
            </button>
          </div>
        </form>)}

      {!loadingInit && !alreadyCompletedStudent && !submittedSuccess && step === 1 && (<div className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-4 sm:p-5 space-y-4">
          <div className="border-b border-slate-100 dark:border-slate-800 pb-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                {t("Step 1: Email & OTP Verification")}</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {t("Enter your email address to verify and bind it to your student account.")}</p>
            </div>
            <button type="button" onClick={() => setStep(0)} className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 underline cursor-pointer self-start">
              {t("Change Registration")}</button>
          </div>

          {studentData && (<div className="p-3 rounded bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs flex flex-wrap gap-x-5 gap-y-1 font-mono">
              <span>{t("Reg No")}{":"}{' '}<strong>{studentData.registration_no}</strong></span>
              {studentData.roll_no && <span>{t("Roll")}{":"}{' '}<strong>{studentData.roll_no}</strong></span>}
              {studentData.department_name && <span>{deptLabel}: <strong>{studentData.department_name}</strong></span>}
              {studentData.class_name && <span>{classLabel}: <strong>{studentData.class_name}</strong></span>}
              {studentData.section_name && <span>{sectionLabel}: <strong>{studentData.section_name}</strong></span>}
              {studentData.session_name && <span>{sessionLabel}: <strong>{studentData.session_name}</strong></span>}
            </div>)}

          <form onSubmit={handleSendOtp} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  {t("Registration Number")}{" *"}</label>
                <input type="text" required readOnly={Boolean(studentData?.registration_no)} value={studentData?.registration_no || checkRegNo} onChange={(e: any) => setCheckRegNo(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-mono"/>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  {t("Student Email Address")}{" *"}</label>
                <input type="email" required value={emailInput} onChange={(e: any) => setEmailInput(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary font-mono"/>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button type="submit" disabled={sendingOtp} className="px-3.5 py-1.5 rounded-md bg-primary hover:bg-primary-dark text-white text-xs font-medium cursor-pointer shadow-xs transition disabled:opacity-50">
                {sendingOtp ? 'Sending Code...' : otpSent ? 'Resend Verification Code' : 'Send Verification Code'}
              </button>
            </div>
          </form>

          {otpSent && (<form onSubmit={handleVerifyOtp} className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-900 dark:text-white">
                  {t("Enter 6-Digit Code sent to")}{' '}{emailInput} *
                </label>
                <input type="text" required maxLength={6} value={otpCode} onChange={(e: any) => setOtpCode(e.target.value)} className="w-48 px-3 py-1.5 text-center text-sm font-mono tracking-widest rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary"/>
              </div>

              <button type="submit" disabled={verifyingOtp} className="px-3.5 py-1.5 rounded-md bg-secondary hover:bg-secondary-dark text-white text-xs font-medium cursor-pointer shadow-xs transition disabled:opacity-50">
                {verifyingOtp ? 'Verifying Code...' : 'Verify OTP & Proceed to Password Setup'}
              </button>
            </form>)}
        </div>)}

      {!loadingInit && !alreadyCompletedStudent && !submittedSuccess && step === 2 && (<form onSubmit={handleStep2Password} className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-4 sm:p-5 space-y-4">
          <div className="border-b border-slate-100 dark:border-slate-800 pb-2 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                {t("Step 2: Initialize Student Portal Password")}</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {t("Create a secure password for student workstation authentication.")}</p>
            </div>
            <span className="px-2 py-0.5 text-[10px] font-medium rounded bg-secondary/10 text-secondary-dark border border-secondary/20 dark:bg-secondary/20 dark:text-secondary-light">
              {t("Email Verified")}{":"}{' '}{email}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {t("New Portal Password")}{" *"}</label>
              <input type="password" required value={password} onChange={(e: any) => setPassword(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary"/>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {t("Confirm Password")}{" *"}</label>
              <input type="password" required value={confirmPassword} onChange={(e: any) => setConfirmPassword(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary"/>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button type="submit" disabled={submittingStep} className="px-3.5 py-1.5 rounded-md bg-primary hover:bg-primary-dark text-white text-xs font-medium cursor-pointer shadow-xs transition disabled:opacity-50">
              {submittingStep ? 'Setting Password...' : 'Save Password & Enter Personal Details'}
            </button>
          </div>
        </form>)}

      {!loadingInit && !alreadyCompletedStudent && !submittedSuccess && step === 3 && (<form onSubmit={handleStep3Personal} className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-4 sm:p-5 space-y-4">
          <div className="border-b border-slate-100 dark:border-slate-800 pb-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              {t("Step 3: Personal Information")}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {t("Enter your legal student personal profile details.")}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {t("Student Full Legal Name")}{" *"}</label>
              <input type="text" required value={name} onChange={(e: any) => setName(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary"/>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {t("Contact Phone Number")}</label>
              <input type="text" value={number} onChange={(e: any) => setNumber(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary font-mono"/>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">{t("Gender")}</label>
              <select value={gender} onChange={(e: any) => setGender(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary cursor-pointer">
                <option value="Male">{t("Male")}</option>
                <option value="Female">{t("Female")}</option>
                <option value="Other">{t("Other")}</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">{t("Blood Group")}</label>
              <select value={bloodGroup} onChange={(e: any) => setBloodGroup(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary cursor-pointer">
                <option value="A+">A+</option>
                <option value="A-">A-</option>
                <option value="B+">B+</option>
                <option value="B-">B-</option>
                <option value="O+">O+</option>
                <option value="O-">O-</option>
                <option value="AB+">{t("AB")}{"+"}</option>
                <option value="AB-">{t("AB")}{"-"}</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">{t("Date of Birth")}</label>
              <input type="date" value={dob} onChange={(e: any) => setDob(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary"/>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">{t("Religion")}</label>
              <input type="text" value={religion} onChange={(e: any) => setReligion(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary"/>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <button type="button" onClick={() => setStep(2)} className="px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-medium transition cursor-pointer">
              {t("Back to Password")}</button>
            <button type="submit" disabled={submittingStep} className="px-3.5 py-1.5 rounded-md bg-primary hover:bg-primary-dark text-white text-xs font-medium cursor-pointer shadow-xs transition disabled:opacity-50">
              {submittingStep ? 'Saving...' : 'Save & Enter Guardian Information'}
            </button>
          </div>
        </form>)}

      {!loadingInit && !alreadyCompletedStudent && !submittedSuccess && step === 4 && (<form onSubmit={handleStep4Guardian} className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-4 sm:p-5 space-y-4">
          <div className="border-b border-slate-100 dark:border-slate-800 pb-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              {t("Step 4: Parents & Guardian Information")}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {t("Provide father, mother, or legal guardian details for institutional records.")}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">{t("Father Full Name")}</label>
              <input type="text" value={fatherName} onChange={(e: any) => setFatherName(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary"/>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">{t("Father Contact Phone")}</label>
              <input type="text" value={fatherPhone} onChange={(e: any) => setFatherPhone(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary font-mono"/>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">{t("Mother Full Name")}</label>
              <input type="text" value={motherName} onChange={(e: any) => setMotherName(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary"/>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">{t("Mother Contact Phone")}</label>
              <input type="text" value={motherPhone} onChange={(e: any) => setMotherPhone(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary font-mono"/>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">{t("Legal Guardian Name")}</label>
              <input type="text" value={guardianName} onChange={(e: any) => setGuardianName(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary"/>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">{t("Guardian Relation")}</label>
              <select value={guardianRelation} onChange={(e: any) => setGuardianRelation(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary cursor-pointer">
                <option value="Father">{t("Father")}</option>
                <option value="Mother">{t("Mother")}</option>
                <option value="Brother">{t("Brother")}</option>
                <option value="Uncle">{t("Uncle")}</option>
                <option value="Other">{t("Other")}</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">{t("Guardian Phone")}</label>
              <input type="text" value={guardianPhone} onChange={(e: any) => setGuardianPhone(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary font-mono"/>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <button type="button" onClick={() => setStep(3)} className="px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-medium transition cursor-pointer">
              {t("Back to Personal")}</button>
            <button type="submit" disabled={submittingStep} className="px-3.5 py-1.5 rounded-md bg-primary hover:bg-primary-dark text-white text-xs font-medium cursor-pointer shadow-xs transition disabled:opacity-50">
              {submittingStep ? 'Saving...' : 'Save & Enter Address Details'}
            </button>
          </div>
        </form>)}

      {!loadingInit && !alreadyCompletedStudent && !submittedSuccess && step === 5 && (<form onSubmit={handleStep5Address} className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-4 sm:p-5 space-y-4">
          <div className="border-b border-slate-100 dark:border-slate-800 pb-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              {t("Step 5: Present & Permanent Address")}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {t("Enter your residential address to complete student workstation setup.")}</p>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {t("Present Residential Address")}{" *"}</label>
            <textarea required rows={2} value={presentAddress} onChange={(e: any) => setPresentAddress(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary"/>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {t("Permanent Address")}</label>
            <textarea rows={2} value={permanentAddress} onChange={(e: any) => setPermanentAddress(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary"/>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">{t("City")}</label>
              <input type="text" value={city} onChange={(e: any) => setCity(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary"/>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">{t("District")}</label>
              <input type="text" value={district} onChange={(e: any) => setDistrict(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary"/>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">{t("Upazila")}</label>
              <input type="text" value={upazila} onChange={(e: any) => setUpazila(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary"/>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">{t("Postal Code")}</label>
              <input type="text" value={postalCode} onChange={(e: any) => setPostalCode(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary font-mono"/>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <button type="button" onClick={() => setStep(4)} className="px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-medium transition cursor-pointer">
              {t("Back to Guardians")}</button>
            <button type="submit" disabled={submittingStep} className="px-4 py-1.5 rounded-md bg-secondary hover:bg-secondary-dark text-white text-xs font-medium cursor-pointer shadow-xs transition disabled:opacity-50">
              {submittingStep ? 'Finalizing Setup...' : 'Complete Student Setup'}
            </button>
          </div>
        </form>)}
    </div>);
}

export default function StudentSetupPage() {
    return (<Suspense fallback={<div className="w-full p-8 text-center text-xs text-slate-500">
          Loading student setup...
        </div>}>
      <StudentSetupContent />
    </Suspense>);
}
