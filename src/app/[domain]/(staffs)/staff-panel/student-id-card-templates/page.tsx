'use client';
import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import StudentFilterBar from 'src/component/staff/StudentFilterBar';
import DocumentTemplateRenderer from 'src/component/templates/DocumentTemplateRenderer';
import { FiCheck, FiSave, FiLayers, FiCreditCard, FiArrowRight, FiCheckCircle, FiEye, FiZoomIn, FiZoomOut, FiPlus, FiEdit3, FiCopy, FiTrash2 } from 'react-icons/fi';
export default function StudentIdCardTemplatesPage() {
    const { website, getApiEndpoint } = useTenantWebsite();
    const router = useRouter();
    const [systemTemplates, setSystemTemplates] = useState<any>([]);
    const [websiteTemplates, setWebsiteTemplates] = useState<any>([]);
    const [activeTemplate, setActiveTemplate] = useState<any>(null);
    const [selectedSource, setSelectedSource] = useState<'website' | 'system'>('website');
    const [selectedTemplateId, setSelectedTemplateId] = useState<any>(null);
    const [templatesLoading, setTemplatesLoading] = useState<any>(true);
    const [activating, setActivating] = useState<any>(false);
    const [extractingId, setExtractingId] = useState<any>(null);
    const [showCreateForm, setShowCreateForm] = useState<any>(false);
    const [customName, setCustomName] = useState<any>('');
    const [customDesc, setCustomDesc] = useState<any>('');
    const [creating, setCreating] = useState<any>(false);
    const [orientationFilter, setOrientationFilter] = useState<any>('all');
    const [previewSide, setPreviewSide] = useState<any>('both');
    const [previewScale, setPreviewScale] = useState<any>(1);
    const [classAssignments, setClassAssignments] = useState<any>([]);
    const [savingClasses, setSavingClasses] = useState<any>(false);
    const [bulkClassTemplateId, setBulkClassTemplateId] = useState<any>('default');
    const [hasFiltered, setHasFiltered] = useState<any>(false);
    const [filterInfo, setFilterInfo] = useState<any>(null);
    const [loading, setLoading] = useState<any>(false);
    const [students, setStudents] = useState<any>([]);
    const loadTemplates = async () => {
        setTemplatesLoading(true);
        try {
            const res = await fetch(getApiEndpoint('staff/panel/templates?category=student_id_card'), { cache: 'no-store' });
            const data = await res.json();
            if (res.ok && data.success) {
                const sysList = data.system_templates || [];
                const webList = data.website_templates || [];
                setSystemTemplates(sysList);
                setWebsiteTemplates(webList);
                setActiveTemplate(data.active_template || null);
                setClassAssignments(data.class_assignments || []);
                if (webList.length > 0) {
                    const defWeb = webList.find((w: any) => w.is_default) || webList[0];
                    setSelectedSource('website');
                    setSelectedTemplateId(defWeb.id);
                }
                else if (data.active_template?.system_template_id) {
                    setSelectedSource('system');
                    setSelectedTemplateId(data.active_template.system_template_id);
                }
                else if (sysList[0]) {
                    setSelectedSource('system');
                    setSelectedTemplateId(sysList[0].id);
                }
            }
            else {
                toast.error(data.error || 'Failed to fetch templates');
            }
        }
        catch {
            toast.error('Network error loading templates');
        }
        finally {
            setTemplatesLoading(false);
        }
    };
    useEffect(() => {
        loadTemplates();
    }, []);
    const handleClassAssignmentChange = (classId: any, systemTemplateId: any) => {
        setClassAssignments((prev: any) => prev.map((c: any) => c.class_id === classId
            ? {
                ...c,
                system_template_id: systemTemplateId === 'default' ? null : Number(systemTemplateId),
            }
            : c));
    };
    const handleBulkApplyToAll = () => {
        setClassAssignments((prev: any) => prev.map((c: any) => ({
            ...c,
            system_template_id: bulkClassTemplateId === 'default' ? null : Number(bulkClassTemplateId),
        })));
        toast.success('Applied to all classes in editor. Click "Save Class Assignments" to persist.');
    };
    const handleSaveClassAssignments = async () => {
        setSavingClasses(true);
        try {
            const assignments = classAssignments.map((c: any) => ({
                class_id: c.class_id,
                system_template_id: c.system_template_id,
            }));
            const res = await fetch(getApiEndpoint('staff/panel/templates'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'assign_classes',
                    category: 'student_id_card',
                    class_assignments: assignments,
                }),
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success(data.message || 'Class-specific templates saved successfully!');
                loadTemplates();
            }
            else {
                toast.error(data.error || 'Failed to save class assignments');
            }
        }
        catch {
            toast.error('Error saving class template assignments');
        }
        finally {
            setSavingClasses(false);
        }
    };
    const handleActivateDefaultTemplate = async (templateId: any) => {
        setActivating(true);
        try {
            const res = await fetch(getApiEndpoint('staff/panel/templates'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    system_template_id: templateId,
                    category: 'student_id_card',
                }),
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success(data.message || 'Template set as school default!');
                loadTemplates();
            }
            else {
                toast.error(data.error || 'Failed to activate template');
            }
        }
        catch {
            toast.error('Error activating template');
        }
        finally {
            setActivating(false);
        }
    };
    const handleSetWebsiteDefault = async (websiteTemplateId: number) => {
        setActivating(true);
        try {
            const res = await fetch(getApiEndpoint('staff/panel/templates'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'set_default',
                    website_template_id: websiteTemplateId,
                    category: 'student_id_card',
                }),
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success(data.message || 'Institution template set as default!');
                loadTemplates();
            }
            else {
                toast.error(data.error || 'Failed to update default');
            }
        }
        catch {
            toast.error('Error setting default template');
        }
        finally {
            setActivating(false);
        }
    };
    const handleExtractAndEdit = async (sysTpl: any, openStudio = true) => {
        setExtractingId(sysTpl.id);
        try {
            const res = await fetch(getApiEndpoint('staff/panel/templates'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'extract_template',
                    system_template_id: sysTpl.id,
                    category: 'student_id_card',
                    name: `${sysTpl.name} (School Copy)`,
                    set_default: websiteTemplates.length === 0,
                }),
            });
            const data = await res.json();
            if (res.ok && data.success && data.record?.id) {
                toast.success(data.message || 'Extracted separate editable template!');
                if (openStudio) {
                    router.push(`/staff-panel/templates/editor/student_id_card/${data.record.id}`);
                }
                else {
                    loadTemplates();
                }
            }
            else {
                toast.error(data.error || 'Failed to extract template');
            }
        }
        catch {
            toast.error('Network error extracting template');
        }
        finally {
            setExtractingId(null);
        }
    };
    const handleCreateCustom = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!customName.trim()) {
            toast.error('Please enter a template name');
            return;
        }
        setCreating(true);
        try {
            const res = await fetch(getApiEndpoint('staff/panel/templates'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'create_custom',
                    category: 'student_id_card',
                    name: customName.trim(),
                    description: customDesc.trim(),
                    set_default: websiteTemplates.length === 0,
                }),
            });
            const data = await res.json();
            if (res.ok && data.success && data.record?.id) {
                toast.success('Custom ID card created! Opening Puck Studio...');
                setShowCreateForm(false);
                setCustomName('');
                setCustomDesc('');
                router.push(`/staff-panel/templates/editor/student_id_card/${data.record.id}`);
            }
            else {
                toast.error(data.error || 'Failed to create template');
            }
        }
        catch {
            toast.error('Network error creating template');
        }
        finally {
            setCreating(false);
        }
    };
    const handleDeleteWebsiteTemplate = async (websiteTemplateId: number) => {
        try {
            const res = await fetch(getApiEndpoint(`staff/panel/templates?category=student_id_card&id=${websiteTemplateId}`), {
                method: 'DELETE',
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success('Template deleted');
                loadTemplates();
            }
            else {
                toast.error(data.error || 'Failed to delete template');
            }
        }
        catch {
            toast.error('Network error deleting template');
        }
    };
    const loadData = async ({ sessionId, classId, sectionId, sessionName, className, sectionName }: any) => {
        setLoading(true);
        setFilterInfo({ sessionId, classId, sectionId, sessionName, className, sectionName });
        try {
            const params = new URLSearchParams({ session_id: sessionId, class_id: classId });
            if (sectionId)
                params.set('section_id', sectionId);
            const res = await fetch(getApiEndpoint(`staff/panel/students?${params.toString()}`));
            const data = await res.json();
            if (res.ok && data.success) {
                const studentList = data.payload?.students || [];
                setStudents(studentList);
                setHasFiltered(true);
                toast.success(`Loaded ${studentList.length} students for preview.`);
            }
            else {
                toast.error(data.error || 'Failed to fetch students.');
            }
        }
        catch {
            toast.error('Network error loading students.');
        }
        finally {
            setLoading(false);
        }
    };
    const handleReset = () => {
        setHasFiltered(false);
        setFilterInfo(null);
        setStudents([]);
    };
    const sampleStudent = students[0] || {
        name: 'Julianna Hayes',
        registration_no: 'REG-2026-0041',
        roll_no: '01',
        student_unique_id: 'STU-SAMPLE-101',
        class_name: filterInfo?.className || 'Grade 10',
        section_name: filterInfo?.sectionName || 'Section A',
        session_name: filterInfo?.sessionName || '2026-2027',
        department_name: 'Science & Humanities',
        blood_group: 'B+',
        date_of_birth: '12 May 2010',
        primary_photo_url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300',
        emergency_contact: website?.phone || '+1 (555) 019-2834',
    };
    const currentTpl = (selectedSource === 'website'
        ? websiteTemplates.find((t: any) => t.id === selectedTemplateId)
        : systemTemplates.find((t: any) => t.id === selectedTemplateId)) ||
        activeTemplate ||
        websiteTemplates[0] ||
        systemTemplates[0];
    const isCurrentLandscape = useMemo(() => {
        if (!currentTpl)
            return false;
        return parseFloat(currentTpl.dimension_width || 54) >= parseFloat(currentTpl.dimension_height || 86);
    }, [currentTpl]);
    const filteredTemplates = useMemo(() => {
        if (orientationFilter === 'all')
            return systemTemplates;
        return systemTemplates.filter((t: any) => {
            const isLand = parseFloat(t.dimension_width || 54) >= parseFloat(t.dimension_height || 86);
            return orientationFilter === 'landscape' ? isLand : !isLand;
        });
    }, [systemTemplates, orientationFilter]);
    const buildStudentReplacements = (student: any): Record<string, any> => ({
        '{{student_name}}': student.name || 'Student Name',
        '{{registration_no}}': student.registration_no || student.student_unique_id || 'REG-0001',
        '{{roll_no}}': student.roll_no || '01',
        '{{student_unique_id}}': student.student_unique_id || student.registration_no || 'STU-0001',
        '{{class_name}}': student.class_name || 'Class 10',
        '{{section_name}}': student.section_name || 'Sec A',
        '{{session_name}}': student.session_name || '2026-2027',
        '{{department_name}}': student.department_name || 'Science',
        '{{blood_group}}': student.blood_group || 'O+',
        '{{date_of_birth}}': student.date_of_birth || '15/08/2009',
        '{{student_photo}}': student.primary_photo_url || student.photo_url || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300',
        '{{school_name}}': website?.name || 'Educational Institution',
        '{{institution_name}}': website?.name || 'Educational Institution',
        '{{school_logo}}': website?.logo_url || 'https://api.iconify.design/lucide:graduation-cap.svg',
        '{{institution_logo}}': website?.logo_url || 'https://api.iconify.design/lucide:graduation-cap.svg',
        '{{valid_upto}}': 'Dec 2027',
        '{{expiry_date}}': '31 Dec 2027',
        '{{card_number}}': `STU-${student.registration_no || '0041'}`,
        '{{emergency_contact}}': website?.phone || '+1 (555) 019-2834',
        '{{emergency_phone}}': website?.phone || '+1 (555) 019-2834',
        '{{institution_address}}': website?.address || 'Main Campus Secretariat',
        '{{school_address}}': website?.address || 'Main Campus Secretariat',
        '{{website_url}}': website?.domain ? 'https://' + website.domain : 'https://campus.edu',
    });
    const sampleReplacements = useMemo(() => buildStudentReplacements(sampleStudent), [sampleStudent, website]);
    const getCardPixelDimensions = (tpl: any, scale: any = 1) => {
        if (!tpl)
            return { width: 204 * scale, height: 325 * scale };
        const isLand = parseFloat(tpl.dimension_width || 54) >= parseFloat(tpl.dimension_height || 86);
        const w = isLand ? 325 : 204;
        const h = isLand ? 204 : 325;
        return {
            width: Math.round(w * scale),
            height: Math.round(h * scale),
            isLandscape: isLand,
        };
    };
    const previewDims = getCardPixelDimensions(currentTpl, previewScale);
    return (<div className="w-full space-y-6 pb-16 animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <FiCreditCard className="text-sky-600 dark:text-sky-400"/>
            Student ID Card Templates &amp; Class Assignments
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Browse master identity card designs, inspect dual-sided layouts, activate institutional defaults, and assign templates per class.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setShowCreateForm((v: boolean) => !v)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs transition-colors cursor-pointer shadow-xs">
            <FiPlus className="text-xs"/>
            <span>{showCreateForm ? 'Close Form' : 'Create Custom with Puck'}</span>
          </button>
          <Link href="/staff-panel/student-id-card-download" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 font-medium text-xs transition-colors cursor-pointer shadow-xs">
            <span>Issue &amp; Download ID Cards</span>
            <FiArrowRight className="text-xs"/>
          </Link>
        </div>
      </div>

      {showCreateForm && (<form onSubmit={handleCreateCustom} className="bg-indigo-50/60 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-800 rounded p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-900 dark:text-indigo-200">
              Create Custom Student ID Card Template (Puck Editor)
            </h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input type="text" required value={customName} onChange={(e: any) => setCustomName(e.target.value)} placeholder="Template Name (e.g., Science Wing 2026 Pass)" className="px-3 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"/>
            <input type="text" value={customDesc} onChange={(e: any) => setCustomDesc(e.target.value)} placeholder="Short description (optional)" className="px-3 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"/>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowCreateForm(false)} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              Cancel
            </button>
            <button type="submit" disabled={creating} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50">
              <FiEdit3 />
              {creating ? 'Creating...' : 'Create & Open Puck Editor'}
            </button>
          </div>
        </form>)}

      {websiteTemplates.length > 0 && (<div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                School&apos;s Saved &amp; Customized ID Card Templates ({websiteTemplates.length})
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Separate institution-owned copies edited visually in Puck Studio.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {websiteTemplates.map((tpl: any) => {
                const isSelected = selectedSource === 'website' && selectedTemplateId === tpl.id;
                const isDefault = Boolean(tpl.is_default);
                return (<div key={tpl.id} onClick={() => { setSelectedSource('website'); setSelectedTemplateId(tpl.id); }} className={`rounded-xl border transition-all cursor-pointer flex flex-col justify-between overflow-hidden bg-white dark:bg-slate-900 ${isSelected
                        ? 'border-indigo-600 ring-2 ring-indigo-500/20 shadow-md'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'}`}>
                  <div className="p-3 bg-slate-50 dark:bg-slate-950 border-b border-slate-100 dark:border-slate-800 flex justify-center">
                    <div className="w-[180px] h-[160px] overflow-hidden rounded border border-slate-200 dark:border-slate-700 bg-white">
                      <DocumentTemplateRenderer template={tpl} side="front" replacements={sampleReplacements} className="w-full h-full"/>
                    </div>
                  </div>
                  <div className="p-3 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-xs font-bold text-slate-900 dark:text-white line-clamp-1">{tpl.name}</h3>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">{tpl.description || 'Institution customized layout'}</p>
                      </div>
                      {isDefault && (<span className="text-[9px] bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold px-1.5 py-0.5 rounded shrink-0">
                          Default
                        </span>)}
                    </div>
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-1.5">
                      <Link href={`/staff-panel/templates/editor/student_id_card/${tpl.id}`} onClick={(e: any) => e.stopPropagation()} className="inline-flex items-center gap-1 px-2 py-1 rounded bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-semibold">
                        <FiEdit3 /> Edit in Puck
                      </Link>
                      <div className="flex items-center gap-1">
                        {!isDefault && (<button type="button" disabled={activating} onClick={(e: any) => { e.stopPropagation(); handleSetWebsiteDefault(tpl.id); }} className="px-2 py-1 rounded bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-[10px] font-medium cursor-pointer disabled:opacity-50">
                            Set Default
                          </button>)}
                        <button type="button" onClick={(e: any) => { e.stopPropagation(); handleDeleteWebsiteTemplate(tpl.id); }} className="p-1.5 rounded text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer" title="Delete Template">
                          <FiTrash2 className="text-xs"/>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>);
            })}
          </div>
        </div>)}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                Master Institutional ID Card Designs ({systemTemplates.length})
              </h2>
              {activeTemplate && (<span className="inline-flex items-center gap-1 text-[10px] bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-medium px-2 py-0.5 rounded-full">
                  <FiCheckCircle className="text-xs text-emerald-600"/>
                  School Default: {activeTemplate.name}
                </span>)}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Click any design card to inspect dual-sided details below or set as institutional default.
            </p>
          </div>

          <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs">
            <button type="button" onClick={() => setOrientationFilter('all')} className={`px-2.5 py-1 rounded font-medium transition cursor-pointer ${orientationFilter === 'all'
            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs font-semibold'
            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'}`}>
              All ({systemTemplates.length})
            </button>
            <button type="button" onClick={() => setOrientationFilter('portrait')} className={`px-2.5 py-1 rounded font-medium transition cursor-pointer ${orientationFilter === 'portrait'
            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs font-semibold'
            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'}`}>
              Portrait (54×86mm)
            </button>
            <button type="button" onClick={() => setOrientationFilter('landscape')} className={`px-2.5 py-1 rounded font-medium transition cursor-pointer ${orientationFilter === 'landscape'
            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs font-semibold'
            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'}`}>
              Landscape (86×54mm)
            </button>
          </div>
        </div>

        {templatesLoading ? (<div className="p-12 flex flex-col items-center justify-center gap-2">
            <div className="loader loader-sm"/>
            <span className="text-xs text-slate-400">Loading student ID card templates...</span>
          </div>) : filteredTemplates.length === 0 ? (<div className="p-12 text-center text-xs text-slate-400">
            No student ID card master templates found for this filter.
          </div>) : (<div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredTemplates.map((tpl: any) => {
                const isSelected = selectedSource === 'system' && selectedTemplateId === tpl.id;
                const isActive = activeTemplate?.system_template_id === tpl.id && websiteTemplates.length === 0;
                const isLand = parseFloat(tpl.dimension_width || 54) >= parseFloat(tpl.dimension_height || 86);
                return (<div key={tpl.id} onClick={() => { setSelectedSource('system'); setSelectedTemplateId(tpl.id); }} className={`group rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between overflow-hidden bg-white dark:bg-slate-900 ${isSelected
                        ? 'border-sky-600 dark:border-sky-400 ring-2 ring-sky-500/30 dark:ring-sky-400/20 shadow-md'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:shadow-sm'}`}>
                  <div className="p-3 bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center border-b border-slate-100 dark:border-slate-800">
                    <div className={`relative overflow-hidden rounded shadow-xs border border-slate-300 dark:border-slate-700 bg-white transition-transform group-hover:scale-[1.02] ${isLand ? 'w-[180px] h-[114px]' : 'w-[114px] h-[180px]'}`}>
                      <DocumentTemplateRenderer template={tpl} side="front" replacements={sampleReplacements} className="w-full h-full"/>
                    </div>
                  </div>

                  <div className="p-3 space-y-2 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-xs font-bold text-slate-900 dark:text-white line-clamp-1 group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors">
                          {tpl.name}
                        </h3>
                        {isActive && (<span className="text-[9px] bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800 font-semibold px-1.5 py-0.5 rounded shrink-0">
                            Default
                          </span>)}
                      </div>

                      <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-1">
                        {tpl.description || 'Master identity credential layout.'}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5 text-[10px]">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-slate-400">
                          {tpl.dimension_width} × {tpl.dimension_height} {tpl.dimension_unit} ({isLand ? 'Landscape' : 'Portrait'})
                        </span>
                        {isSelected && (<span className="text-sky-600 dark:text-sky-400 font-bold flex items-center gap-0.5">
                            <FiEye /> Inspecting
                          </span>)}
                      </div>

                      <div className="flex items-center justify-between gap-1.5">
                        <button type="button" disabled={extractingId === tpl.id} onClick={(e: any) => {
                        e.stopPropagation();
                        handleExtractAndEdit(tpl, true);
                    }} className="inline-flex items-center gap-1 px-2 py-1 rounded bg-indigo-600 hover:bg-indigo-700 text-white font-semibold cursor-pointer disabled:opacity-50 transition-colors">
                          <FiCopy />
                          {extractingId === tpl.id ? 'Cloning...' : 'Extract & Edit in Puck'}
                        </button>

                        {!isActive && (<button type="button" onClick={(e: any) => {
                            e.stopPropagation();
                            handleActivateDefaultTemplate(tpl.id);
                        }} disabled={activating} className="px-2 py-1 rounded bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-medium hover:bg-slate-800 dark:hover:bg-white cursor-pointer disabled:opacity-50 transition-colors">
                            Use Default
                          </button>)}
                      </div>
                    </div>
                  </div>
                </div>);
            })}
          </div>)}
      </div>

      <div className="space-y-4">
        <StudentFilterBar onFilter={loadData} onReset={handleReset} loading={loading} title="Sample Enrolled Student for Live Verification (Optional)" description="Filter roster to preview selected template populated with real student credentials"/>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-6 shadow-2xs flex flex-col items-center space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between w-full pb-3 border-b border-slate-100 dark:border-slate-800 gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                  Live Dual-Sided Verification: {sampleStudent.name}
                </h3>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  {currentTpl?.dimension_width} × {currentTpl?.dimension_height} {currentTpl?.dimension_unit} ({isCurrentLandscape ? 'Landscape' : 'Portrait'})
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Rendering template: <strong className="text-slate-800 dark:text-slate-200">{currentTpl?.name || 'Default'}</strong>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded border border-slate-200 dark:border-slate-700 text-xs">
                <button type="button" onClick={() => setPreviewSide('both')} className={`px-2.5 py-1 rounded font-medium transition cursor-pointer ${previewSide === 'both'
            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs font-semibold'
            : 'text-slate-600 dark:text-slate-400'}`}>
                  Both Sides
                </button>
                <button type="button" onClick={() => setPreviewSide('front')} className={`px-2.5 py-1 rounded font-medium transition cursor-pointer ${previewSide === 'front'
            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs font-semibold'
            : 'text-slate-600 dark:text-slate-400'}`}>
                  Front Only
                </button>
                <button type="button" onClick={() => setPreviewSide('back')} className={`px-2.5 py-1 rounded font-medium transition cursor-pointer ${previewSide === 'back'
            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs font-semibold'
            : 'text-slate-600 dark:text-slate-400'}`}>
                  Back Only
                </button>
              </div>

              <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded border border-slate-200 dark:border-slate-700 text-xs">
                <button type="button" onClick={() => setPreviewScale((s: any) => Math.max(0.85, s - 0.15))} className="p-1 text-slate-600 dark:text-slate-400 hover:text-slate-900 cursor-pointer" title="Zoom Out">
                  <FiZoomOut />
                </button>
                <span className="text-[10px] font-mono px-1 font-semibold text-slate-600 dark:text-slate-300">
                  {Math.round(previewScale * 100)}%
                </span>
                <button type="button" onClick={() => setPreviewScale((s: any) => Math.min(1.45, s + 0.15))} className="p-1 text-slate-600 dark:text-slate-400 hover:text-slate-900 cursor-pointer" title="Zoom In">
                  <FiZoomIn />
                </button>
              </div>
            </div>
          </div>

          {currentTpl && (<div className="flex flex-wrap items-center justify-center gap-8 p-6 bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-2xl w-full overflow-x-auto min-h-[360px]">
              {(previewSide === 'both' || previewSide === 'front') && (<div className="flex flex-col items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                    <FiCreditCard className="text-sky-500"/> Front Side
                  </span>
                  <div className="overflow-hidden rounded-xl border border-slate-300 dark:border-slate-700 shadow-md bg-white transition-all" style={{
                    width: `${previewDims.width}px`,
                    height: `${previewDims.height}px`,
                    maxWidth: '100%',
                }}>
                    <DocumentTemplateRenderer template={currentTpl} side="front" replacements={sampleReplacements} className="w-full h-full"/>
                  </div>
                </div>)}

              {(previewSide === 'both' || previewSide === 'back') && (<div className="flex flex-col items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                    <FiLayers className="text-emerald-500"/> Back Side
                  </span>
                  <div className="overflow-hidden rounded-xl border border-slate-300 dark:border-slate-700 shadow-md bg-white transition-all" style={{
                    width: `${previewDims.width}px`,
                    height: `${previewDims.height}px`,
                    maxWidth: '100%',
                }}>
                    <DocumentTemplateRenderer template={currentTpl} side="back" replacements={sampleReplacements} className="w-full h-full"/>
                  </div>
                </div>)}
            </div>)}

          <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3 text-xs flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4 text-slate-600 dark:text-slate-400">
              <span>Student: <strong className="text-slate-900 dark:text-white">{sampleStudent.name}</strong></span>
              <span>Reg: <strong className="text-slate-900 dark:text-white font-mono">{sampleStudent.registration_no}</strong></span>
              <span>Class: <strong className="text-slate-900 dark:text-white">{sampleStudent.class_name} ({sampleStudent.section_name})</strong></span>
              <span>Blood Group: <strong className="text-rose-600 font-bold">{sampleStudent.blood_group}</strong></span>
            </div>

            <Link href="/staff-panel/student-id-card-download" className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline flex items-center gap-1">
              Generate Cards for this Class &rarr;
            </Link>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
              <FiLayers className="text-slate-600 dark:text-slate-300"/>
              Class-Wise Template Assignment
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Assign distinct ID card styles to specific classes (e.g. Nursery, Primary, High School, College) or leave as School Default.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select value={bulkClassTemplateId} onChange={(e: any) => setBulkClassTemplateId(e.target.value)} className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none">
              <option value="default">Use School Default ({activeTemplate?.name || 'Default'})</option>
              {systemTemplates.map((t: any) => (<option key={t.id} value={t.id}>
                  {t.name}
                </option>))}
            </select>
            <button type="button" onClick={handleBulkApplyToAll} className="px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer transition-colors">
              Apply to All
            </button>
            <button type="button" onClick={handleSaveClassAssignments} disabled={savingClasses} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs shadow-xs cursor-pointer disabled:opacity-50 transition-colors">
              <FiSave className="text-xs"/>
              {savingClasses ? 'Saving...' : 'Save Class Assignments'}
            </button>
          </div>
        </div>

        {classAssignments.length === 0 ? (<div className="p-6 text-center text-xs text-slate-400">
            No institutional classes configured in Class Setup yet. Please create classes first.
          </div>) : (<div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-[11px] font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                  <th className="py-2.5 px-3 w-16">#</th>
                  <th className="py-2.5 px-3">Class Name</th>
                  <th className="py-2.5 px-3">Numeric Rank</th>
                  <th className="py-2.5 px-3">Assigned ID Card Template</th>
                  <th className="py-2.5 px-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-800 dark:text-slate-200">
                {classAssignments.map((cls: any, idx: any) => {
                const isAssigned = Boolean(cls.system_template_id);
                const selectedVal = cls.system_template_id ? String(cls.system_template_id) : 'default';
                return (<tr key={cls.class_id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-3 text-slate-400 font-mono">{idx + 1}</td>
                      <td className="py-2.5 px-3 font-semibold">{cls.class_name}</td>
                      <td className="py-2.5 px-3 text-slate-500 font-mono">{cls.numeric_value ?? '—'}</td>
                      <td className="py-2.5 px-3">
                        <select value={selectedVal} onChange={(e: any) => handleClassAssignmentChange(cls.class_id, e.target.value)} className="w-full max-w-sm text-xs px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-slate-900">
                          <option value="default">
                            School Default ({activeTemplate?.name || 'Institutional Default'})
                          </option>
                          {systemTemplates.map((t: any) => (<option key={t.id} value={t.id}>
                              {t.name} ({parseFloat(t.dimension_width) >= parseFloat(t.dimension_height) ? 'Landscape' : 'Portrait'})
                            </option>))}
                        </select>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {isAssigned ? (<span className="inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 px-2 py-0.5 rounded-full">
                            Custom Template
                          </span>) : (<span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full">
                            Using Default
                          </span>)}
                      </td>
                    </tr>);
            })}
              </tbody>
            </table>
          </div>)}
      </div>
    </div>);
}
