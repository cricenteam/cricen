'use client';
import { useState, useEffect } from 'react';
import { useCreator } from '../layout';
import useTranslation from 'next-translate/useTranslation';
import { creatorFetch } from 'src/app/(creator)/creator/api';

export default function CreatorProfilePage() {
  const { t } = useTranslation('common');
  const { creator, creatorId, refetch } = useCreator();
  const [name, setName] = useState<any>('');
  const [email, setEmail] = useState<any>('');
  const [phone, setPhone] = useState<any>('');
  const [country, setCountry] = useState<any>('');
  const [city, setCity] = useState<any>('');
  const [address, setAddress] = useState<any>('');
  const [otpRequired, setOtpRequired] = useState<any>(false);
  const [otpCode, setOtpCode] = useState<any>('');
  const [saving, setSaving] = useState<any>(false);
  const [msg, setMsg] = useState<any>('');
  const [err, setErr] = useState<any>('');

  useEffect(() => {
    if (creator) {
      setName(creator.name || '');
      setEmail(creator.email || '');
      setPhone(creator.phone || '');
      setCountry(creator.country || '');
      setCity(creator.city || '');
      setAddress(creator.address || '');
    }
  }, [creator]);

  const handleSave = async (e: any) => {
    e.preventDefault();
    setSaving(true);
    setMsg('');
    setErr('');
    try {
      const { data: json } = await creatorFetch('', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          action: 'update_profile',
          creatorId: Number(creatorId),
          name: name.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim(),
          country: country.trim(),
          city: city.trim(),
          address: address.trim(),
          otpCode: otpRequired ? otpCode.trim() : undefined,
        }),
      });
      if (json?.otpRequired) {
        setOtpRequired(true);
        setMsg(
          json.message || 'Verification code sent to your email to confirm contact update.'
        );
      } else if (json?.success) {
        setOtpRequired(false);
        setOtpCode('');
        setMsg(json.message || 'Profile updated successfully.');
        if (refetch) await refetch();
      } else {
        setErr(json?.error || json?.message || 'Failed to update profile.');
      }
    } catch {
      setErr('Network error while saving profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full space-y-4 text-xs text-fg">
      <div className="magic-card p-4">
        <h1 className="text-base font-semibold tracking-tight text-fg">
          {t('Creator Profile')}
        </h1>
        <p className="text-fg-muted text-xs mt-0.5">
          {t('Manage your account contact information and creator details.')}
        </p>
      </div>

      {msg && (
        <div className="p-3 rounded-lg bg-secondary-soft border border-secondary-border text-secondary font-medium">
          {msg}
        </div>
      )}
      {err && (
        <div className="p-3 rounded-lg bg-primary-soft border border-primary-border text-primary font-medium">
          {err}
        </div>
      )}

      <div className="magic-card p-4 sm:p-5">
        <form onSubmit={handleSave} className="space-y-3.5">
          <div>
            <label className="block text-[11px] font-medium text-fg-muted mb-1">
              {t('Full Name')}
              {' *'}
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e: any) => setName(e.target.value)}
              className="input-style text-xs"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">
                {t('Email Address')}
                {' *'}
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e: any) => setEmail(e.target.value)}
                className="input-style text-xs font-mono"
              />
              <span className="text-[10px] text-fg-subtle mt-1 block">
                {t('Modifying email requires OTP verification.')}
              </span>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">
                {t('Phone Number')}
                {' *'}
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e: any) => setPhone(e.target.value)}
                className="input-style text-xs font-mono"
              />
              <span className="text-[10px] text-fg-subtle mt-1 block">
                {t('Modifying phone number requires OTP verification.')}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">
                {t('Country')}
              </label>
              <input
                type="text"
                value={country}
                onChange={(e: any) => setCountry(e.target.value)}
                className="input-style text-xs"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">
                {t('City')}
              </label>
              <input
                type="text"
                value={city}
                onChange={(e: any) => setCity(e.target.value)}
                className="input-style text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-fg-muted mb-1">
              {t('Address')}
            </label>
            <textarea
              rows={2}
              value={address}
              onChange={(e: any) => setAddress(e.target.value)}
              className="input-style text-xs"
            />
          </div>

          {otpRequired ? (
            <div className="p-4 rounded-xl border border-primary-border bg-primary-soft text-fg space-y-2.5">
              <p className="font-semibold text-xs text-primary">
                {t('Security Verification Code Required')}
              </p>
              <p className="text-[11px] text-fg-muted">
                {t(
                  'A 6-digit verification code has been dispatched to your email address to confirm updating your contact email or phone number.'
                )}
              </p>
              <div>
                <label className="block text-[11px] font-medium text-fg-muted mb-1">
                  {t('Enter 6-Digit OTP Code')}
                  {' *'}
                </label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={otpCode}
                  onChange={(e: any) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                  className="input-style text-center text-base tracking-widest font-mono font-medium"
                />
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  disabled={saving || otpCode.length < 6}
                  className="magic-btn-primary px-3.5 py-1.5 text-xs cursor-pointer disabled:opacity-50"
                >
                  {saving ? 'Verifying...' : 'Verify OTP & Save Profile'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOtpRequired(false);
                    setOtpCode('');
                  }}
                  className="magic-btn-secondary px-3 py-1.5 text-xs cursor-pointer"
                >
                  {t('Cancel')}
                </button>
              </div>
            </div>
          ) : (
            <div className="pt-3 flex items-center justify-end border-t border-border">
              <button
                type="submit"
                disabled={saving}
                className="magic-btn-primary px-4 py-1.5 text-xs cursor-pointer disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Profile'}
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
