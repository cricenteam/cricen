'use client';
import React, { useState, useEffect, useCallback } from 'react';
import { toast } from 'react-hot-toast';
import { FiEdit3 } from 'react-icons/fi';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import StudentFilterBar from 'src/component/staff/StudentFilterBar';
import StudentFilterEmptyState from 'src/component/staff/StudentFilterEmptyState';
export default function StudentDataPage() {
    const { getApiEndpoint } = useTenantWebsite();
    const [hasFiltered, setHasFiltered] = useState<any>(false);
    const [filterInfo, setFilterInfo] = useState<any>(null);
    const [loading, setLoading] = useState<any>(false);
    const [students, setStudents] = useState<any>([]);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [selectedStudent, setSelectedStudent] = useState<any>(null);
    const [detailLoading, setDetailLoading] = useState<any>(false);
    const [detailData, setDetailData] = useState<any>(null);
    const [editingStudent, setEditingStudent] = useState<any>(null);
    const [showEditStudentModal, setShowEditStudentModal] = useState<any>(false);
    const [savingStudent, setSavingStudent] = useState<any>(false);
    const handleFilter = async ({ departmentId, sessionId, classId, sectionId, departmentName, sessionName, className, sectionName }: any) => {
        setLoading(true);
        setFilterInfo({ departmentId, sessionId, classId, sectionId, departmentName, sessionName, className, sectionName });
        try {
            const params = new URLSearchParams();
            if (departmentId)
                params.set('department_id', departmentId);
            if (sessionId)
                params.set('session_id', sessionId);
            if (classId)
                params.set('class_id', classId);
            if (sectionId)
                params.set('section_id', sectionId);
            const res = await fetch(getApiEndpoint(`staff/panel/students?${params.toString()}`));
            const data = await res.json();
            if (res.ok && data.success) {
                setStudents(data.payload?.students || []);
                setHasFiltered(true);
                toast.success(`Loaded ${(data.payload?.students || []).length} students.`);
            }
            else {
                toast.error(data.error || 'Failed to fetch students.');
            }
        }
        catch (err: any) {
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
        setSelectedStudent(null);
        setDetailData(null);
    };
    const handleViewDetails = async (student: any) => {
        setSelectedStudent(student);
        setDetailLoading(true);
        setDetailData(null);
        try {
            const res = await fetch(getApiEndpoint(`staff/panel/students?id=${student.id}`));
            const data = await res.json();
            if (res.ok && data.success) {
                setDetailData(data.payload);
            }
            else {
                toast.error(data.error || 'Failed to fetch student details.');
            }
        }
        catch {
            toast.error('Error loading details.');
        }
        finally {
            setDetailLoading(false);
        }
    };
    const handleStartEditStudent = (student: any) => {
        setEditingStudent({
            id: student.id,
            registration_no: (student.registration_no || '').replace(/^REG-?/i, ''),
            roll_no: student.roll_no || '',
            name: student.name || '',
            email: student.email || '',
            is_active: student.is_active !== false,
            student_unique_id: student.student_unique_id
        });
        setShowEditStudentModal(true);
    };
    const handleUpdateStudent = async (e: any) => {
        e.preventDefault();
        if (!editingStudent?.registration_no?.trim()) {
            toast.error('Registration Number is required.');
            return;
        }
        const cleanReg = editingStudent.registration_no.trim().replace(/^REG-?/i, '');
        setSavingStudent(true);
        try {
            const res = await fetch(getApiEndpoint('staff/panel/students'), {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: editingStudent.id,
                    registration_no: cleanReg,
                    roll_no: editingStudent.roll_no?.trim() || null,
                    name: editingStudent.name?.trim() || null,
                    email: editingStudent.email?.trim() || null,
                    is_active: Boolean(editingStudent.is_active)
                })
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success(`Student '${cleanReg}' updated successfully!`);
                setShowEditStudentModal(false);
                setStudents((prev: any) => prev.map((s: any) => s.id === editingStudent.id
                    ? {
                        ...s,
                        registration_no: cleanReg,
                        roll_no: editingStudent.roll_no?.trim() || null,
                        name: editingStudent.name?.trim() || null,
                        email: editingStudent.email?.trim() || null,
                        is_active: Boolean(editingStudent.is_active)
                    }
                    : s));
                if (selectedStudent?.id === editingStudent.id) {
                    setSelectedStudent((prev: any) => ({
                        ...prev,
                        registration_no: cleanReg,
                        roll_no: editingStudent.roll_no?.trim() || null,
                        name: editingStudent.name?.trim() || null,
                        email: editingStudent.email?.trim() || null,
                        is_active: Boolean(editingStudent.is_active)
                    }));
                }
                setEditingStudent(null);
            }
            else {
                toast.error(data.error || 'Failed to update student.');
            }
        }
        catch {
            toast.error('Network error updating student.');
        }
        finally {
            setSavingStudent(false);
        }
    };
    const filteredStudents = students.filter((s: any) => {
        if (!searchTerm.trim())
            return true;
        const term = searchTerm.toLowerCase();
        return (s.registration_no?.toLowerCase().includes(term) ||
            s.roll_no?.toLowerCase().includes(term) ||
            s.student_unique_id?.toLowerCase().includes(term) ||
            s.name?.toLowerCase().includes(term) ||
            s.email?.toLowerCase().includes(term));
    });
    return (<div className="w-full space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
            Students Data Registry
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Filter rosters and inspect or edit registered student records.
          </p>
        </div>
      </div>

      <StudentFilterBar onFilter={handleFilter} onReset={handleReset} loading={loading} title="Filter Students Data" description="Select academic session, class, and section to load enrolled students"/>

      {!hasFiltered ? (<StudentFilterEmptyState icon="🎓" title="Filter by Session, Class & Section to View Data" description="Select an Academic Session and Class in the filter toolbar above, then click 'View Data' to display students."/>) : (<div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Filtered Roster:
              </span>
              <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-primary/10 text-primary border border-primary/20">
                {filterInfo?.sessionName}
              </span>
              <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                Class: {filterInfo?.className}
              </span>
              <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                Section: {filterInfo?.sectionName}
              </span>
              <span className="text-xs text-slate-400">
                ({filteredStudents.length} of {students.length} students)
              </span>
            </div>

            <div className="w-full sm:w-64">
              <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full text-xs px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white outline-none focus:border-primary"/>
            </div>
          </div>

          {selectedStudent && (<div className="bg-white dark:bg-slate-900 border-2 border-primary/30 rounded-xl p-5 space-y-4 shadow-sm mb-4 animate-in fade-in slide-in-from-top-2 duration-150">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Student Record Details
                  </h3>
                  <p className="text-[11px] text-slate-500 font-mono">
                    {selectedStudent.registration_no} • {selectedStudent.student_unique_id}
                  </p>
                </div>
                <button type="button" onClick={() => setSelectedStudent(null)} className="px-2.5 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer">
                  ✕ Close Details
                </button>
              </div>

              {detailLoading ? (<div className="py-12 flex justify-center items-center">
                  <div className="loader loader-sm"/>
                </div>) : (<div className="space-y-4 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <div>
                      <span className="text-[10px] text-slate-400 block uppercase font-semibold">Registration No</span>
                      <span className="font-mono font-medium text-slate-900 dark:text-white">{selectedStudent.registration_no}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block uppercase font-semibold">Roll Number</span>
                      <span className="font-mono font-medium text-slate-900 dark:text-white">{selectedStudent.roll_no || '—'}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block uppercase font-semibold">Class &amp; Section</span>
                      <span className="text-slate-900 dark:text-white">{selectedStudent.class_name} {selectedStudent.section_name ? `(${selectedStudent.section_name})` : ''}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block uppercase font-semibold">Session</span>
                      <span className="text-slate-900 dark:text-white">{selectedStudent.session_name || '—'}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block uppercase font-semibold">Student Name</span>
                      <span className="text-slate-900 dark:text-white">{selectedStudent.name || 'Not provided'}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block uppercase font-semibold">Email</span>
                      <span className="text-slate-900 dark:text-white font-mono">{selectedStudent.email || 'Not provided'}</span>
                    </div>
                  </div>

                  {detailData?.address && (<div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                      <span className="text-[10px] text-slate-400 block uppercase font-semibold">Address Information</span>
                      <p className="text-slate-700 dark:text-slate-300">
                        <strong>Present:</strong> {detailData.address.present_address || '—'}
                      </p>
                      <p className="text-slate-700 dark:text-slate-300">
                        <strong>Permanent:</strong> {detailData.address.permanent_address || '—'}
                      </p>
                      <p className="text-slate-500 text-[11px]">
                        {[detailData.address.upazila, detailData.address.district, detailData.address.city].filter(Boolean).join(', ')}
                      </p>
                    </div>)}

                  {detailData?.guardian && (<div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                      <span className="text-[10px] text-slate-400 block uppercase font-semibold">Guardian Information</span>
                      <p className="text-slate-700 dark:text-slate-300">
                        <strong>Father:</strong> {detailData.guardian.father_name || '—'} ({detailData.guardian.father_phone || 'No phone'})
                      </p>
                      <p className="text-slate-700 dark:text-slate-300">
                        <strong>Mother:</strong> {detailData.guardian.mother_name || '—'} ({detailData.guardian.mother_phone || 'No phone'})
                      </p>
                      <p className="text-slate-700 dark:text-slate-300">
                        <strong>Primary Guardian:</strong> {detailData.guardian.guardian_name || '—'} ({detailData.guardian.guardian_relation || '—'}) • {detailData.guardian.guardian_phone || '—'}
                      </p>
                    </div>)}

                </div>)}

              <div className="pt-2 flex justify-end border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setSelectedStudent(null)} className="px-4 py-1.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 text-xs font-semibold cursor-pointer">
                  Close
                </button>
              </div>
            </div>)}

          {filteredStudents.length === 0 ? (<div className="p-8 text-center text-xs text-slate-400">
              No students found matching your filters.
            </div>) : (<div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
              <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-semibold text-slate-500 tracking-wider">
                  <tr>
                    <th className="px-3 py-2.5">Reg No</th>
                    <th className="px-3 py-2.5">Roll</th>
                    <th className="px-3 py-2.5">Full Name</th>
                    <th className="px-3 py-2.5">Email</th>
                    <th className="px-3 py-2.5">Class / Section</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredStudents.map((s: any) => (<tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="px-3 py-2 font-mono font-medium text-slate-900 dark:text-white">
                        {s.registration_no}
                      </td>
                      <td className="px-3 py-2 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                        {s.roll_no || '—'}
                      </td>
                      <td className="px-3 py-2 font-medium text-slate-900 dark:text-white">
                        {s.name || <span className="text-slate-400 italic">Not set</span>}
                      </td>
                      <td className="px-3 py-2 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                        {s.email || <span className="text-slate-400 italic">None</span>}
                      </td>
                      <td className="px-3 py-2 text-slate-600 dark:text-slate-400">
                        {s.class_name} {s.section_name ? `(${s.section_name})` : ''}
                      </td>
                      <td className="px-3 py-2">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold ${s.verification_status === 'verified'
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                        : s.verification_status === 'submitted'
                            ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-400'
                            : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400'}`}>
                          {s.verification_status === 'pending_setup' ? 'Pending Setup' : s.verification_status}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button type="button" onClick={() => handleStartEditStudent(s)} className="px-2 py-1 text-[11px] font-semibold rounded border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition cursor-pointer flex items-center gap-1" title="Edit Student Info">
                            <FiEdit3 className="w-3 h-3"/>
                            Edit
                          </button>
                          <button type="button" onClick={() => selectedStudent?.id === s.id
                        ? setSelectedStudent(null)
                        : handleViewDetails(s)} className={`px-2.5 py-1 text-[11px] font-medium rounded border cursor-pointer transition ${selectedStudent?.id === s.id
                        ? 'border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'}`}>
                            {selectedStudent?.id === s.id ? '✕ Close' : 'View'}
                          </button>
                        </div>
                      </td>
                    </tr>))}
                </tbody>
              </table>
            </div>)}
        </div>)}

      {showEditStudentModal && editingStudent && (<div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 max-w-lg w-full shadow-2xl space-y-4 animate-in fade-in duration-150">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 rounded-lg">
                  <FiEdit3 className="w-4 h-4"/>
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                    Edit Student Profile
                  </h3>
                  <p className="text-[11px] text-slate-400 font-mono">
                    ID #{editingStudent.id} • {editingStudent.student_unique_id}
                  </p>
                </div>
              </div>
              <button type="button" onClick={() => {
                setShowEditStudentModal(false);
                setEditingStudent(null);
            }} className="text-slate-400 hover:text-slate-600 dark:hover:text-white text-base cursor-pointer">
                ✕
              </button>
            </div>

            <form onSubmit={handleUpdateStudent} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Registration Number * <span className="text-[10px] text-slate-400 font-normal">(Saved without REG- prefix, unique per website)</span>
                </label>
                <input type="text" required value={editingStudent.registration_no} onChange={(e: any) => setEditingStudent({
                ...editingStudent,
                registration_no: e.target.value.replace(/^REG-?/i, '')
            })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"/>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Roll Number
                  </label>
                  <input type="text" value={editingStudent.roll_no} onChange={(e: any) => setEditingStudent({ ...editingStudent, roll_no: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"/>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Student Full Name
                  </label>
                  <input type="text" value={editingStudent.name} onChange={(e: any) => setEditingStudent({ ...editingStudent, name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Student Email <span className="text-[10px] text-slate-400 font-normal">(Enforces institution-wide uniqueness)</span>
                </label>
                <input type="email" value={editingStudent.email} onChange={(e: any) => setEditingStudent({ ...editingStudent, email: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"/>
              </div>

              <div className="pt-1">
                <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-800 dark:text-slate-200">
                  <input type="checkbox" checked={Boolean(editingStudent.is_active)} onChange={(e: any) => setEditingStudent({ ...editingStudent, is_active: e.target.checked })} className="rounded border-slate-300 text-primary w-4 h-4 cursor-pointer"/>
                  <span>Active Student Account</span>
                </label>
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button type="button" onClick={() => {
                setShowEditStudentModal(false);
                setEditingStudent(null);
            }} className="px-4 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300 font-semibold cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={savingStudent} className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-semibold shadow-xs cursor-pointer disabled:opacity-50">
                  {savingStudent ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>)}
    </div>);
}
