'use client';
import React, { useEffect, useState, useContext } from 'react';
import { useSafeHomeRouteParams as useParams } from 'src/component/themes/TenantRouteParamsContext';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { validateImageDimensions } from 'src/lib/imageResizer';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';
export default function CandidateUploadPage() {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const id = params?.id;
    const domain = params?.domain || '';
    const { tenantUrl, getApiEndpoint } = useContext<any>(TenantWebsiteContext);
    const [applicant, setApplicant] = useState<any>(null);
    const [loading, setLoading] = useState<any>(true);
    const [uploading, setUploading] = useState<any>(false);
    const [submitted, setSubmitted] = useState<any>(false);
    const [imagePreview, setImagePreview] = useState<any>('');
    const [signaturePreview, setSignaturePreview] = useState<any>('');
    const uploadEndpoint = getApiEndpoint ? getApiEndpoint('home/admissions/upload') : (domain ? `/api/${domain}/home/admissions/upload` : '/api/home/admissions/upload');
    useEffect(() => {
        if (!id)
            return;
        const fetchApplicant = async () => {
            try {
                const res = await fetch(`${uploadEndpoint}?id=${id}`);
                if (!res.ok) {
                    throw new Error(`Server returned ${res.status}`);
                }
                const data = await res.json();
                if (data.success && data.applicant) {
                    const app = data.applicant;
                    setApplicant(app);
                    if (app.photo_url || app.image)
                        setImagePreview(app.photo_url || app.image);
                    if (app.signature_url || app.signature)
                        setSignaturePreview(app.signature_url || app.signature);
                    if ((app.photo_url || app.image) && (app.signature_url || app.signature)) {
                        setSubmitted(true);
                    }
                }
                else {
                    toast.error(data.error || 'Applicant record not found.');
                }
            }
            catch (err: any) {
                console.error('Error fetching applicant:', err);
                toast.error('Failed to load applicant details.');
            }
            finally {
                setLoading(false);
            }
        };
        fetchApplicant();
    }, [id, uploadEndpoint]);
    const handlePhotoChange = async (e: any) => {
        const file = e.target.files?.[0];
        if (!file)
            return;
        try {
            const base64Str = await validateImageDimensions(file, 300, 300, 'Candidate Photo');
            setImagePreview(base64Str);
            toast.success('Candidate photo dimensions verified (300x300 px)!');
        }
        catch (err: any) {
            toast.error(err.message);
            e.target.value = '';
        }
    };
    const handleSignatureChange = async (e: any) => {
        const file = e.target.files?.[0];
        if (!file)
            return;
        try {
            const base64Str = await validateImageDimensions(file, 150, 50, 'Candidate Signature');
            setSignaturePreview(base64Str);
            toast.success('Candidate signature dimensions verified (150x50 px)!');
        }
        catch (err: any) {
            toast.error(err.message);
            e.target.value = '';
        }
    };
    const handleSubmit = async (e: any) => {
        e.preventDefault();
        if (!imagePreview) {
            toast.error('Please upload your photo (300x300 px).');
            return;
        }
        if (!signaturePreview) {
            toast.error('Please upload your signature (150x50 px).');
            return;
        }
        setUploading(true);
        try {
            const res = await fetch(uploadEndpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id,
                    photo: imagePreview,
                    signature: signaturePreview
                })
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                throw new Error(data.error || 'Failed to upload documents.');
            }
            toast.success('Documents uploaded and application confirmed!');
            setSubmitted(true);
        }
        catch (err: any) {
            toast.error(err.message || 'Upload failed.');
        }
        finally {
            setUploading(false);
        }
    };
    if (loading) {
        return (<div className="w-full min-h-[50vh] flex flex-col items-center justify-center p-6 space-y-2 text-fg-subtle">
        <div className="text-xs font-mono">{t("Loading applicant details...")}</div>
      </div>);
    }
    if (!applicant) {
        return (<div className="w-full min-h-[calc(100vh-120px)] bg-bg-subtle bg-surface text-fg py-10 px-4 sm:px-6 lg:px-8">
        <div className="w-full max-w-2xl mx-auto bg-surface border border-border rounded-2xl p-8 sm:p-10 text-center space-y-3">

          <h3 className="font-serif text-xl sm:text-2xl font-normal text-fg mt-2">
            {t("Applicant Record Not Found")}</h3>
          <p className="text-xs sm:text-sm text-fg-subtle max-w-md mx-auto leading-relaxed">
            {t("The requested application ID does not correspond to any active intake record.")}</p>
          <div className="pt-3">
            <Link href="/admission" className="px-5 py-2.5 rounded-xl border border-border text-fg-muted hover:border-primary/50 hover:text-primary font-medium text-xs sm:text-sm transition-all inline-block hover:-translate-y-0.5">
              {"← "}{t("Return to Admission Portal")}</Link>
          </div>
        </div>
      </div>);
    }
    if (applicant.payment_status !== 'paid') {
        return (<div className="w-full min-h-[calc(100vh-120px)] bg-bg-subtle bg-surface text-fg py-10 px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="w-full max-w-2xl mx-auto bg-surface border border-border rounded-2xl p-8 sm:p-10 space-y-5 text-center">
          <div>

            <h2 className="font-serif text-2xl sm:text-3xl font-normal text-fg mt-3 tracking-tight">
              {t("Application Fee Clearance Required")}</h2>
            <p className="text-xs sm:text-sm text-fg-subtle mt-1 max-w-md mx-auto leading-relaxed">
              {t("Candidate photo and signature upload is unlocked strictly after application fee clearance. Current Status")}{":"}{' '}<span className="font-mono font-semibold text-secondary uppercase">{applicant.payment_status}</span>.
            </p>
          </div>

          <div className="max-w-xl mx-auto bg-bg-subtle dark:bg-surface-muted rounded-2xl border border-border p-5 text-xs sm:text-sm text-left space-y-2">
            <div className="flex justify-between">
              <span className="text-fg-subtle">{t("Candidate")}{":"}</span>
              <span className="font-semibold text-fg">{applicant.applicant_name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-fg-subtle">{t("Application Tracking")}{":"}</span>
              <span className="font-mono font-semibold text-primary">{applicant.application_no}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-fg-subtle">{t("Circular")}{":"}</span>
              <span className="font-semibold text-fg">{applicant.circular_title}</span>
            </div>
          </div>

          <div className="pt-2">
            <Link href={`/pay/admission-fees/${applicant.id}`} className="px-6 py-2.5 rounded-xl bg-primary hover:bg-primary-dark text-light font-medium text-xs sm:text-sm hover:shadow-primary/20 hover:-translate-y-0.5 transition-all inline-block">
              {t("Go to Payment Gateway")}{" →"}</Link>
          </div>
        </div>
      </div>);
    }
    if (submitted) {
        return (<div className="w-full min-h-[calc(100vh-120px)] bg-bg-subtle bg-surface text-fg py-10 px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="w-full max-w-3xl mx-auto bg-surface border border-border rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-4">
            <div>
              <div className="flex items-center gap-2 mb-1.5">

                <span className="text-xs font-mono font-semibold text-fg-subtle">
                  #{applicant.application_no}
                </span>
              </div>
              <h2 className="font-serif text-2xl sm:text-3xl font-normal text-fg">
                {t("Application & Admit Card Slip")}</h2>
            </div>
            <button type="button" onClick={() => window.print()} className="px-4 py-2 rounded-xl border border-border text-fg-muted hover:border-primary/50 hover:text-primary font-medium text-xs transition-all cursor-pointer self-start sm:self-auto hover:-translate-y-0.5">
              {t("Print Admit Slip")}</button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 p-5 rounded-2xl bg-bg-subtle dark:bg-surface-muted border border-border text-xs">
            <div className="flex flex-col items-center justify-center p-3 border border-border rounded-xl bg-surface">
              {imagePreview ? (<img src={imagePreview} alt="Candidate" className="w-24 h-24 object-cover rounded-lg border border-border"/>) : (<div className="w-24 h-24 bg-surface-muted bg-surface-hover rounded-lg flex items-center justify-center text-fg-subtle">{t("Photo")}</div>)}
              <span className="text-[10px] text-fg-subtle mt-1.5 font-mono">{t("300 × 300 px")}</span>
            </div>

            <div className="md:col-span-2 space-y-2.5">
              <div>
                <span className="text-[10px] uppercase font-semibold text-fg-subtle block mb-0.5">{t("Candidate Name")}</span>
                <div className="font-semibold text-fg text-sm">{applicant.applicant_name}</div>
              </div>
              <div>
                <span className="text-[10px] uppercase font-semibold text-fg-subtle block mb-0.5">{t("Circular Applied")}</span>
                <div className="text-fg-muted">{applicant.circular_title}</div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-[10px] uppercase font-semibold text-fg-subtle block mb-0.5">{t("Roll No")}</span>
                  <div className="font-mono font-semibold text-primary">{applicant.roll_no || 'Assigned on Schedule'}</div>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-semibold text-fg-subtle block mb-0.5">{t("Fee Status")}</span>
                  <div className="font-mono font-semibold text-primary uppercase">{t("Paid")}</div>
                </div>
              </div>
            </div>

            <div className="flex flex-col items-center justify-center p-3 border border-border rounded-xl bg-surface">
              {signaturePreview ? (<img src={signaturePreview} alt="Signature" className="w-28 h-10 object-contain"/>) : (<div className="w-28 h-10 bg-surface-muted bg-surface-hover rounded flex items-center justify-center text-fg-subtle">{t("Signature")}</div>)}
              <span className="text-[10px] text-fg-subtle mt-1.5 font-mono">{t("Candidate Signature")}</span>
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-border text-xs">
            <Link href="/admission" className="text-fg-subtle hover:text-fg font-medium">
              {"← "}{t("Return to Admission Portal")}</Link>
            <Link href={tenantUrl ? tenantUrl('/admission/results') : '/admission/results'} className="text-primary hover:underline font-medium">
              {t("Check Merit Rankings")}{" →"}</Link>
          </div>
        </div>
      </div>);
    }
    return (<div className="w-full min-h-[calc(100vh-120px)] bg-bg-subtle bg-surface text-fg py-10 px-4 sm:px-6 lg:px-8 space-y-6">
      <div className="w-full max-w-3xl mx-auto bg-surface border border-border rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border pb-5">
          <div>
            <div className="flex items-center gap-2 mb-1.5">

              <span className="text-xs font-mono font-semibold text-fg-subtle">
                {t("Tracking")}{":"}{' '}{applicant.application_no}
              </span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-normal text-fg">
              {t("Candidate Photo & Signature Verification")}</h1>
            <p className="text-xs sm:text-sm text-fg-subtle mt-1">
              {t("Candidate")}{":"}{' '}<strong className="font-medium text-fg">{applicant.applicant_name}</strong> {"| "}{t("Circular")}{":"}{' '}{applicant.circular_title}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 pt-1">
          <div className="p-5 bg-bg-subtle dark:bg-surface-muted rounded-2xl border border-border space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-fg">
                Candidate Photograph (Strictly 300 × 300 Pixels)
              </span>
              <span className="text-[10px] font-mono text-primary font-bold">{t("Square 1:1")}</span>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-5">
              <div className="w-24 h-24 rounded-xl border border-dashed border-border flex items-center justify-center overflow-hidden bg-surface">
                {imagePreview ? (<img src={imagePreview} alt="300x300 Preview" className="w-full h-full object-cover"/>) : (<span className="text-[10px] text-fg-subtle">{t("Photo 1:1")}</span>)}
              </div>

              <div className="flex-1 space-y-1.5">
                <input type="file" accept="image/png, image/jpeg, image/jpg" onChange={handlePhotoChange} className="w-full text-xs text-fg-muted file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-medium file:bg-primary/10 file:text-primary hover:file:bg-primary/20 cursor-pointer"/>
                <p className="text-xs text-fg-subtle leading-relaxed">
                  {t("Front-facing studio portrait. System validates exact 300px width and 300px height.")}</p>
              </div>
            </div>
          </div>

          <div className="p-5 bg-bg-subtle dark:bg-surface-muted rounded-2xl border border-border space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-fg">
                Candidate Signature (Strictly 150 × 50 Pixels)
              </span>
              <span className="text-[10px] font-mono text-primary font-bold">{t("Aspect 3:1")}</span>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-5">
              <div className="w-32 h-14 rounded-xl border border-dashed border-border flex items-center justify-center overflow-hidden bg-surface p-1">
                {signaturePreview ? (<img src={signaturePreview} alt="150x50 Signature Preview" className="w-full h-full object-contain"/>) : (<span className="text-[10px] text-fg-subtle italic">{t("Signature")}</span>)}
              </div>

              <div className="flex-1 space-y-1.5">
                <input type="file" accept="image/png, image/jpeg, image/jpg" onChange={handleSignatureChange} className="w-full text-xs text-fg-muted file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-medium file:bg-primary/10 file:text-primary hover:file:bg-primary/20 cursor-pointer"/>
                <p className="text-xs text-fg-subtle leading-relaxed">
                  {t("Sign on plain white paper and crop to exactly 150px width and 50px height.")}</p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
            <Link href="/admission" className="px-4 py-2 border border-border text-fg-muted rounded-xl font-medium text-xs hover:border-primary/50 hover:text-primary transition-all">
              {t("Cancel")}</Link>
            <button type="submit" disabled={uploading} className="px-6 py-2.5 bg-primary hover:bg-primary-dark text-light font-medium text-xs rounded-xl hover:shadow-primary/20 hover:-translate-y-0.5 transition-all cursor-pointer disabled:opacity-50">
              {uploading ? 'Verifying & Uploading...' : 'Finalize & Confirm Application'}
            </button>
          </div>
        </form>
      </div>
    </div>);
}
