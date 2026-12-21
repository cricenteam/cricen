'use client';
import React, { useState, useEffect, Suspense, useContext } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import Link from 'next/link';
import Image from 'next/image';
import AdmissionApplyForm from 'src/component/forms/AdmissionApplyForm';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import { validateImageDimensions } from 'src/lib/imageResizer';
import { FiCheckCircle, FiCreditCard, FiArrowRight, FiCopy, FiAlertCircle, FiPrinter, FiFileText, FiUpload, FiAward, FiCalendar, FiUser, FiShield, FiLock } from 'react-icons/fi';
import { motion } from 'framer-motion';
import useTranslation from 'next-translate/useTranslation';
const ApplyFlowContent = () => {
  const { t } = useTranslation('common');
    const searchParams = useSearchParams();
    const router = useRouter();
    const admissionIdParam = searchParams.get('admission_id') || searchParams.get('circular_id');
    const urlEmail = searchParams.get('email') || '';
    const { getApiEndpoint, tenantUrl, domain } = useContext<any>(TenantWebsiteContext);
    const [circulars, setCirculars] = useState<any>([]);
    const [selectedCircular, setSelectedCircular] = useState<any>(null);
    const [loading, setLoading] = useState<any>(true);
    const [currentStep, setCurrentStep] = useState<any>('form');
    const [activeApplicant, setActiveApplicant] = useState<any>(null);
    const [availableGateways, setAvailableGateways] = useState<any>([]);
    const [checkoutOpen, setCheckoutOpen] = useState<any>(false);
    const [selectedGatewayKey, setSelectedGatewayKey] = useState<string>('');
    const [payingGateway, setPayingGateway] = useState<boolean>(false);
    const [checkoutError, setCheckoutError] = useState<string>('');
    const [submittingForm, setSubmittingForm] = useState<any>(false);
    const [applicantSession, setApplicantSession] = useState<any>(null);
    const [checkingAuth, setCheckingAuth] = useState<boolean>(true);
    const [clearingPayment, setClearingPayment] = useState<any>(false);
    const [paymentTxnId, setPaymentTxnId] = useState<any>('');
    const [photoPreview, setPhotoPreview] = useState<any>('');
    const [signaturePreview, setSignaturePreview] = useState<any>('');
    const [uploadingMedia, setUploadingMedia] = useState<any>(false);
    useEffect(() => {
        const loadCirculars = async () => {
            setLoading(true);
            try {
                const endpoint = getApiEndpoint ? getApiEndpoint('home/admissions/apply') : '/api/home/admissions/apply';
                const res = await fetch(endpoint);
                if (!res.ok)
                    throw new Error(`Server returned ${res.status}`);
                const data = await res.json();
                try {
                    const authEp = getApiEndpoint ? getApiEndpoint('applicant/auth') : '/api/applicant/auth';
                    const authRes = await fetch(authEp);
                    const authData = await authRes.json().catch(() => ({}));
                    if (authRes.ok && authData?.applicant) {
                        setApplicantSession(authData.applicant);
                    }
                } catch {} finally {
                    setCheckingAuth(false);
                }
                if (data.success && data.circulars) {
                    const list = data.circulars;
                    setCirculars(list);
                    if (admissionIdParam) {
                        const found = list.find((c: any) => String(c.id) === String(admissionIdParam));
                        if (found)
                            setSelectedCircular(found);
                    }
                    else if (list.length > 0) {
                        setSelectedCircular(list[0]);
                    }
                }
            }
            catch {
                toast.error('Failed to load admission circulars.');
            }
            finally {
                setLoading(false);
            }
        };
        loadCirculars();
    }, [admissionIdParam, getApiEndpoint]);
    useEffect(() => {
        if (activeApplicant?.id && currentStep === 'payment') {
            const fetchGateways = async () => {
                try {
                    const endpoint = getApiEndpoint
                        ? getApiEndpoint(`home/pay/admission-fees/${activeApplicant.id}`)
                        : `/api/home/pay/admission-fees/${activeApplicant.id}`;
                    const res = await fetch(endpoint);
                    const data = await res.json();
                    if (data.success && data.available_gateways) {
                        setAvailableGateways(data.available_gateways);
                    }
                }
                catch (err: any) {
                    console.error('Failed to load gateways:', err);
                }
            };
            fetchGateways();
        }
    }, [activeApplicant?.id, currentStep, getApiEndpoint]);
    const handleCircularChange = (id: any) => {
        const found = circulars.find((c: any) => String(c.id) === String(id));
        setSelectedCircular(found || null);
    };
    const handleResumeExisting = ({ step, applicant }: any) => {
        setActiveApplicant(applicant);
        if (applicant.photo_url)
            setPhotoPreview(applicant.photo_url);
        if (applicant.signature_url)
            setSignaturePreview(applicant.signature_url);
        if (step === 'payment') {
            setCurrentStep('payment');
        }
        else if (step === 'upload') {
            setCurrentStep('upload');
        }
        else if (step === 'completed') {
            setCurrentStep('completed');
        }
    };
    const [serverValidationErrors, setServerValidationErrors] = useState<any>([]);
    const handleFormSubmit = async (formValues: any) => {
        if (!selectedCircular) {
            toast.error('Please select an admission circular target.');
            return;
        }
        setSubmittingForm(true);
        setServerValidationErrors([]);
        try {
            const postEndpoint = getApiEndpoint ? getApiEndpoint('home/admissions/apply') : '/api/home/admissions/apply';
            const res = await fetch(postEndpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    ...formValues,
                    admission_id: selectedCircular.id,
                    applicant_name: formValues.applicant_name,
                    email: formValues.email,
                    phone: formValues.phone,
                    gender: formValues.gender,
                    blood_group: formValues.blood_group,
                    date_of_birth: formValues.date_of_birth,
                    address: formValues.present_address || formValues.address,
                    present_address: formValues.present_address || formValues.address,
                    father_name: formValues.father_name,
                    father_phone: formValues.father_phone,
                    father_occupation: formValues.father_occupation,
                    mother_name: formValues.mother_name,
                    mother_phone: formValues.mother_phone,
                    mother_occupation: formValues.mother_occupation,
                    guardian_name: formValues.guardian_name || formValues.father_name,
                    guardian_phone: formValues.guardian_phone || formValues.father_phone,
                    guardian_relation: formValues.guardian_relation || 'Father',
                    last_class: formValues.past_school_class || formValues.last_class,
                    last_class_grade: formValues.past_school_result || formValues.last_class_grade,
                    last_institution: formValues.past_school_name || formValues.last_institution,
                    custom_fields: formValues.custom_fields || { ...formValues }
                }),
            });
            const data = await res.json();
            if (res.status === 422 || !data.success && data.validation_errors) {
                setServerValidationErrors(data.validation_errors || []);
                toast.error(data.error || 'Application data does not meet the circular requirements.');
                return;
            }
            if (res.ok && data.success && data.applicant) {
                const feeAmt = Number(data.fee_amount ?? selectedCircular.fee_amount ?? 0);
                toast.success(feeAmt > 0 ? 'Application profile recorded! Please proceed with payment.' : 'Application submitted! Please upload candidate portrait & signature.');
                setServerValidationErrors([]);
                setActiveApplicant({
                    ...data.applicant,
                    id: data.applicant.id || data.applicant_id,
                    fee_amount: feeAmt,
                    fee_currency: data.fee_currency || selectedCircular.fee_currency || 'BDT',
                    circular_title: selectedCircular.title,
                    class_name: selectedCircular.class_name,
                    selection_method: selectedCircular.selection_method
                });
                setCurrentStep(feeAmt > 0 ? 'payment' : 'upload');
            }
            else {
                throw new Error(data.error || 'Failed to submit application.');
            }
        }
        catch (err: any) {
            toast.error(err.message);
        }
        finally {
            setSubmittingForm(false);
        }
    };
    const handlePaymentClearance = async (gatewayCode: any = 'online') => {
        if (!activeApplicant)
            return;
        setClearingPayment(true);
        try {
            const payEndpoint = getApiEndpoint ? getApiEndpoint('home/admissions/pay') : '/api/home/admissions/pay';
            const txn = paymentTxnId.trim() || `TXN-ADM-${Date.now()}`;
            const res = await fetch(payEndpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    applicant_id: activeApplicant.id,
                    email: activeApplicant.email,
                    gateway_code: gatewayCode,
                    transaction_id: txn
                }),
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success('Fee payment confirmed! Please upload photo and signature.');
                setActiveApplicant((prev: any) => ({
                    ...prev,
                    status: 'paid',
                    payment_status: 'paid',
                    transaction_id: txn
                }));
                setCurrentStep('upload');
            }
            else {
                throw new Error(data.error || 'Failed to process fee payment.');
            }
        }
        catch (err: any) {
            toast.error(err.message);
        }
        finally {
            setClearingPayment(false);
        }
    };
    const handlePhotoUpload = async (e: any) => {
        const file = e.target.files?.[0];
        if (!file)
            return;
        try {
            const base64Str = await validateImageDimensions(file, 300, 300, 'Candidate Photo');
            setPhotoPreview(base64Str);
            toast.success('Candidate portrait verified (300x300 px)!');
        }
        catch (err: any) {
            toast.error(err.message);
            e.target.value = '';
        }
    };
    const handleSignatureUpload = async (e: any) => {
        const file = e.target.files?.[0];
        if (!file)
            return;
        try {
            const base64Str = await validateImageDimensions(file, 150, 50, 'Candidate Signature');
            setSignaturePreview(base64Str);
            toast.success('Candidate signature verified (150x50 px)!');
        }
        catch (err: any) {
            toast.error(err.message);
            e.target.value = '';
        }
    };
    const handleCompleteUpload = async () => {
        if (!activeApplicant)
            return;
        if (!photoPreview) {
            toast.error('Please upload candidate portrait photo (300x300 px).');
            return;
        }
        if (!signaturePreview) {
            toast.error('Please upload official signature (150x50 px).');
            return;
        }
        setUploadingMedia(true);
        try {
            const uploadEndpoint = getApiEndpoint ? getApiEndpoint('home/admissions/upload') : '/api/home/admissions/upload';
            const res = await fetch(uploadEndpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    applicant_id: activeApplicant.id,
                    application_no: activeApplicant.application_no,
                    phone: activeApplicant.phone,
                    photo: photoPreview,
                    signature: signaturePreview
                }),
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success('Application completed successfully!');
                setActiveApplicant((prev: any) => ({
                    ...prev,
                    status: 'completed',
                    exam_roll: data.exam_roll || prev.exam_roll,
                    roll_no: data.exam_roll || prev.roll_no,
                    photo_url: data.photo_url || photoPreview,
                    signature_url: data.signature_url || signaturePreview
                }));
                setCurrentStep('completed');
            }
            else {
                throw new Error(data.error || 'Failed to upload candidate documents.');
            }
        }
        catch (err: any) {
            toast.error(err.message);
        }
        finally {
            setUploadingMedia(false);
        }
    };
    const copyTrackingNo = () => {
        if (activeApplicant?.application_no) {
            navigator.clipboard.writeText(activeApplicant.application_no);
            toast.success('Application Tracking Number copied!');
        }
    };
    if (loading) {
        return (<div className="w-full min-h-[50vh] flex justify-center items-center">
        <div className="loader loader-md"/>
      </div>);
    }
    return (<div className="w-full min-h-[calc(100vh-120px)] bg-bg-subtle bg-surface py-10 px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-4xl mx-auto space-y-6">
        <div className="bg-surface border border-border rounded-2xl p-4">
          <div className="grid grid-cols-4 gap-2 text-center text-xs">
            <div className={`p-2 rounded-xl transition ${currentStep === 'form' ? 'bg-primary/10 text-primary font-bold border border-primary/25' : 'text-fg-subtle'}`}>
              <span className="block text-[10px] uppercase tracking-wider">{t("Step 1")}</span>
              <span>{t("Profile Info")}</span>
            </div>
            <div className={`p-2 rounded-xl transition ${currentStep === 'payment' ? 'bg-primary/10 text-primary font-bold border border-primary/25' : 'text-fg-subtle'}`}>
              <span className="block text-[10px] uppercase tracking-wider">{t("Step 2")}</span>
              <span>{t("Fee Payment")}</span>
            </div>
            <div className={`p-2 rounded-xl transition ${currentStep === 'upload' ? 'bg-secondary/10 text-secondary font-bold border border-secondary/25' : 'text-fg-subtle'}`}>
              <span className="block text-[10px] uppercase tracking-wider">{t("Step 3")}</span>
              <span>{t("Photo & Signature")}</span>
            </div>
            <div className={`p-2 rounded-xl transition ${currentStep === 'completed' ? 'bg-primary/15 text-primary font-bold border border-primary/30' : 'text-fg-subtle'}`}>
              <span className="block text-[10px] uppercase tracking-wider">{t("Step 4")}</span>
              <span>{t("Summary Slip")}</span>
            </div>
          </div>
        </div>

        {currentStep === 'form' && selectedCircular && (<motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="bg-surface border border-border rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-border pb-5">
              <div className="space-y-1.5">
                <span className="text-xs uppercase tracking-[0.25em] font-semibold text-primary bg-primary/10 border border-primary/20 px-3 py-1 rounded-full inline-block">
                  {t("Intake Session")}{":"}{' '}{selectedCircular.session_name || 'Academic'}
                </span>
                <h1 className="font-serif text-2xl sm:text-3xl font-normal text-fg">
                  {selectedCircular.title}
                </h1>
                <p className="text-xs sm:text-sm text-fg-subtle">
                  {t("Target Class")}{":"}{' '}<strong>{selectedCircular.class_name}</strong> {"| "}{t("Selection")}{":"}{' '}<strong className="uppercase">{selectedCircular.selection_method || 'manual'} {t("Based")}</strong>
                </p>
              </div>

              <div className="text-left sm:text-right">
                <span className="text-[10px] uppercase font-semibold text-fg-subtle block">{t("Application Fee")}</span>
                <span className="text-2xl font-bold font-mono text-fg">
                  ৳{Number(selectedCircular.fee_amount ?? 0).toFixed(2)}
                </span>{' '}
                <span className="text-xs font-semibold text-primary">
                  {selectedCircular.fee_currency || 'BDT'}
                </span>
              </div>
            </div>

            {!checkingAuth && !applicantSession ? (
              <div className="bg-surface-muted border border-primary/30 rounded-xl p-6 text-center space-y-4">
                <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center mx-auto text-xl">
                  <FiLock />
                </div>
                <div className="space-y-1.5">
                  <h2 className="text-lg font-bold text-fg">
                    {t('Applicant Registration Required')}
                  </h2>
                  <p className="text-xs sm:text-sm text-fg-muted max-w-lg mx-auto">
                    {t('To apply for admission, please register and verify an Applicant account first, then submit your application from inside the Applicant Portal.')}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <Link
                    href={tenantUrl ? tenantUrl('/auth/applicant?mode=register') : '/auth/applicant?mode=register'}
                    className="px-5 py-2.5 rounded-lg bg-primary text-light text-xs font-semibold hover:opacity-90"
                  >
                    {t('Register Applicant Account')}
                  </Link>
                  <Link
                    href={tenantUrl ? tenantUrl('/auth/applicant') : '/auth/applicant'}
                    className="px-5 py-2.5 rounded-lg border border-border bg-surface text-fg text-xs font-semibold hover:bg-surface-hover"
                  >
                    {t('Sign In & Apply in Applicant Panel')}
                  </Link>
                </div>
              </div>
            ) : (
              <AdmissionApplyForm circulars={circulars} selectedCircular={selectedCircular} onCircularChange={handleCircularChange} onSubmit={handleFormSubmit} submitting={submittingForm} admissionIdParam={admissionIdParam} onResumeExisting={handleResumeExisting} serverValidationErrors={serverValidationErrors}/>
            )}
          </motion.div>)}

        {currentStep === 'payment' && activeApplicant && (<motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="bg-surface border border-border rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="text-center space-y-2 border-b border-border pb-5">
              <div className="w-12 h-12 bg-primary/15 text-primary rounded-full flex items-center justify-center mx-auto text-xl">
                <FiCreditCard />
              </div>
              <h2 className="font-serif text-2xl font-bold text-fg">
                {t("Application Fee Payment")}</h2>
              <p className="text-xs text-fg-subtle max-w-md mx-auto">
                {t("Candidate record registered. Complete the application fee payment via our 100% secure payment gateway to unlock photo & signature upload.")}</p>
            </div>

            <div className="bg-bg-subtle dark:bg-surface-muted p-5 rounded-2xl border border-border space-y-3 text-xs">
              <div className="flex justify-between items-center border-b border-border pb-2">
                <span className="text-fg-subtle">{t("Application Tracking")}{":"}</span>
                <span className="font-mono font-bold text-sm text-primary">{activeApplicant.application_no}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-fg-subtle">{t("Candidate Name")}{":"}</span>
                <span className="font-semibold text-fg">{activeApplicant.applicant_name}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-fg-subtle">{t("Contact Email")}{":"}</span>
                <span className="font-mono text-fg-muted">{activeApplicant.email}</span>
              </div>
              <div className="flex justify-between items-center border-t border-border pt-2">
                <span className="text-fg-subtle font-bold">{t("Total Application Fee")}{":"}</span>
                <span className="font-mono font-bold text-lg text-primary">
                  ৳{Number(activeApplicant.fee_amount ?? 0).toFixed(2)} {activeApplicant.fee_currency || 'BDT'}
                </span>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-xs font-bold text-fg-muted block mb-2">
                  {t("Choose Online Payment Gateway")}{":"}</label>
                {availableGateways && availableGateways.length > 0 ? (<div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {availableGateways.map((gw: any) => {
                      const key = `${gw.gateway_type || gw.code}::${gw.id || ''}`;
                      const active = selectedGatewayKey === key;
                      return (<button key={key} type="button" onClick={() => { setSelectedGatewayKey(key); setCheckoutError(''); setCheckoutOpen(true); }} className={`p-3 rounded-xl border text-center transition group cursor-pointer ${active ? 'border-primary bg-primary/10 text-primary' : 'border-border hover:border-primary/40 text-fg'}`}>
                        <div className="text-xs font-bold capitalize">
                          {gw.label || gw.account_name || gw.gateway_type || gw.code}
                        </div>
                        <span className="text-[10px] text-fg-subtle block mt-0.5">{gw.environment || 'sandbox'} {t("&bull")}{";"}{' '}{gw.currency || 'BDT'}</span>
                      </button>);
                    })}
                  </div>) : (<div className="p-4 rounded-xl bg-secondary/10 border border-secondary/30 text-xs font-semibold text-secondary text-center space-y-1">
                    <div>{t("No online payment gateway is configured. Please contact campus authority or pay at the counter.")}</div>
                    <Link href={tenantUrl('/contact')} className="underline text-primary inline-block">{t("Contact Campus Authority")}</Link>
                  </div>)}
              </div>

              {checkoutError && (<div className="p-3 rounded-xl bg-secondary/10 border border-secondary/30 text-secondary text-xs font-medium">{checkoutError}</div>)}

              <div className="pt-2">
                <button type="button" disabled={payingGateway || !availableGateways || availableGateways.length === 0} onClick={async () => {
                    if (!availableGateways || availableGateways.length === 0) {
                        setCheckoutError('No online payment gateway is configured. Please contact campus authority.');
                        return;
                    }
                    const chosen = availableGateways.find((g: any) => `${g.gateway_type || g.code}::${g.id || ''}` === selectedGatewayKey) || availableGateways[0];
                    setPayingGateway(true);
                    setCheckoutError('');
                    try {
                        const createUrl = getApiEndpoint ? getApiEndpoint('home/pay/create') : '/api/home/pay/create';
                        const res = await fetch(createUrl, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                purpose: 'admission_fees',
                                invoiceRef: `INV-ADM-${activeApplicant.application_no}`,
                                amount: Number(activeApplicant.fee_amount ?? 0),
                                currency: activeApplicant.fee_currency || 'BDT',
                                payerName: activeApplicant.applicant_name || 'Applicant',
                                payerEmail: activeApplicant.email || undefined,
                                payerPhone: activeApplicant.phone || undefined,
                                preferredGateway: chosen.gateway_type || chosen.code,
                                gatewayAccountId: chosen.id || undefined,
                            }),
                        });
                        const resJson = await res.json();
                        if (!res.ok || !resJson.success) throw new Error(resJson.error || 'No online payment gateway is configured. Please contact campus authority.');
                        if (resJson.checkoutUrl) {
                            window.location.href = resJson.checkoutUrl;
                            return;
                        }
                        throw new Error('Payment gateway did not return a valid checkout URL. Contact campus authority.');
                    } catch (err: any) {
                        setCheckoutError(err.message || 'Payment initiation failed.');
                        toast.error(err.message || 'Payment initiation failed.');
                    } finally {
                        setPayingGateway(false);
                    }
                }} className="w-full py-3.5 bg-primary hover:bg-primary-dark text-light font-bold rounded-xl text-xs transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50">
                  {payingGateway ? <div className="loader loader-sm loader-white" /> : <><FiLock className="w-4 h-4"/><span>Pay Application Fee Online (৳{Number(activeApplicant.fee_amount ?? 0).toFixed(2)}) &rarr;</span></>}
                </button>
                <div className="flex items-center justify-center gap-2 text-[10px] text-fg-subtle mt-2">
                  <FiShield className="w-3.5 h-3.5 text-primary"/>
                  <span>{t("256-bit Encrypted Transaction &bull; Direct Merchant Settlement")}</span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-bg-subtle bg-surface-hover border border-border text-xs text-fg-muted flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span>{t("Paying by cash or managing multiple circulars? Sign in to the Applicant Portal.")}</span>
                <Link href={tenantUrl('/applicant')} className="font-semibold text-primary hover:underline shrink-0">
                  {t("Open Applicant Portal")}{" →"}</Link>
              </div>
            </div>
          </motion.div>)}

        {currentStep === 'upload' && activeApplicant && (<motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="bg-surface border border-border rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="text-center space-y-2 border-b border-border pb-5">
              <div className="w-12 h-12 bg-secondary/15 text-secondary rounded-full flex items-center justify-center mx-auto text-xl">
                <FiUpload />
              </div>
              <h2 className="font-serif text-2xl font-bold text-fg">
                {t("Upload Candidate Photo & Signature")}</h2>
              <p className="text-xs text-fg-subtle max-w-md mx-auto">
                {t("Payment verified! Please upload your candidate portrait and official signature to finalize your admission and receive your roll number.")}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="p-5 border-2 border-dashed border-border rounded-2xl text-center space-y-3 bg-bg-subtle dark:bg-surface-muted/50">
                <span className="text-xs font-bold text-fg uppercase tracking-wider block">
                  1. Candidate Portrait (300 &times; 300 px) *
                </span>
                <div className="w-32 h-32 mx-auto border-2 border-border rounded-xl bg-surface bg-surface-hover overflow-hidden flex items-center justify-center">
                  {photoPreview ? (<Image src={photoPreview} alt="Photo Preview" width={128} height={128} className="w-full h-full object-cover"/>) : (<span className="text-[10px] text-fg-subtle">{t("Square Photo")}</span>)}
                </div>
                <label className="inline-block px-4 py-2 bg-primary hover:bg-primary-dark text-light rounded-xl text-xs font-semibold cursor-pointer transition">
                  <span>{t("Choose Photo")}</span>
                  <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden"/>
                </label>
                <p className="text-[10px] text-fg-subtle">{t("Supported: JPG, PNG. Strict 300x300 px.")}</p>
              </div>

              <div className="p-5 border-2 border-dashed border-border rounded-2xl text-center space-y-3 bg-bg-subtle dark:bg-surface-muted/50">
                <span className="text-xs font-bold text-fg uppercase tracking-wider block">
                  2. Official Signature (150 &times; 50 px) *
                </span>
                <div className="w-44 h-16 mx-auto border-2 border-border rounded-xl bg-surface bg-surface-hover overflow-hidden flex items-center justify-center">
                  {signaturePreview ? (<Image src={signaturePreview} alt="Signature Preview" width={176} height={64} className="w-full h-full object-contain"/>) : (<span className="text-[10px] text-fg-subtle">{t("150x50 Signature")}</span>)}
                </div>
                <label className="inline-block px-4 py-2 bg-primary hover:bg-primary-dark text-light rounded-xl text-xs font-semibold cursor-pointer transition">
                  <span>{t("Choose Signature")}</span>
                  <input type="file" accept="image/*" onChange={handleSignatureUpload} className="hidden"/>
                </label>
                <p className="text-[10px] text-fg-subtle">{t("Supported: JPG, PNG. Strict 150x50 px.")}</p>
              </div>
            </div>

            <div className="pt-2">
              <button type="button" onClick={handleCompleteUpload} disabled={uploadingMedia || !photoPreview || !signaturePreview} className="w-full py-3.5 bg-primary hover:bg-primary-dark text-light font-bold rounded-xl text-xs transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50">
                {uploadingMedia ? (<div className="loader loader-sm loader-white"/>) : (<>
                    <FiCheckCircle className="w-4 h-4"/>
                    <span>{t("Save & Complete Application")}{" →"}</span>
                  </>)}
              </button>
            </div>
          </motion.div>)}

        {currentStep === 'completed' && activeApplicant && (<motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="space-y-6">
            <div className="print:hidden flex flex-wrap items-center justify-between gap-3 bg-primary/10 border border-primary/25 rounded-2xl p-4">
              <div className="flex items-center gap-2.5 text-xs font-bold text-primary">
                <FiCheckCircle className="text-primary w-5 h-5"/>
                <span>{t("Application Submitted Successfully &bull; Status: COMPLETED")}</span>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => window.print()} className="px-4 py-2 bg-primary hover:bg-primary-dark text-light rounded-xl text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer">
                  <FiPrinter className="w-3.5 h-3.5"/> {t("Print Slip")}</button>
                {activeApplicant.selection_method === 'exam' && (<Link href={`/admission/admit-card?query=${encodeURIComponent(activeApplicant.application_no)}`} className="px-4 py-2 bg-secondary hover:bg-secondary-dark text-light rounded-xl text-xs font-semibold transition flex items-center gap-1.5">
                    <FiFileText className="w-3.5 h-3.5"/> {t("Download Admit Card")}</Link>)}
                <Link href="/admission/results" className="px-4 py-2 bg-surface bg-surface-hover border border-border text-fg-muted rounded-xl text-xs font-semibold hover:bg-bg-subtle transition flex items-center gap-1.5">
                  <FiAward className="w-3.5 h-3.5"/> {t("View Results")}</Link>
              </div>
            </div>

            <div className="bg-surface text-fg border-2 border-border rounded-2xl p-8 space-y-6 print:border-none print:shadow-none print:p-0">
              <div className="flex items-center justify-between border-b-2 border-border pb-4">
                <div>
                  <span className="text-xs uppercase tracking-widest font-bold text-fg-subtle block">
                    {t("Official Admission Confirmation Slip")}</span>
                  <h2 className="text-xl font-bold uppercase tracking-tight text-fg mt-1">
                    {activeApplicant.circular_title || selectedCircular?.title || 'Academic Admission'}
                  </h2>
                  <p className="text-xs text-fg-muted">
                    {t("Class")}{":"}{' '}{activeApplicant.class_name || selectedCircular?.class_name || 'General'} {t("&bull; Status: COMPLETED")}</p>
                </div>
                <div className="text-right">
                  <span className="inline-block px-3 py-1 bg-primary text-light text-[11px] font-bold uppercase rounded">
                    {t("PAID & COMPLETED")}</span>
                  <p className="text-[10px] text-fg-subtle font-mono mt-1">
                    {new Date().toLocaleDateString()}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-12 gap-4 items-start">
                <div className="col-span-8 space-y-2.5 text-xs">
                  <div className="grid grid-cols-2 gap-3 bg-bg-subtle p-3 rounded-lg border border-border">
                    <div>
                      <span className="text-[10px] text-fg-subtle uppercase font-bold block">{t("Application Tracking No")}</span>
                      <span className="font-mono font-bold text-base text-primary">{activeApplicant.application_no}</span>
                    </div>
                    {activeApplicant.exam_roll && (<div>
                        <span className="text-[10px] text-fg-subtle uppercase font-bold block">{t("Assigned Exam Roll")}</span>
                        <span className="font-mono font-bold text-base text-secondary">{activeApplicant.exam_roll}</span>
                      </div>)}
                  </div>

                  <table className="w-full text-xs text-left">
                    <tbody className="divide-y divide-border">
                      <tr>
                        <td className="py-1 font-bold text-fg-subtle w-32">{t("Candidate")}{":"}</td>
                        <td className="py-1 font-semibold text-fg uppercase">{activeApplicant.applicant_name}</td>
                      </tr>
                      <tr>
                        <td className="py-1 font-bold text-fg-subtle">{t("Email")}{":"}</td>
                        <td className="py-1 font-mono text-fg">{activeApplicant.email}</td>
                      </tr>
                      <tr>
                        <td className="py-1 font-bold text-fg-subtle">{t("Contact Phone")}{":"}</td>
                        <td className="py-1 font-mono text-fg">{activeApplicant.phone}</td>
                      </tr>
                      <tr>
                        <td className="py-1 font-bold text-fg-subtle">{t("Fee Payment")}{":"}</td>
                        <td className="py-1 font-bold text-primary">
                          ৳{parseFloat(activeApplicant.fee_amount || 500).toFixed(2)} {activeApplicant.fee_currency || 'BDT'} {"("}{t("PAID")}{")"}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="col-span-4 flex flex-col items-center gap-2">
                  <div className="w-24 h-24 border border-border rounded bg-surface-muted overflow-hidden flex items-center justify-center">
                    {photoPreview ? (<Image src={photoPreview} alt="Photo" width={96} height={96} className="w-full h-full object-cover"/>) : (<span className="text-[9px] text-fg-subtle">{t("Photo")}</span>)}
                  </div>
                  <div className="w-28 h-8 border border-border rounded bg-bg-subtle overflow-hidden flex items-center justify-center">
                    {signaturePreview ? (<Image src={signaturePreview} alt="Signature" width={112} height={32} className="w-full h-full object-contain"/>) : (<span className="text-[9px] text-fg-subtle">{t("Signature")}</span>)}
                  </div>
                </div>
              </div>

              <div className="border-t border-border pt-3 text-[10px] text-fg-muted">
                <span className="font-bold text-fg uppercase block">{t("Intake Notice")}{":"}</span>
                <p>
                  Your admission application is officially registered. Preserve this slip and your tracking number for future verification. If this admission is exam-based, your admit card can be printed from the portal on or before the scheduled examination date.
                </p>
              </div>
            </div>
          </motion.div>)}
      </div>
    </div>);
};
export default function AdmissionApplyPage() {
    return (<Suspense fallback={<div className="p-16 flex justify-center items-center">
          <div className="loader loader-md"/>
        </div>}>
      <ApplyFlowContent />
    </Suspense>);
}
