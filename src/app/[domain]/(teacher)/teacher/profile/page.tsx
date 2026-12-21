'use client';
import React, { useEffect, useState } from 'react';
import { FiUser, FiMail, FiPhone, FiMapPin, FiAward, FiBookOpen, FiPlus, FiTrash2, FiEdit2, FiX, FiCamera, FiShield, FiLock, FiGlobe, FiDroplet, FiCalendar, FiStar, FiBriefcase, FiClock, FiSave, FiAtSign } from 'react-icons/fi';
import { toast } from 'react-hot-toast';
import axios from 'axios';
import TiptapEditor from 'src/component/helper/TiptapEditor';
import RichTextDisplay from 'src/component/helper/RichTextDisplay';
import useTranslation from 'next-translate/useTranslation';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const GENDERS = ['Male', 'Female', 'Other'];
const ExperienceForm = ({ initial = {}, onSave, onCancel, loading }: any) => {
  const { t } = useTranslation('common');
    const [form, setForm] = useState<any>({
        title: initial.title || '',
        organization: initial.organization || '',
        start_date: initial.start_date ? initial.start_date.split('T')[0] : '',
        end_date: initial.end_date ? initial.end_date.split('T')[0] : '',
        is_current: initial.is_current || false,
        description: initial.description || '',
    });
    const handleChange = (e: any) => {
        const { name, value, type, checked } = e.target;
        setForm((prev: any) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
    };
    const handleSubmit = (e: any) => {
        e.preventDefault();
        if (!form.title || !form.organization) {
            toast.error('Title and organization are required.');
            return;
        }
        onSave({ ...initial, ...form });
    };
    return (<form onSubmit={handleSubmit} className="bg-surface-muted border border-border rounded-2xl p-4 space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <label className="text-[10px] font-semibold text-fg-subtle uppercase tracking-wider">{t("Job Title")}{" *"}</label>
          <input name="title" value={form.title} onChange={handleChange} required className="input-style text-xs"/>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[10px] font-semibold text-fg-subtle uppercase tracking-wider">{t("Organization")}{" *"}</label>
          <input name="organization" value={form.organization} onChange={handleChange} required className="input-style text-xs"/>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[10px] font-semibold text-fg-subtle uppercase tracking-wider">{t("Start Date")}</label>
          <input type="date" name="start_date" value={form.start_date} onChange={handleChange} className="input-style text-xs"/>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[10px] font-semibold text-fg-subtle uppercase tracking-wider">{t("End Date")}</label>
          <input type="date" name="end_date" value={form.end_date} onChange={handleChange} disabled={form.is_current} className="input-style text-xs disabled:opacity-50"/>
        </div>
      </div>
      <label className="flex items-center gap-2 cursor-pointer">
        <input type="checkbox" name="is_current" checked={form.is_current} onChange={handleChange} className="accent-primary"/>
        <span className="text-xs text-fg-muted font-medium">{t("Currently working here")}</span>
      </label>
      <div className="flex flex-col gap-1">
        <label className="text-[10px] font-semibold text-fg-subtle uppercase tracking-wider">Description (optional)</label>
        <textarea name="description" value={form.description} onChange={handleChange} rows={2} className="input-style text-xs resize-none"/>
      </div>
      <div className="flex gap-2 justify-end">
        <button type="button" onClick={onCancel} className="magic-btn-secondary py-1.5 px-3 text-xs">{t("Cancel")}</button>
        <button type="submit" disabled={loading} className="magic-btn-primary py-1.5 px-3 text-xs disabled:opacity-60">
          {loading ? 'Saving...' : initial.id ? 'Update Experience' : 'Add Experience'}
        </button>
      </div>
    </form>);
};
const ProfilePage = () => {
  const { t } = useTranslation('common');
    const { getApiEndpoint } = useTenantWebsite();
    const [profile, setProfile] = useState<any>(null);
    const [loading, setLoading] = useState<any>(true);
    const [isEditing, setIsEditing] = useState<any>(false);
    const [profileData, setProfileData] = useState<any>({
        name: '', number: '', address: '',
        date_of_birth: '', nationality: '', blood_group: '', gender: '', nid_number: '', bio: ''
    });
    const [passwordForm, setPasswordForm] = useState<any>({ current_password: '', new_password: '', confirm_password: '' });
    const [savingProfile, setSavingProfile] = useState<any>(false);
    const [savingPassword, setSavingPassword] = useState<any>(false);
    const [isTwoFactorEnabled, setIsTwoFactorEnabled] = useState<any>(false);
    const [toggling2FA, setToggling2FA] = useState<any>(false);
    const [qualifications, setQualifications] = useState<any>([]);
    const [showQualForm, setShowQualForm] = useState<any>(false);
    const [qualFormLoading, setQualFormLoading] = useState<any>(false);
    const [editQualId, setEditQualId] = useState<any>(null);
    const [qualFormData, setQualFormData] = useState<any>({ degree: '', institution: '', passing_year: '', result: '' });
    const [experiences, setExperiences] = useState<any>([]);
    const [showExpForm, setShowExpForm] = useState<any>(false);
    const [editingExp, setEditingExp] = useState<any>(null);
    const [expFormLoading, setExpFormLoading] = useState<any>(false);
    const fetchProfile = async () => {
        try {
            const res = await fetch(getApiEndpoint('teacher/me'));
            if (res.ok) {
                const data = await res.json();
                const teacher = (data.payload || data.paylod || data)?.teacher;
                if (teacher) {
                    setProfile(teacher);
                    setProfileData({
                        name: teacher.name || '',
                        number: teacher.number || '',
                        address: teacher.address || '',
                        date_of_birth: teacher.date_of_birth ? String(teacher.date_of_birth).split('T')[0] : '',
                        nationality: teacher.nationality || '',
                        blood_group: teacher.blood_group || '',
                        gender: teacher.gender || '',
                        nid_number: teacher.nid_number || '',
                        bio: teacher.bio || ''
                    });
                    setIsTwoFactorEnabled(Boolean(teacher.is_two_factor_enabled));
                    setExperiences(teacher.experiences || []);
                    fetchQualifications(teacher.id);
                }
            }
        }
        catch (error: any) {
            console.error('Error fetching profile:', error);
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => { fetchProfile(); }, []);
    const fetchQualifications = async (teacherId: any) => {
        try {
            const res = await fetch(getApiEndpoint(`teacher/qualifications?teacher_id=${teacherId}`));
            if (res.ok) {
                const data = await res.json();
                setQualifications(data.paylod.qualifications || []);
            }
        }
        catch (err: any) {
            console.error('Error fetching qualifications:', err);
        }
    };
    const handlePhotoUpload = (e: any) => {
        const file = e.target.files[0];
        if (!file)
            return;
        if (file.size > 5 * 1024 * 1024) {
            toast.error('Image must be < 5MB.');
            return;
        }
        const reader = new FileReader();
        reader.onloadend = async () => {
            const toastId = toast.loading('Uploading picture...');
            try {
                const res = await axios.put(getApiEndpoint('teacher/me'), { image: reader.result });
                toast.dismiss(toastId);
                toast.success('Profile picture updated!');
                const updatedTeacher = res.data?.payload?.teacher || res.data?.paylod?.teacher || res.data?.teacher;
                if (updatedTeacher) setProfile((prev: any) => ({ ...prev, ...updatedTeacher }));
            }
            catch (err: any) {
                toast.dismiss(toastId);
                toast.error('Failed to upload.');
            }
        };
        reader.readAsDataURL(file);
    };
    const handleSaveDetails = async (e: any) => {
        e.preventDefault();
        setSavingProfile(true);
        try {
            const res = await axios.put(getApiEndpoint('teacher/me'), profileData);
            toast.success('Profile updated successfully.');
            const updatedTeacher = res.data?.payload?.teacher || res.data?.paylod?.teacher || res.data?.teacher;
            if (updatedTeacher) setProfile((prev: any) => ({ ...prev, ...updatedTeacher }));
            setIsEditing(false);
        }
        catch (err: any) {
            toast.error(err.response?.data?.error || 'Failed to save.');
        }
        finally {
            setSavingProfile(false);
        }
    };
    const handlePasswordChange = async (e: any) => {
        e.preventDefault();
        if (passwordForm.new_password !== passwordForm.confirm_password) {
            toast.error('Passwords do not match.');
            return;
        }
        if (passwordForm.new_password.length < 6) {
            toast.error('Password must be at least 6 characters.');
            return;
        }
        setSavingPassword(true);
        try {
            await axios.put(getApiEndpoint('teacher/me'), {
                current_password: passwordForm.current_password,
                new_password: passwordForm.new_password
            });
            toast.success('Password updated successfully!');
            setPasswordForm({ current_password: '', new_password: '', confirm_password: '' });
        }
        catch (err: any) {
            toast.error(err.response?.data?.error || 'Failed to update password.');
        }
        finally {
            setSavingPassword(false);
        }
    };
    const handleToggle2FA = async (newValue: any) => {
        setToggling2FA(true);
        try {
            const res = await axios.put(getApiEndpoint('teacher/me'), { is_two_factor_enabled: newValue });
            setIsTwoFactorEnabled(newValue);
            const updatedTeacher = res.data?.payload?.teacher || res.data?.paylod?.teacher || res.data?.teacher;
            if (updatedTeacher) setProfile((prev: any) => ({ ...prev, ...updatedTeacher }));
            toast.success(newValue ? '2FA Enabled!' : '2FA Disabled!');
        }
        catch (err: any) {
            toast.error('Failed to update 2FA status.');
        }
        finally {
            setToggling2FA(false);
        }
    };
    const handleQualSubmit = async (e: any) => {
        e.preventDefault();
        if (!qualFormData.degree.trim() || !qualFormData.institution.trim() || !qualFormData.passing_year) {
            toast.error('Degree, Institution and Passing Year are required.');
            return;
        }
        setQualFormLoading(true);
        try {
            if (editQualId) {
                await axios.put(getApiEndpoint(`teacher/qualifications/${editQualId}`), qualFormData);
                toast.success('Qualification updated.');
                setEditQualId(null);
            }
            else {
                await axios.post(getApiEndpoint('teacher/qualifications'), { teacher_id: profile.id, ...qualFormData });
                toast.success('Qualification added.');
            }
            setQualFormData({ degree: '', institution: '', passing_year: '', result: '' });
            setShowQualForm(false);
            fetchQualifications(profile.id);
        }
        catch (err: any) {
            toast.error(err.response?.data?.error || 'Failed to save.');
        }
        finally {
            setQualFormLoading(false);
        }
    };
    const handleQualDelete = async (id: any) => {
        if (!true)
            return;
        try {
            await axios.delete(getApiEndpoint(`teacher/qualifications/${id}`));
            toast.success('Qualification removed.');
            fetchQualifications(profile.id);
        }
        catch (err: any) {
            toast.error('Failed to remove.');
        }
    };
    const handleExpSave = async (formData: any) => {
        setExpFormLoading(true);
        try {
            if (formData.id) {
                const res = await axios.put(getApiEndpoint('teacher/experiences'), formData);
                setExperiences((prev: any) => prev.map((e: any) => e.id === formData.id ? res.data.paylod.experience : e));
                toast.success('Experience updated.');
            }
            else {
                const res = await axios.post(getApiEndpoint('teacher/experiences'), formData);
                setExperiences((prev: any) => [res.data.paylod.experience, ...prev]);
                toast.success('Experience added.');
            }
            setShowExpForm(false);
            setEditingExp(null);
        }
        catch (err: any) {
            toast.error(err.response?.data?.error || 'Failed to save experience.');
        }
        finally {
            setExpFormLoading(false);
        }
    };
    const handleExpDelete = async (id: any) => {
        if (!true)
            return;
        try {
            await axios.delete(getApiEndpoint(`teacher/experiences?id=${id}`));
            setExperiences((prev: any) => prev.filter((e: any) => e.id !== id));
            toast.success('Experience removed.');
        }
        catch (err: any) {
            toast.error('Failed to remove.');
        }
    };
    const formatDate = (date: any) => {
        if (!date)
            return null;
        return new Date(date).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
    };
    if (loading) {
        return (<div className="w-full py-20 flex justify-center items-center">
        <div className="loader loader-md"/>
      </div>);
    }
    return (<div className="w-full space-y-5 pb-12">

      <div className="magic-card p-5 flex flex-col sm:flex-row items-center gap-5">
        <div className="relative group w-20 h-20 rounded-full overflow-hidden shrink-0 border-2 border-border bg-surface-muted">
          {profile?.image ? (<img src={profile.image} alt={profile.name} className="w-full h-full object-cover"/>) : (<div className="w-full h-full bg-secondary-soft text-secondary flex items-center justify-center text-2xl font-bold">
              {profile?.name ? profile.name.charAt(0).toUpperCase() : 'T'}
            </div>)}
          <label className="absolute inset-0 bg-dark/40 flex items-center justify-center text-light opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer">
            <FiCamera className="text-base"/>
            <input type="file" className="hidden" accept="image/*" onChange={handlePhotoUpload}/>
          </label>
        </div>
        <div className="flex-1 text-center sm:text-left">
          <h2 className="text-base font-semibold tracking-tight text-fg">{profile?.name}</h2>
          {profile?.username && <p className="text-[11px] text-fg-subtle font-mono">@{profile.username}</p>}
          <p className="text-xs text-fg-muted mt-0.5">{profile?.designation || 'Teacher'}</p>
          <div className="flex flex-wrap justify-center sm:justify-start gap-1.5 mt-2">
            <span className="magic-pill-secondary text-[10px]">
              {profile?.is_permanent ? 'Permanent' : 'Contract'}
            </span>
            <span className={isTwoFactorEnabled ? 'magic-pill-secondary text-[10px]' : 'magic-pill text-[10px]'}>
              <FiShield className="inline text-[9px] mr-0.5"/> {isTwoFactorEnabled ? '2FA Active' : '2FA Off'}
            </span>
          </div>
        </div>
        <button onClick={() => setIsEditing(!isEditing)} className="magic-btn-primary py-1.5 px-3 text-xs shrink-0">
          {isEditing ? <><FiX /> Cancel</> : <><FiEdit2 /> Edit Profile</>}
        </button>
      </div>

      {isEditing ? (<form onSubmit={handleSaveDetails} className="magic-card p-5 space-y-4">
          <h3 className="text-xs font-semibold text-fg-subtle uppercase tracking-wider border-b border-border pb-2">{t("Edit Profile Details")}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
                { label: 'Full Name', name: 'name', type: 'text' },
                { label: 'Phone Number', name: 'number', type: 'text' },
                { label: 'Date of Birth', name: 'date_of_birth', type: 'date' },
                { label: 'NID Number', name: 'nid_number', type: 'text' },
                { label: 'Nationality', name: 'nationality', type: 'text' },
            ].map(({ label, name, type }: any) => (<div key={name} className="flex flex-col gap-1">
                <label className="text-[10px] font-semibold text-fg-subtle uppercase tracking-wider">{label}</label>
                <input type={type} name={name} value={profileData[name]} onChange={(e: any) => setProfileData({ ...profileData, [name]: e.target.value })} className="input-style text-xs"/>
              </div>))}
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-semibold text-fg-subtle uppercase tracking-wider">{t("Gender")}</label>
              <select name="gender" value={profileData.gender} onChange={(e: any) => setProfileData({ ...profileData, gender: e.target.value })} className="input-style text-xs">
                <option value="">{t("Select Gender")}</option>
                {GENDERS.map((g: any) => <option key={g} value={g}>{g}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-semibold text-fg-subtle uppercase tracking-wider">{t("Blood Group")}</label>
              <select name="blood_group" value={profileData.blood_group} onChange={(e: any) => setProfileData({ ...profileData, blood_group: e.target.value })} className="input-style text-xs">
                <option value="">{t("Select Blood Group")}</option>
                {BLOOD_GROUPS.map((bg: any) => <option key={bg} value={bg}>{bg}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2 flex flex-col gap-1">
              <label className="text-[10px] font-semibold text-fg-subtle uppercase tracking-wider">{t("Address")}</label>
              <input type="text" name="address" value={profileData.address} onChange={(e: any) => setProfileData({ ...profileData, address: e.target.value })} className="input-style text-xs"/>
            </div>
            <div className="sm:col-span-2 flex flex-col gap-1">
              <label className="text-[10px] font-semibold text-fg-subtle uppercase tracking-wider">{t("Bio")}</label>
              <textarea name="bio" rows={3} value={profileData.bio} onChange={(e: any) => setProfileData({ ...profileData, bio: e.target.value })} className="input-style text-xs resize-none"/>
            </div>
          </div>
          <button type="submit" disabled={savingProfile} className="magic-btn-primary text-xs disabled:opacity-60">
            <FiSave /> {savingProfile ? 'Saving...' : 'Save Profile Changes'}
          </button>
        </form>) : (<div className="magic-card p-5 space-y-3">
          <h3 className="text-xs font-semibold text-fg-subtle uppercase tracking-wider border-b border-border pb-2">{t("Profile Information")}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
                { icon: FiMail, label: 'Email', value: profile?.email },
                { icon: FiPhone, label: 'Phone', value: profile?.number },
                { icon: FiCalendar, label: 'Date of Birth', value: profile?.date_of_birth ? new Date(profile.date_of_birth).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : null },
                { icon: FiUser, label: 'Gender', value: profile?.gender },
                { icon: FiDroplet, label: 'Blood Group', value: profile?.blood_group },
                { icon: FiGlobe, label: 'Nationality', value: profile?.nationality },
                { icon: FiAtSign, label: 'NID Number', value: profile?.nid_number },
                { icon: FiMapPin, label: 'Address', value: profile?.address },
            ].filter((item: any) => item.value).map(({ icon: Icon, label, value }: any) => (<div key={label} className="flex items-start gap-2.5 p-3 bg-surface-muted rounded-lg">
                <Icon className="text-primary text-xs mt-0.5 shrink-0"/>
                <div>
                  <p className="text-[10px] font-semibold text-fg-subtle uppercase tracking-wider">{label}</p>
                  <p className="text-xs font-semibold text-fg mt-0.5 tabular-nums">{value}</p>
                </div>
              </div>))}
            {profile?.bio && (<div className="sm:col-span-2 flex items-start gap-2.5 p-3 bg-surface-muted rounded-lg">
                <FiUser className="text-primary text-xs mt-0.5 shrink-0"/>
                <div>
                  <p className="text-[10px] font-semibold text-fg-subtle uppercase tracking-wider">{t("Bio")}</p>
                  <p className="text-xs text-fg-muted mt-0.5 leading-relaxed">{profile.bio}</p>
                </div>
              </div>)}
          </div>
        </div>)}

      <div className="magic-card p-5 flex items-center justify-between gap-4">
        <div>
          <h3 className="text-xs font-semibold text-fg flex items-center gap-1.5"><FiShield className="text-secondary"/> {t("Two-Factor Authentication")}</h3>
          <p className="text-[11px] text-fg-muted mt-0.5">{isTwoFactorEnabled ? 'Enabled — Your account is protected with 2FA.' : 'Disabled — Enable for extra account security.'}</p>
        </div>
        <button onClick={() => handleToggle2FA(!isTwoFactorEnabled)} disabled={toggling2FA} className={`px-4 py-1.5 text-xs font-semibold rounded-lg border transition-colors disabled:opacity-60 ${isTwoFactorEnabled ? 'bg-primary-soft text-primary border-primary-border hover:bg-primary-soft/80' : 'bg-secondary-soft text-secondary border-secondary-border hover:bg-secondary-soft/80'}`}>
          {toggling2FA ? 'Updating...' : isTwoFactorEnabled ? 'Disable 2FA' : 'Enable 2FA'}
        </button>
      </div>

      <form onSubmit={handlePasswordChange} className="magic-card p-5 space-y-4">
        <h3 className="text-xs font-semibold text-fg-subtle flex items-center gap-1.5 uppercase tracking-wider border-b border-border pb-2"><FiLock className="text-primary"/> {t("Change Password")}</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            { label: 'Current Password', name: 'current_password' },
            { label: 'New Password', name: 'new_password' },
            { label: 'Confirm New Password', name: 'confirm_password' }
        ].map(({ label, name }: any) => (<div key={name} className="flex flex-col gap-1">
              <label className="text-[10px] font-semibold text-fg-subtle uppercase tracking-wider">{label}</label>
              <input type="password" value={passwordForm[name]} onChange={(e: any) => setPasswordForm({ ...passwordForm, [name]: e.target.value })} className="input-style text-xs"/>
            </div>))}
        </div>
        <button type="submit" disabled={savingPassword} className="magic-btn-primary text-xs disabled:opacity-60">
          <FiLock /> {savingPassword ? 'Updating...' : 'Update Password'}
        </button>
      </form>

      <div className="magic-card p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <h3 className="text-xs font-semibold text-fg-subtle uppercase tracking-wider flex items-center gap-1.5 tabular-nums"><FiAward className="text-primary"/> Qualifications ({qualifications.length})</h3>
          <button onClick={() => { setShowQualForm(!showQualForm); setEditQualId(null); setQualFormData({ degree: '', institution: '', passing_year: '', result: '' }); }} className="magic-btn-primary py-1 px-2.5 text-[10px]">
            <FiPlus /> {t("Add")}</button>
        </div>

        {showQualForm && (<form onSubmit={handleQualSubmit} className="bg-surface-muted border border-border rounded-2xl p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { label: 'Degree/Certificate *', name: 'degree' },
                { label: 'Institution *', name: 'institution' },
                { label: 'Passing Year *', name: 'passing_year' },
                { label: 'Result/GPA', name: 'result' }
            ].map(({ label, name }: any) => (<div key={name} className="flex flex-col gap-1">
                  <label className="text-[10px] font-semibold text-fg-subtle uppercase tracking-wider">{label}</label>
                  <input value={qualFormData[name]} onChange={(e: any) => setQualFormData({ ...qualFormData, [name]: e.target.value })} className="input-style text-xs"/>
                </div>))}
            </div>
            <div className="flex gap-2 justify-end">
              <button type="button" onClick={() => { setShowQualForm(false); setEditQualId(null); }} className="magic-btn-secondary py-1.5 px-3 text-xs">{t("Cancel")}</button>
              <button type="submit" disabled={qualFormLoading} className="magic-btn-primary py-1.5 px-3 text-xs disabled:opacity-60">
                {qualFormLoading ? 'Saving...' : editQualId ? 'Update' : 'Add Qualification'}
              </button>
            </div>
          </form>)}

        {qualifications.length === 0 ? (<div className="py-8 text-center text-fg-subtle text-xs italic">{t("No qualifications added yet.")}</div>) : (<div className="space-y-2">
            {qualifications.map((q: any) => (<div key={q.id} className="flex items-center justify-between p-3 bg-surface-muted border border-border rounded-xl hover:bg-surface-hover transition-all">
                <div>
                  <p className="text-xs font-semibold text-fg">{q.degree}</p>
                  <p className="text-[11px] text-fg-muted tabular-nums">{q.institution} · {q.passing_year}{q.result ? ` · ${q.result}` : ''}</p>
                </div>
                <div className="flex gap-1.5">
                  <button onClick={() => { setEditQualId(q.id); setQualFormData({ degree: q.degree, institution: q.institution, passing_year: q.passing_year, result: q.result || '' }); setShowQualForm(true); }} className="p-1.5 text-fg-subtle hover:text-primary hover:bg-primary-soft rounded-lg transition-colors"><FiEdit2 className="text-xs"/></button>
                  <button onClick={() => handleQualDelete(q.id)} className="p-1.5 text-fg-subtle hover:text-primary hover:bg-primary-soft rounded-lg transition-colors"><FiTrash2 className="text-xs"/></button>
                </div>
              </div>))}
          </div>)}
      </div>

      <div className="magic-card p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <h3 className="text-xs font-semibold text-fg-subtle uppercase tracking-wider flex items-center gap-1.5 tabular-nums"><FiStar className="text-primary"/> Work Experience ({experiences.length})</h3>
          <button onClick={() => { setShowExpForm(!showExpForm); setEditingExp(null); }} className="magic-btn-primary py-1 px-2.5 text-[10px]">
            <FiPlus /> {t("Add")}</button>
        </div>

        {showExpForm && !editingExp && (<ExperienceForm onSave={handleExpSave} onCancel={() => setShowExpForm(false)} loading={expFormLoading}/>)}

        {experiences.length === 0 ? (<div className="py-8 text-center text-fg-subtle text-xs italic">{t("No experience entries added yet.")}</div>) : (<div className="space-y-2">
            {experiences.map((exp: any) => (<div key={exp.id}>
                {editingExp?.id === exp.id ? (<ExperienceForm initial={exp} onSave={handleExpSave} onCancel={() => setEditingExp(null)} loading={expFormLoading}/>) : (<div className="flex items-start justify-between p-3 bg-surface-muted border border-border rounded-xl hover:bg-surface-hover transition-all gap-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-semibold text-fg">{exp.title}</p>
                        {exp.is_current && <span className="magic-pill-secondary text-[9px]">{t("Current")}</span>}
                      </div>
                      <p className="text-[11px] text-fg-muted flex items-center gap-1 mt-0.5"><FiBriefcase className="text-[10px]"/> {exp.organization}</p>
                      <p className="text-[10px] text-fg-subtle flex items-center gap-1 mt-0.5 tabular-nums">
                        <FiClock className="text-[10px]"/> {formatDate(exp.start_date)} – {exp.is_current ? 'Present' : formatDate(exp.end_date)}
                      </p>
                      {exp.description && <p className="text-[10px] text-fg-muted mt-1 leading-relaxed">{exp.description}</p>}
                    </div>
                    <div className="flex gap-1.5 shrink-0">
                      <button onClick={() => { setEditingExp(exp); setShowExpForm(false); }} className="p-1.5 text-fg-subtle hover:text-primary hover:bg-primary-soft rounded-lg transition-colors"><FiEdit2 className="text-xs"/></button>
                      <button onClick={() => handleExpDelete(exp.id)} className="p-1.5 text-fg-subtle hover:text-primary hover:bg-primary-soft rounded-lg transition-colors"><FiTrash2 className="text-xs"/></button>
                    </div>
                  </div>)}
              </div>))}
          </div>)}
      </div>

    </div>);
};
export default ProfilePage;
