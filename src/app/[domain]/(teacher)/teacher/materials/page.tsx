'use client';
import React, { useEffect, useState, Suspense } from 'react';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { useSearchParams } from 'next/navigation';
import { FiFile, FiPlus, FiDownload, FiInfo, FiTrash2, FiClock, FiEdit3, FiX, FiCheck } from 'react-icons/fi';
import toast from 'react-hot-toast';
import TiptapEditor from 'src/component/helper/TiptapEditor';
import RichTextDisplay from 'src/component/helper/RichTextDisplay';
import useTranslation from 'next-translate/useTranslation';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
const MaterialsPageContent = () => {
  const { t } = useTranslation('common');
    const { getApiEndpoint } = useTenantWebsite();
    const searchParams = useSearchParams();
    const classSubjectId = searchParams.get('class_subject_id');
    const subjectName = searchParams.get('subject_name') || 'Subject Details';
    const [materials, setMaterials] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const [showAddForm, setShowAddForm] = useState<any>(false);
    const [editingId, setEditingId] = useState<any>(null);
    const [formData, setFormData] = useState<any>({
        title: '',
        description: '',
        file_url: ''
    });
    const fetchMaterials = async () => {
        try {
            const res = await fetch(getApiEndpoint(`teacher/study-materials?class_subject_id=${classSubjectId}`));
            if (res.ok) {
                const data = await res.json();
                setMaterials(data.paylod?.study_materials || []);
            }
        }
        catch (error: any) {
            console.error('Error fetching study materials:', error);
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        if (classSubjectId) {
            fetchMaterials();
        }
        else {
            setLoading(false);
        }
    }, [classSubjectId]);
    const handleOpenCreate = () => {
        setEditingId(null);
        setFormData({ title: '', description: '', file_url: '' });
        setShowAddForm(true);
    };
    const handleOpenEdit = (mat: any) => {
        setEditingId(mat.id);
        setFormData({
            title: mat.title || '',
            description: mat.description || '',
            file_url: mat.file_url || ''
        });
        setShowAddForm(true);
    };
    const handleCancelForm = () => {
        setShowAddForm(false);
        setEditingId(null);
        setFormData({ title: '', description: '', file_url: '' });
    };
    const handleSubmit = async (e: any) => {
        e.preventDefault();
        if (!formData.title || !formData.file_url) {
            toast.error('Title and file URL are required.');
            return;
        }
        try {
            const url = getApiEndpoint('teacher/study-materials');
            const method = editingId ? 'PUT' : 'POST';
            const payload = editingId
                ? { id: editingId, ...formData }
                : { class_subject_id: classSubjectId, ...formData };
            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            if (data.success) {
                toast.success(editingId ? 'Study material updated successfully!' : 'Study material uploaded successfully!');
                handleCancelForm();
                fetchMaterials();
            }
            else {
                toast.error(data.message || data.error || 'Operation failed.');
            }
        }
        catch (error: any) {
            console.error('Submit error:', error);
            toast.error('An unexpected error occurred.');
        }
    };
    const handleDelete = async (id: any) => {
        if (!true)
            return;
        try {
            const res = await fetch(getApiEndpoint(`teacher/study-materials?id=${id}`), {
                method: 'DELETE'
            });
            const data = await res.json();
            if (data.success) {
                toast.success('Study material deleted.');
                fetchMaterials();
            }
            else {
                toast.error(data.error || 'Failed to delete study material.');
            }
        }
        catch (err: any) {
            console.error('Delete error:', err);
            toast.error('Failed to delete study material.');
        }
    };
    if (loading) {
        return <TenantLoader fullScreen={false}/>;
    }
    return (<div className="flex flex-col gap-6 w-full pb-8">
      <div className="magic-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-fg">{t("Study Materials")}</h1>
          <p className="text-fg-muted text-xs sm:text-sm font-medium mt-0.5">
            {t("Subject")}{":"}{' '}<strong className="text-primary">{subjectName}</strong>
          </p>
        </div>
        <button onClick={showAddForm ? handleCancelForm : handleOpenCreate} className="magic-btn-primary text-xs w-fit">
          {showAddForm ? (<>
              <FiX className="text-sm"/>
              <span>{t("Cancel")}</span>
            </>) : (<>
              <FiPlus className="text-sm"/>
              <span>{t("Upload Material")}</span>
            </>)}
        </button>
      </div>

      {showAddForm && (<div className="magic-card p-6 sm:p-8 max-w-3xl mx-auto w-full">
          <div className="flex items-center justify-between pb-4 mb-6 border-b border-border">
            <h3 className="font-semibold tracking-tight text-fg text-base">
              {editingId ? 'Edit Study Material' : 'Upload New Study Material'}
            </h3>
            <button onClick={handleCancelForm} className="text-fg-subtle hover:text-fg p-1 cursor-pointer">
              <FiX className="text-lg"/>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-fg-muted">{t("Material Title")}{" *"}</label>
              <input type="text" value={formData.title} onChange={(e: any) => setFormData({ ...formData, title: e.target.value })} className="input-style w-full text-sm"/>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-fg-muted">{t("Resource URL / Google Drive File Link")}{" *"}</label>
              <input type="url" value={formData.file_url} onChange={(e: any) => setFormData({ ...formData, file_url: e.target.value })} className="input-style w-full text-sm"/>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-fg-muted">{t("Description / Instructions")}</label>
              <TiptapEditor value={formData.description} onChange={(val: any) => setFormData({ ...formData, description: val })}/>
            </div>

            <div className="flex items-center justify-end gap-3 mt-4">
              <button type="button" onClick={handleCancelForm} className="magic-btn-secondary text-xs">
                {t("Cancel")}</button>
              <button type="submit" className="magic-btn-primary text-xs flex items-center gap-1.5">
                <FiCheck />
                <span>{editingId ? 'Save Changes' : 'Post Material'}</span>
              </button>
            </div>
          </form>
        </div>)}

      {materials.length === 0 ? (<div className="magic-card p-12 text-center flex flex-col items-center justify-center">
          <div className="p-4 bg-surface-muted border border-border rounded-2xl text-fg-subtle mb-3">
            <FiInfo className="text-3xl"/>
          </div>
          <h3 className="font-semibold tracking-tight text-fg text-base mb-1">{t("No Study Materials Shared Yet")}</h3>
          <p className="text-fg-muted text-xs font-normal max-w-xs">
            {t("Click \"Upload Material\" above to share reference resources with students.")}</p>
        </div>) : (<div className="flex flex-col gap-4">
          {materials.map((mat: any) => (<div key={mat.id} className="magic-card p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="flex items-start gap-4 flex-1">
                <div className="p-3 bg-secondary-soft text-secondary rounded-xl border border-secondary-border shrink-0">
                  <FiFile className="text-xl"/>
                </div>

                <div className="space-y-1.5 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold tracking-tight text-fg text-base">{mat.title}</h3>
                    {mat.created_at && (<span className="magic-pill text-[10px] tabular-nums">
                        <FiClock className="text-[10px]"/>
                        {new Date(mat.created_at).toLocaleDateString('en-GB')}
                      </span>)}
                  </div>

                  {mat.description && (<div className="text-fg-muted text-xs leading-relaxed max-w-3xl">
                      <RichTextDisplay content={mat.description}/>
                    </div>)}
                </div>
              </div>

              <div className="shrink-0 flex items-center gap-2 pt-2 md:pt-0 border-t md:border-t-0 border-border">
                <a href={mat.file_url} target="_blank" rel="noopener noreferrer" className="magic-btn-secondary text-xs text-secondary border-secondary-border">
                  <FiDownload className="text-xs"/>
                  <span>{t("View File")}</span>
                </a>
                <button onClick={() => handleOpenEdit(mat)} className="magic-btn-secondary text-xs" title={t("Edit material")}>
                  <FiEdit3 className="text-xs text-primary"/>
                  <span>{t("Edit")}</span>
                </button>
                <button onClick={() => handleDelete(mat.id)} className="magic-btn-secondary p-2 text-primary" title={t("Delete material")}>
                  <FiTrash2 className="text-xs"/>
                </button>
              </div>
            </div>))}
        </div>)}
    </div>);
};
const MaterialsPage = () => {
    return (<Suspense fallback={<TenantLoader fullScreen={false}/>}>
      <MaterialsPageContent />
    </Suspense>);
};
export default MaterialsPage;
