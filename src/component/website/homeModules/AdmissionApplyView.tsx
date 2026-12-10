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
const ApplyFlowContent = () => {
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
    const [simSession, setSimSession] = useState<any>(null);
    const [checkoutError, setCheckoutError] = useState<string>('');
    const [submittingForm, setSubmittingForm] = useState<any>(false);
    const [clearingPayment, setClearingPayment] = useState<any>(false);
    const [paymentTxnId, setPaymentTxnId] = useState<any>('');
    const [photoPreview, setPhotoPreview] = useState<any>('');
    const [signaturePreview, setSignaturePreview] = useState<any>('');
    const [uploadingMedia, setUploadingMedia] = useState<any>(false);
    useEffect(() => {
        const loadCirculars = async () => {
            setLoading(true);
            try {
                const endpoint = getApiEndpoint ? getApiEndpoint('admissions/apply') : '/api/admissions/apply';
                const res = await fetch(endpoint);
                if (!res.ok)
                    throw new Error(`Server returned ${res.status}`);
                const data = await res.json();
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
                        ? getApiEndpoint(`pay/admission-fees/${activeApplicant.id}`)
                        : `/api/pay/admission-fees/${activeApplicant.id}`;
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
            const postEndpoint = getApiEndpoint ? getApiEndpoint('admissions/apply') : '/api/admissions/apply';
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
                toast.success('Application profile recorded! Please proceed with payment.');
                setServerValidationErrors([]);
                setActiveApplicant({
                    ...data.applicant,
                    id: data.applicant.id || data.applicant_id,
                    fee_amount: data.fee_amount || selectedCircular.fee_amount,
                    fee_currency: data.fee_currency || selectedCircular.fee_currency || 'BDT',
                    circular_title: selectedCircular.title,
                    class_name: selectedCircular.class_name,
                    selection_method: selectedCircular.selection_method
                });
                setCurrentStep('payment');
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
            const payEndpoint = getApiEndpoint ? getApiEndpoint('admissions/pay') : '/api/admissions/pay';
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
            const uploadEndpoint = getApiEndpoint ? getApiEndpoint('admissions/upload') : '/api/admissions/upload';
            const res = await fetch(uploadEndpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    applicant_id: activeApplicant.id,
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
    return (<div className="w-full min-h-[calc(100vh-120px)] bg-slate-50 dark:bg-slate-950 py-10 px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-4xl mx-auto space-y-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-xs">
          <div className="grid grid-cols-4 gap-2 text-center text-xs">
            <div className={`p-2 rounded-xl transition ${currentStep === 'form' ? 'bg-primary/10 text-primary font-bold border border-primary/25' : 'text-slate-400'}`}>
              <span className="block text-[10px] uppercase tracking-wider">Step 1</span>
              <span>Profile Info</span>
            </div>
            <div className={`p-2 rounded-xl transition ${currentStep === 'payment' ? 'bg-primary/10 text-primary font-bold border border-primary/25' : 'text-slate-400'}`}>
              <span className="block text-[10px] uppercase tracking-wider">Step 2</span>
              <span>Fee Payment</span>
            </div>
            <div className={`p-2 rounded-xl transition ${currentStep === 'upload' ? 'bg-secondary/10 text-secondary font-bold border border-secondary/25' : 'text-slate-400'}`}>
              <span className="block text-[10px] uppercase tracking-wider">Step 3</span>
              <span>Photo &amp; Signature</span>
            </div>
            <div className={`p-2 rounded-xl transition ${currentStep === 'completed' ? 'bg-primary/15 text-primary font-bold border border-primary/30' : 'text-slate-400'}`}>
              <span className="block text-[10px] uppercase tracking-wider">Step 4</span>
              <span>Summary Slip</span>
            </div>
          </div>
        </div>

        {currentStep === 'form' && selectedCircular && (<motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-xs space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800 pb-5">
              <div className="space-y-1.5">
                <span className="text-xs uppercase tracking-[0.25em] font-semibold text-primary bg-primary/10 border border-primary/20 px-3 py-1 rounded-full inline-block">
                  Intake Session: {selectedCircular.session_name || 'Academic'}
                </span>
                <h1 className="font-serif text-2xl sm:text-3xl font-normal text-slate-900 dark:text-white">
                  {selectedCircular.title}
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  Target Class: <strong>{selectedCircular.class_name}</strong> | Selection: <strong className="uppercase">{selectedCircular.selection_method || 'manual'} Based</strong>
                </p>
              </div>

              <div className="text-left sm:text-right">
                <span className="text-[10px] uppercase font-semibold text-slate-400 block">Admission Fee</span>
                <span className="text-2xl font-bold font-mono text-slate-900 dark:text-white">
                  ৳{parseFloat(selectedCircular.fee_amount || 500).toFixed(2)}
                </span>{' '}
                <span className="text-xs font-semibold text-primary">
                  {selectedCircular.fee_currency || 'BDT'}
                </span>
              </div>
            </div>

            <AdmissionApplyForm circulars={circulars} selectedCircular={selectedCircular} onCircularChange={handleCircularChange} onSubmit={handleFormSubmit} submitting={submittingForm} admissionIdParam={admissionIdParam} onResumeExisting={handleResumeExisting} serverValidationErrors={serverValidationErrors}/>
          </motion.div>)}

        {currentStep === 'payment' && activeApplicant && (<motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-xs space-y-6">
            <div className="text-center space-y-2 border-b border-slate-100 dark:border-slate-800 pb-5">
              <div className="w-12 h-12 bg-primary/15 text-primary rounded-full flex items-center justify-center mx-auto text-xl">
                <FiCreditCard />
              </div>
              <h2 className="font-serif text-2xl font-bold text-slate-900 dark:text-white">
                Application Fee Payment
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Candidate record registered. Complete the application fee payment via our 100% secure payment gateway to unlock photo &amp; signature upload.
              </p>
            </div>

            <div className="bg-slate-50 dark:bg-slate-850 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-3 text-xs">
              <div className="flex justify-between items-center border-b border-slate-200 dark:border-slate-700 pb-2">
                <span className="text-slate-500">Application Tracking:</span>
                <span className="font-mono font-bold text-sm text-primary">{activeApplicant.application_no}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Candidate Name:</span>
                <span className="font-semibold text-slate-900 dark:text-white">{activeApplicant.applicant_name}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Contact Email:</span>
                <span className="font-mono text-slate-700 dark:text-slate-300">{activeApplicant.email}</span>
              </div>
              <div className="flex justify-between items-center border-t border-slate-200 dark:border-slate-700 pt-2">
                <span className="text-slate-500 font-bold">Total Application Fee:</span>
                <span className="font-mono font-bold text-lg text-primary">
                  ৳{parseFloat(activeApplicant.fee_amount || 500).toFixed(2)} {activeApplicant.fee_currency || 'BDT'}
                </span>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-2">
                  Choose Online Payment Gateway:
                </label>
                {availableGateways && availableGateways.length > 0 ? (<div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {availableGateways.map((gw: any) => {
                      const key = `${gw.gateway_type || gw.code}::${gw.id || ''}`;
                      const active = selectedGatewayKey === key;
                      return (<button key={key} type="button" onClick={() => { setSelectedGatewayKey(key); setSimSession(null); setCheckoutError(''); setCheckoutOpen(true); }} className={`p-3 rounded-xl border text-center transition group cursor-pointer ${active ? 'border-primary bg-primary/10 text-primary' : 'border-slate-200 dark:border-slate-700 hover:border-primary/40 text-slate-800 dark:text-slate-200'}`}>
                        <div className="text-xs font-bold capitalize">
                          {gw.label || gw.account_name || gw.gateway_type || gw.code}
                        </div>
                        <span className="text-[10px] text-slate-400 block mt-0.5">{gw.environment || 'sandbox'} &bull; {gw.currency || 'BDT'}</span>
                      </button>);
                    })}
                  </div>) : (<div className="p-4 rounded-xl bg-secondary/10 border border-secondary/30 text-xs font-semibold text-secondary text-center">
                    No gateway found. Contact the counter.
                  </div>)}
              </div>

              {checkoutError && (<div className="p-3 rounded-xl bg-secondary/10 border border-secondary/30 text-secondary text-xs font-medium">{checkoutError}</div>)}

              {simSession ? (<div className="p-4 rounded-xl border border-primary/30 bg-primary/5 space-y-3">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">Sandbox Checkout Initialized ({simSession.accountName || simSession.gateway})</div>
                  <div className="text-[11px] font-mono text-slate-600 dark:text-slate-300">Ref: {simSession.gatewayReference || simSession.invoiceRef} &bull; {simSession.amount} {simSession.currency}</div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" disabled={payingGateway} onClick={async () => {
                        setPayingGateway(true);
                        setCheckoutError('');
                        try {
                            const resolvedDomain = domain || tenantUrl || '';
                            const verifyUrl = resolvedDomain ? `/api/${resolvedDomain}/pay/verify` : '/api/pay/verify';
                            const res = await fetch(verifyUrl, {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ txId: simSession.transactionRecordId, gatewayQuery: { status: 'simulated', tran_id: simSession.invoiceRef } }),
                            });
                            const resJson = await res.json();
                            if (!res.ok || !resJson.success) throw new Error(resJson.error || 'Verification failed.');
                            setCheckoutOpen(false);
                            setSimSession(null);
                            toast.success('Admission fee confirmed and settled! Please upload candidate photo and signature.');
                            setActiveApplicant((prev: any) => ({
                                ...prev,
                                status: 'paid',
                                payment_status: 'paid',
                                transaction_id: resJson.transaction?.gateway_reference || `TXN-ADM-${Date.now()}`
                            }));
                            setCurrentStep('upload');
                        } catch (err: any) {
                            setCheckoutError(err.message || 'Verification failed.');
                            toast.error(err.message || 'Verification failed.');
                        } finally {
                            setPayingGateway(false);
                        }
                    }} className="px-5 py-2.5 bg-primary hover:bg-primary-dark text-white font-bold rounded-xl text-xs cursor-pointer disabled:opacity-50 inline-flex items-center justify-center min-w-[160px]">
                      {payingGateway ? <div className="loader loader-sm loader-white" /> : 'Confirm & Settle Fee'}
                    </button>
                    <button type="button" onClick={() => setSimSession(null)} className="px-4 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer">Cancel</button>
                  </div>
                </div>) : (<div className="pt-2">
                <button type="button" disabled={payingGateway || !availableGateways || availableGateways.length === 0} onClick={async () => {
                    if (!availableGateways || availableGateways.length === 0) {
                        setCheckoutError('No gateway found. Contact the counter.');
                        return;
                    }
                    const chosen = availableGateways.find((g: any) => `${g.gateway_type || g.code}::${g.id || ''}` === selectedGatewayKey) || availableGateways[0];
                    setPayingGateway(true);
                    setCheckoutError('');
                    try {
                        const resolvedDomain = domain || tenantUrl || '';
                        const createUrl = resolvedDomain ? `/api/${resolvedDomain}/pay/create` : '/api/pay/create';
                        const res = await fetch(createUrl, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                purpose: 'admission_fees',
                                invoiceRef: `INV-ADM-${activeApplicant.application_no}`,
                                amount: parseFloat(activeApplicant.fee_amount || 500),
                                currency: activeApplicant.fee_currency || 'BDT',
                                payerName: activeApplicant.applicant_name || 'Applicant',
                                payerEmail: activeApplicant.email || undefined,
                                payerPhone: activeApplicant.phone || undefined,
                                preferredGateway: chosen.gateway_type || chosen.code,
                                gatewayAccountId: chosen.id || undefined,
                            }),
                        });
                        const resJson = await res.json();
                        if (!res.ok || !resJson.success) throw new Error(resJson.error || 'No gateway found. Contact the counter.');
                        if (resJson.checkoutUrl && !resJson.isSimulated) {
                            window.location.href = resJson.checkoutUrl;
                            return;
                        }
                        setSimSession(resJson);
                    } catch (err: any) {
                        setCheckoutError(err.message || 'Payment initiation failed.');
                        toast.error(err.message || 'Payment initiation failed.');
                    } finally {
                        setPayingGateway(false);
                    }
                }} className="w-full py-3.5 bg-primary hover:bg-primary-dark text-white font-bold rounded-xl text-xs shadow-md hover:shadow-lg transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50">
                  {payingGateway ? <div className="loader loader-sm loader-white" /> : <><FiLock className="w-4 h-4"/><span>Pay Application Fee Online (৳{parseFloat(activeApplicant.fee_amount || 500).toFixed(2)}) &rarr;</span></>}
                </button>
                <div className="flex items-center justify-center gap-2 text-[10px] text-slate-400 mt-2">
                  <FiShield className="w-3.5 h-3.5 text-primary"/>
                  <span>256-bit Encrypted Transaction &bull; Direct Merchant Settlement</span>
                </div>
              </div>)}

              <div className="border-t border-slate-100 dark:border-slate-800 pt-4">
                <details className="text-xs text-slate-500 cursor-pointer">
                  <summary className="font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white">
                    Already paid via Bank Slip or Cash Counter? Enter Reference &darr;
                  </summary>
                  <div className="mt-3 space-y-3 pt-2">
                    <input type="text" value={paymentTxnId} onChange={(e: any) => setPaymentTxnId(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono text-slate-900 dark:text-white"/>
                    <button type="button" onClick={() => handlePaymentClearance('online')} disabled={clearingPayment} className="w-full py-2.5 bg-slate-800 hover:bg-slate-900 text-white font-medium rounded-xl text-xs transition disabled:opacity-50">
                      {clearingPayment ? 'Verifying Reference...' : 'Submit Deposit Reference'}
                    </button>
                  </div>
                </details>
              </div>
            </div>
          </motion.div>)}

        {currentStep === 'upload' && activeApplicant && (<motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-xs space-y-6">
            <div className="text-center space-y-2 border-b border-slate-100 dark:border-slate-800 pb-5">
              <div className="w-12 h-12 bg-secondary/15 text-secondary rounded-full flex items-center justify-center mx-auto text-xl">
                <FiUpload />
              </div>
              <h2 className="font-serif text-2xl font-bold text-slate-900 dark:text-white">
                Upload Candidate Photo &amp; Signature
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Payment verified! Please upload your candidate portrait and official signature to finalize your admission and receive your roll number.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="p-5 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-2xl text-center space-y-3 bg-slate-50/50 dark:bg-slate-850/50">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider block">
                  1. Candidate Portrait (300 &times; 300 px) *
                </span>
                <div className="w-32 h-32 mx-auto border-2 border-slate-300 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-800 overflow-hidden flex items-center justify-center">
                  {photoPreview ? (<Image src={photoPreview} alt="Photo Preview" width={128} height={128} className="w-full h-full object-cover"/>) : (<span className="text-[10px] text-slate-400">Square Photo</span>)}
                </div>
                <label className="inline-block px-4 py-2 bg-primary hover:bg-primary-dark text-white rounded-xl text-xs font-semibold cursor-pointer transition shadow-xs">
                  <span>Choose Photo</span>
                  <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden"/>
                </label>
                <p className="text-[10px] text-slate-400">Supported: JPG, PNG. Strict 300x300 px.</p>
              </div>

              <div className="p-5 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-2xl text-center space-y-3 bg-slate-50/50 dark:bg-slate-850/50">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider block">
                  2. Official Signature (150 &times; 50 px) *
                </span>
                <div className="w-44 h-16 mx-auto border-2 border-slate-300 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-800 overflow-hidden flex items-center justify-center">
                  {signaturePreview ? (<Image src={signaturePreview} alt="Signature Preview" width={176} height={64} className="w-full h-full object-contain"/>) : (<span className="text-[10px] text-slate-400">150x50 Signature</span>)}
                </div>
                <label className="inline-block px-4 py-2 bg-primary hover:bg-primary-dark text-white rounded-xl text-xs font-semibold cursor-pointer transition shadow-xs">
                  <span>Choose Signature</span>
                  <input type="file" accept="image/*" onChange={handleSignatureUpload} className="hidden"/>
                </label>
                <p className="text-[10px] text-slate-400">Supported: JPG, PNG. Strict 150x50 px.</p>
              </div>
            </div>

            <div className="pt-2">
              <button type="button" onClick={handleCompleteUpload} disabled={uploadingMedia || !photoPreview || !signaturePreview} className="w-full py-3.5 bg-primary hover:bg-primary-dark text-white font-bold rounded-xl text-xs shadow-xs transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50">
                {uploadingMedia ? (<div className="loader loader-sm loader-white"/>) : (<>
                    <FiCheckCircle className="w-4 h-4"/>
                    <span>Save &amp; Complete Application &rarr;</span>
                  </>)}
              </button>
            </div>
          </motion.div>)}

        {currentStep === 'completed' && activeApplicant && (<motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="space-y-6">
            <div className="print:hidden flex flex-wrap items-center justify-between gap-3 bg-primary/10 border border-primary/25 rounded-2xl p-4">
              <div className="flex items-center gap-2.5 text-xs font-bold text-primary">
                <FiCheckCircle className="text-primary w-5 h-5"/>
                <span>Application Submitted Successfully &bull; Status: COMPLETED</span>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => window.print()} className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold shadow-xs transition flex items-center gap-1.5 cursor-pointer">
                  <FiPrinter className="w-3.5 h-3.5"/> Print Slip
                </button>
                {activeApplicant.selection_method === 'exam' && (<Link href={`/admission/admit-card?query=${encodeURIComponent(activeApplicant.application_no)}`} className="px-4 py-2 bg-secondary hover:bg-secondary-dark text-white rounded-xl text-xs font-semibold shadow-xs transition flex items-center gap-1.5">
                    <FiFileText className="w-3.5 h-3.5"/> Download Admit Card
                  </Link>)}
                <Link href="/admission/results" className="px-4 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-semibold shadow-xs hover:bg-slate-50 transition flex items-center gap-1.5">
                  <FiAward className="w-3.5 h-3.5"/> View Results
                </Link>
              </div>
            </div>

            <div className="bg-white text-slate-900 border-2 border-slate-900 rounded-2xl p-8 shadow-xs space-y-6 print:border-none print:shadow-none print:p-0">
              <div className="flex items-center justify-between border-b-2 border-slate-900 pb-4">
                <div>
                  <span className="text-xs uppercase tracking-widest font-bold text-slate-500 block">
                    Official Admission Confirmation Slip
                  </span>
                  <h2 className="text-xl font-bold uppercase tracking-tight text-slate-900 mt-1">
                    {activeApplicant.circular_title || selectedCircular?.title || 'Academic Admission'}
                  </h2>
                  <p className="text-xs text-slate-600">
                    Class: {activeApplicant.class_name || selectedCircular?.class_name || 'General'} &bull; Status: COMPLETED
                  </p>
                </div>
                <div className="text-right">
                  <span className="inline-block px-3 py-1 bg-primary text-white text-[11px] font-bold uppercase rounded">
                    PAID &amp; COMPLETED
                  </span>
                  <p className="text-[10px] text-slate-500 font-mono mt-1">
                    {new Date().toLocaleDateString()}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-12 gap-4 items-start">
                <div className="col-span-8 space-y-2.5 text-xs">
                  <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3 rounded-lg border border-slate-200">
                    <div>
                      <span className="text-[10px] text-slate-500 uppercase font-bold block">Application Tracking No</span>
                      <span className="font-mono font-bold text-base text-primary">{activeApplicant.application_no}</span>
                    </div>
                    {activeApplicant.exam_roll && (<div>
                        <span className="text-[10px] text-slate-500 uppercase font-bold block">Assigned Exam Roll</span>
                        <span className="font-mono font-bold text-base text-secondary">{activeApplicant.exam_roll}</span>
                      </div>)}
                  </div>

                  <table className="w-full text-xs text-left">
                    <tbody className="divide-y divide-slate-100">
                      <tr>
                        <td className="py-1 font-bold text-slate-500 w-32">Candidate:</td>
                        <td className="py-1 font-semibold text-slate-900 uppercase">{activeApplicant.applicant_name}</td>
                      </tr>
                      <tr>
                        <td className="py-1 font-bold text-slate-500">Email:</td>
                        <td className="py-1 font-mono text-slate-800">{activeApplicant.email}</td>
                      </tr>
                      <tr>
                        <td className="py-1 font-bold text-slate-500">Contact Phone:</td>
                        <td className="py-1 font-mono text-slate-800">{activeApplicant.phone}</td>
                      </tr>
                      <tr>
                        <td className="py-1 font-bold text-slate-500">Fee Payment:</td>
                        <td className="py-1 font-bold text-primary">
                          ৳{parseFloat(activeApplicant.fee_amount || 500).toFixed(2)} {activeApplicant.fee_currency || 'BDT'} (PAID)
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="col-span-4 flex flex-col items-center gap-2">
                  <div className="w-24 h-24 border border-slate-300 rounded bg-slate-100 overflow-hidden flex items-center justify-center">
                    {photoPreview ? (<Image src={photoPreview} alt="Photo" width={96} height={96} className="w-full h-full object-cover"/>) : (<span className="text-[9px] text-slate-400">Photo</span>)}
                  </div>
                  <div className="w-28 h-8 border border-slate-300 rounded bg-slate-50 overflow-hidden flex items-center justify-center">
                    {signaturePreview ? (<Image src={signaturePreview} alt="Signature" width={112} height={32} className="w-full h-full object-contain"/>) : (<span className="text-[9px] text-slate-400">Signature</span>)}
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-200 pt-3 text-[10px] text-slate-600">
                <span className="font-bold text-slate-800 uppercase block">Intake Notice:</span>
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
