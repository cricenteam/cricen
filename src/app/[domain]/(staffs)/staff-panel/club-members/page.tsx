'use client';
import React, { useState, useEffect } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { FiEdit2, FiTrash2 } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';
export default function ClubMembersPage() {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const searchParams = useSearchParams();
    const domain = params?.domain || '';
    const initialClubId = searchParams.get('club_id');
    const [members, setMembers] = useState<any>([]);
    const [clubs, setClubs] = useState<any>([]);
    const [departments, setDepartments] = useState<any>([]);
    const [classes, setClasses] = useState<any>([]);
    const [candidateStudents, setCandidateStudents] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const [searchingCandidates, setSearchingCandidates] = useState<any>(false);
    const [selectedClub, setSelectedClub] = useState<any>(initialClubId || 'all');
    const [selectedRole, setSelectedRole] = useState<any>('all');
    const [selectedStatus, setSelectedStatus] = useState<any>('all');
    const [chatOnly, setChatOnly] = useState<any>(false);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [isFormOpen, setIsFormOpen] = useState<any>(false);
    const [editingMember, setEditingMember] = useState<any>(null);
    const [formClubId, setFormClubId] = useState<any>('');
    const [formRole, setFormRole] = useState<any>('member');
    const [formStatus, setFormStatus] = useState<any>('active');
    const [formCanChat, setFormCanChat] = useState<any>(true);
    const [submitting, setSubmitting] = useState<any>(false);
    const [candidateDept, setCandidateDept] = useState<any>('all');
    const [candidateClass, setCandidateClass] = useState<any>('all');
    const [candidateRegNo, setCandidateRegNo] = useState<any>('');
    const [candidateKeyword, setCandidateKeyword] = useState<any>('');
    const [selectedStudentIds, setSelectedStudentIds] = useState<any>([]);
    const [confirmDeleteId, setConfirmDeleteId] = useState<any>(null);
    const [deletingId, setDeletingId] = useState<any>(null);
    const [toastMessage, setToastMessage] = useState<any>(null);
    const [toastError, setToastError] = useState<any>(null);
    const showToast = (msg: any, isError: any = false) => {
        if (isError) {
            setToastError(msg);
            setTimeout(() => setToastError(null), 4000);
        }
        else {
            setToastMessage(msg);
            setTimeout(() => setToastMessage(null), 4000);
        }
    };
    const fetchMembers = async () => {
        setLoading(true);
        try {
            let url = `/api/${domain}/staff/panel/clubs/members?`;
            if (selectedClub !== 'all')
                url += `club_id=${selectedClub}&`;
            if (selectedRole !== 'all')
                url += `role=${selectedRole}&`;
            if (selectedStatus !== 'all')
                url += `status=${selectedStatus}&`;
            if (chatOnly)
                url += `chat_only=true&`;
            if (searchTerm.trim())
                url += `search=${encodeURIComponent(searchTerm.trim())}&`;
            const res = await fetch(url);
            const data = await res.json();
            if (data.success) {
                setMembers(data.members || []);
                if (data.clubs)
                    setClubs(data.clubs);
                if (data.departments)
                    setDepartments(data.departments);
                if (data.classes)
                    setClasses(data.classes);
                if (data.candidate_students)
                    setCandidateStudents(data.candidate_students);
            }
            else {
                showToast(data.error || 'Failed to load club members', true);
            }
        }
        catch (err: any) {
            console.error('Fetch members error:', err);
            showToast('Network error while loading club members.', true);
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        fetchMembers();
    }, [domain, selectedClub, selectedRole, selectedStatus, chatOnly]);
    const handleSearchSubmit = (e: any) => {
        e.preventDefault();
        fetchMembers();
    };
    const handleSearchCandidates = async (e: any) => {
        if (e)
            e.preventDefault();
        setSearchingCandidates(true);
        try {
            let url = `/api/${domain}/staff/panel/clubs/members?action=search_candidates&`;
            if (candidateDept !== 'all')
                url += `student_dept=${candidateDept}&`;
            if (candidateClass !== 'all')
                url += `student_class=${candidateClass}&`;
            if (candidateRegNo.trim())
                url += `student_reg_no=${encodeURIComponent(candidateRegNo.trim())}&`;
            if (candidateKeyword.trim())
                url += `candidate_query=${encodeURIComponent(candidateKeyword.trim())}&`;
            if (formClubId)
                url += `target_club_id=${formClubId}&`;
            const res = await fetch(url);
            const data = await res.json();
            if (data.success) {
                setCandidateStudents(data.candidate_students || []);
            }
            else {
                showToast(data.error || 'Failed to search students', true);
            }
        }
        catch (err: any) {
            console.error('Search candidates error:', err);
            showToast('Network error while searching candidate students.', true);
        }
        finally {
            setSearchingCandidates(false);
        }
    };
    const handleResetCandidateFilters = () => {
        setCandidateDept('all');
        setCandidateClass('all');
        setCandidateRegNo('');
        setCandidateKeyword('');
        fetchMembers();
    };
    const openAddForm = () => {
        setEditingMember(null);
        const defaultClub = selectedClub !== 'all' ? selectedClub : clubs[0]?.id ? String(clubs[0].id) : '';
        setFormClubId(defaultClub);
        setFormRole('member');
        setFormStatus('active');
        setFormCanChat(true);
        setSelectedStudentIds([]);
        setIsFormOpen(true);
    };
    const openEditForm = (member: any) => {
        setEditingMember(member);
        setFormClubId(String(member.club_id));
        setFormRole(member.role || 'member');
        setFormStatus(member.status || 'active');
        setFormCanChat(Boolean(member.can_access_chat));
        setIsFormOpen(true);
    };
    const closeForm = () => {
        setIsFormOpen(false);
        setEditingMember(null);
        setSelectedStudentIds([]);
    };
    const handleToggleSelectStudent = (studentId: any) => {
        setSelectedStudentIds((prev: any) => prev.includes(studentId) ? prev.filter((id: any) => id !== studentId) : [...prev, studentId]);
    };
    const handleSelectAllVisible = () => {
        if (selectedStudentIds.length === candidateStudents.length && candidateStudents.length > 0) {
            setSelectedStudentIds([]);
        }
        else {
            setSelectedStudentIds(candidateStudents.map((s: any) => s.id));
        }
    };
    const handleSaveMember = async (e: any) => {
        e.preventDefault();
        if (!formClubId) {
            showToast('Please select a target club.', true);
            return;
        }
        if (!editingMember && selectedStudentIds.length === 0) {
            showToast('Please select at least one student to make them a member.', true);
            return;
        }
        setSubmitting(true);
        try {
            if (editingMember) {
                const res = await fetch(`/api/${domain}/staff/panel/clubs/members`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        id: editingMember.id,
                        role: formRole,
                        status: formStatus,
                        can_access_chat: formCanChat,
                    }),
                });
                const data = await res.json();
                if (data.success) {
                    showToast('Member updated successfully.');
                    closeForm();
                    fetchMembers();
                }
                else {
                    showToast(data.error || 'Update failed', true);
                }
            }
            else {
                const res = await fetch(`/api/${domain}/staff/panel/clubs/members`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        club_id: parseInt(formClubId, 10),
                        student_ids: selectedStudentIds,
                        role: formRole,
                        status: formStatus,
                        can_access_chat: formCanChat,
                    }),
                });
                const data = await res.json();
                if (data.success) {
                    showToast(data.message || `Successfully enrolled ${selectedStudentIds.length} student(s).`);
                    closeForm();
                    fetchMembers();
                }
                else {
                    showToast(data.error || 'Failed to add member(s)', true);
                }
            }
        }
        catch (err: any) {
            console.error('Save member error:', err);
            showToast('Network error while enrolling member(s).', true);
        }
        finally {
            setSubmitting(false);
        }
    };
    const handleQuickToggleChat = async (member: any) => {
        try {
            const newStatus = !member.can_access_chat;
            const res = await fetch(`/api/${domain}/staff/panel/clubs/members`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: member.id,
                    can_access_chat: newStatus,
                }),
            });
            const data = await res.json();
            if (data.success) {
                showToast(`Chat access ${newStatus ? 'granted' : 'revoked'} for ${member.student_name}.`);
                fetchMembers();
            }
            else {
                showToast(data.error || 'Failed to toggle chat access', true);
            }
        }
        catch (err: any) {
            console.error('Toggle error:', err);
            showToast('Network error.', true);
        }
    };
    const handleDeleteMember = async (id: any) => {
        setDeletingId(id);
        try {
            const res = await fetch(`/api/${domain}/staff/panel/clubs/members?id=${id}`, {
                method: 'DELETE',
            });
            const data = await res.json();
            if (data.success) {
                showToast('Member removed from club.');
                setConfirmDeleteId(null);
                fetchMembers();
            }
            else {
                showToast(data.error || 'Failed to remove member', true);
            }
        }
        catch (err: any) {
            console.error('Delete error:', err);
            showToast('Network error while removing member', true);
        }
        finally {
            setDeletingId(null);
        }
    };
    const totalMembers = members.length;
    const activeMembers = members.filter((m: any) => m.status === 'active').length;
    const chatMembers = members.filter((m: any) => m.can_access_chat).length;
    const execMembers = members.filter((m: any) => m.role !== 'member').length;
    const filteredCandidateClasses = classes;
    return (<div className="w-full space-y-4">
      {toastMessage && (<div className="p-3 rounded text-xs bg-secondary/10 dark:bg-secondary/15 border border-secondary/30 dark:border-secondary/30 text-secondary-dark dark:text-secondary-light flex items-center justify-between shadow-2xs">
          <span>{toastMessage}</span>
          <span className="text-[10px] font-mono uppercase">{t("OK")}</span>
        </div>)}
      {toastError && (<div className="p-3 rounded text-xs bg-primary/10 dark:bg-primary/15 border border-primary/30 dark:border-primary/30 text-primary-dark dark:text-primary-light flex items-center justify-between shadow-2xs">
          <span>{toastError}</span>
          <span className="text-[10px] font-mono uppercase">{t("ERROR")}</span>
        </div>)}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Total Enrolled")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-slate-900 dark:text-white font-mono">{totalMembers}</span>
            <span className="text-[10px] font-medium text-slate-500">{t("Student Members")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Active Status")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-secondary dark:text-secondary-light font-mono">{activeMembers}</span>
            <span className="text-[10px] font-medium text-secondary">{t("Active")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Chat Authorized")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-primary font-mono">{chatMembers}</span>
            <span className="text-[10px] font-medium text-primary">{t("Live Chat Access")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Executive Board")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-slate-900 dark:text-white font-mono">{execMembers}</span>
            <span className="text-[10px] font-medium text-slate-500">{t("Officers")}</span>
          </div>
        </div>
      </div>

      {isFormOpen && (<div className="bg-white dark:bg-slate-900 border border-primary/40 rounded p-4 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
                {editingMember ? `Edit Member: ${editingMember.student_name}` : 'Enroll Students into Club'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {editingMember
                ? 'Update membership position, status, or chat box communication permissions.'
                : 'Filter candidate students by department, class, or registration number, select single or multiple students, and enroll them as members.'}
              </p>
            </div>
            <button onClick={closeForm} className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer">
              {t("Cancel")}</button>
          </div>

          <form onSubmit={handleSaveMember} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-3 rounded bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
              <div>
                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {t("Target Club")}{" *"}</label>
                {editingMember ? (<p className="text-xs font-medium text-slate-900 dark:text-white py-1.5 px-2 bg-white dark:bg-slate-800 rounded border border-slate-200 dark:border-slate-700">
                    {editingMember.club_name}
                  </p>) : (<select required value={formClubId} onChange={(e: any) => setFormClubId(e.target.value)} className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary cursor-pointer">
                    <option value="">{t("Select Target Club...")}</option>
                    {clubs.map((c: any) => (<option key={c.id} value={c.id}>
                        {c.name}
                      </option>))}
                  </select>)}
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {t("Role / Position")}</label>
                <select value={formRole} onChange={(e: any) => setFormRole(e.target.value)} className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary cursor-pointer">
                  <option value="member">{t("General Member")}</option>
                  <option value="executive">{t("Executive Member")}</option>
                  <option value="president">{t("Club President")}</option>
                  <option value="general_secretary">{t("General Secretary")}</option>
                  <option value="treasurer">{t("Treasurer")}</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {t("Enrollment Status")}</label>
                <select value={formStatus} onChange={(e: any) => setFormStatus(e.target.value)} className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary cursor-pointer">
                  <option value="active">{t("Active")}</option>
                  <option value="pending">{t("Pending")}</option>
                  <option value="inactive">{t("Inactive")}</option>
                </select>
              </div>

              <div className="flex flex-col justify-end">
                <div className="flex items-center gap-2 py-1.5">
                  <input type="checkbox" id="formCanChat" checked={formCanChat} onChange={(e: any) => setFormCanChat(e.target.checked)} className="rounded border-slate-300 text-primary focus:ring-primary cursor-pointer"/>
                  <label htmlFor="formCanChat" className="text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer">
                    {t("Grant Live Chat Access")}</label>
                </div>
              </div>
            </div>

            {!editingMember && (<div className="space-y-3 pt-1">
                <div className="bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 rounded p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                      {t("Candidate Student Filters")}</span>
                    <span className="text-[10px] text-slate-500 font-mono">
                      {candidateStudents.length} {t("candidate(s) loaded")}</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                    <div>
                      <label className="block text-[10px] font-medium text-slate-500 mb-0.5">{t("Department")}</label>
                      <select value={candidateDept} onChange={(e: any) => setCandidateDept(e.target.value)} className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:outline-hidden cursor-pointer">
                        <option value="all">{t("All Departments")}</option>
                        {departments.map((d: any) => (<option key={d.id} value={d.id}>
                            {d.name}
                          </option>))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] font-medium text-slate-500 mb-0.5">{t("Class")}</label>
                      <select value={candidateClass} onChange={(e: any) => setCandidateClass(e.target.value)} className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:outline-hidden cursor-pointer">
                        <option value="all">{t("All Classes")}</option>
                        {filteredCandidateClasses.map((c: any) => (<option key={c.id} value={c.id}>
                            {c.name}
                          </option>))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] font-medium text-slate-500 mb-0.5">{t("Registration Number")}</label>
                      <input type="text" value={candidateRegNo} onChange={(e: any) => setCandidateRegNo(e.target.value)} className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary font-mono"/>
                    </div>

                    <div className="flex items-end gap-1.5">
                      <div className="flex-1">
                        <label className="block text-[10px] font-medium text-slate-500 mb-0.5">{t("Name / Roll No")}</label>
                        <input type="text" value={candidateKeyword} onChange={(e: any) => setCandidateKeyword(e.target.value)} className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"/>
                      </div>
                      <button type="button" onClick={handleSearchCandidates} disabled={searchingCandidates} className="px-3 py-1.5 rounded text-xs font-medium bg-slate-900 dark:bg-slate-700 text-white hover:bg-slate-800 cursor-pointer transition whitespace-nowrap">
                        {searchingCandidates ? 'Searching...' : 'Filter'}
                      </button>
                      <button type="button" onClick={handleResetCandidateFilters} className="px-2 py-1.5 rounded text-xs border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer" title={t("Reset Filters")}>
                        {t("Reset")}</button>
                    </div>
                  </div>
                </div>

                <div className="border border-slate-200 dark:border-slate-800 rounded overflow-hidden">
                  <div className="bg-slate-100 dark:bg-slate-800/80 px-3 py-2 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 text-xs">
                    <div className="flex items-center gap-2">
                      <input type="checkbox" checked={candidateStudents.length > 0 &&
                    selectedStudentIds.length === candidateStudents.length} onChange={handleSelectAllVisible} className="rounded border-slate-300 text-primary focus:ring-primary cursor-pointer"/>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {selectedStudentIds.length > 0
                    ? `${selectedStudentIds.length} student(s) selected`
                    : 'Select candidate students to enroll'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {selectedStudentIds.length > 0 && (<button type="button" onClick={() => setSelectedStudentIds([])} className="text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer">
                          {t("Deselect All")}</button>)}
                      <span className="text-[11px] text-slate-400">
                        {t("Showing")}{' '}{candidateStudents.length} {t("candidate students")}</span>
                    </div>
                  </div>

                  <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs bg-white dark:bg-slate-900">
                    {candidateStudents.length === 0 ? (<div className="p-6 text-center text-slate-400 text-xs">
                        {t("No candidate students found matching the selected department, class, or registration number.")}</div>) : (candidateStudents.map((stu: any) => {
                    const isSelected = selectedStudentIds.includes(stu.id);
                    return (<div key={stu.id} onClick={() => handleToggleSelectStudent(stu.id)} className={`flex items-center justify-between px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition ${isSelected ? 'bg-primary/5 dark:bg-primary/10' : ''}`}>
                            <div className="flex items-center gap-3">
                              <input type="checkbox" checked={isSelected} onChange={() => handleToggleSelectStudent(stu.id)} onClick={(e: any) => e.stopPropagation()} className="rounded border-slate-300 text-primary focus:ring-primary cursor-pointer"/>
                              <div>
                                <p className="font-medium text-slate-900 dark:text-white leading-tight">
                                  {stu.name}
                                </p>
                                <div className="flex items-center gap-2 text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                                  <span className="font-mono font-medium text-primary">
                                    {t("Reg")}{":"}{' '}{stu.registration_no}
                                  </span>
                                  {stu.roll_no && <span>{t("Roll")}{":"}{' '}{stu.roll_no}</span>}
                                  {stu.department_name && <span>• {stu.department_name}</span>}
                                  {stu.class_name && <span>• {stu.class_name}</span>}
                                </div>
                              </div>
                            </div>

                            <div>
                              {stu.is_already_member ? (<span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-medium bg-primary/10 text-primary-dark border border-primary/30 dark:bg-primary/15 dark:text-primary-light dark:border-primary/30">
                                  {t("Already in Club")}</span>) : (<span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-medium bg-slate-50 text-slate-600 border border-slate-200 dark:bg-slate-800 dark:text-slate-400">
                                  {t("Eligible")}</span>)}
                            </div>
                          </div>);
                }))}
                  </div>
                </div>
              </div>)}

            <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
              <span className="text-xs text-slate-500">
                {!editingMember && (<span>
                    {t("Selected")}{":"}{' '}<strong className="text-slate-900 dark:text-white">{selectedStudentIds.length}</strong> student(s)
                  </span>)}
              </span>

              <div className="flex items-center gap-2">
                <button type="button" onClick={closeForm} className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                  {t("Cancel")}</button>
                <button type="submit" disabled={submitting || (!editingMember && selectedStudentIds.length === 0)} className="px-4 py-1.5 rounded bg-primary hover:bg-primary-dark text-white text-xs font-medium cursor-pointer transition disabled:opacity-50">
                  {submitting
                ? 'Saving...'
                : editingMember
                    ? 'Update Member'
                    : `Make ${selectedStudentIds.length > 0 ? selectedStudentIds.length : ''} Member(s)`}
                </button>
              </div>
            </div>
          </form>
        </div>)}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 flex-1 max-w-md">
            <input type="text" placeholder={t("Search member name, student reg or position...")} value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-slate-900 dark:focus:ring-slate-400 transition"/>
            <button type="submit" className="px-3 py-1.5 rounded text-xs font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer">
              {t("Filter")}</button>
          </form>

          <div className="flex items-center gap-2 flex-wrap">
            <select value={selectedClub} onChange={(e: any) => setSelectedClub(e.target.value)} className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-hidden cursor-pointer">
              <option value="all">{t("All Clubs")}</option>
              {clubs.map((c: any) => (<option key={c.id} value={c.id}>
                  {c.name}
                </option>))}
            </select>

            <select value={selectedRole} onChange={(e: any) => setSelectedRole(e.target.value)} className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-hidden cursor-pointer">
              <option value="all">{t("All Roles")}</option>
              <option value="member">{t("General Member")}</option>
              <option value="executive">{t("Executive")}</option>
              <option value="president">{t("President")}</option>
              <option value="general_secretary">{t("Secretary")}</option>
              <option value="treasurer">{t("Treasurer")}</option>
            </select>

            <select value={selectedStatus} onChange={(e: any) => setSelectedStatus(e.target.value)} className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-hidden cursor-pointer">
              <option value="all">{t("All Status")}</option>
              <option value="active">{t("Active")}</option>
              <option value="pending">{t("Pending")}</option>
              <option value="inactive">{t("Inactive")}</option>
            </select>

            <button onClick={() => setChatOnly(!chatOnly)} className={`px-2.5 py-1.5 rounded text-xs border cursor-pointer transition ${chatOnly
            ? 'bg-primary text-white border-primary'
            : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'}`}>
              {t("Chat Access Only")}</button>

            <button onClick={isFormOpen ? closeForm : openAddForm} className="px-3 py-1.5 rounded text-xs font-medium bg-primary hover:bg-primary-dark text-white cursor-pointer transition whitespace-nowrap">
              {isFormOpen ? 'Close Panel' : '+ Enroll Members'}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded">
          <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300 divide-y divide-slate-200 dark:divide-slate-800">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-semibold text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-3 py-2">{t("Student Identity")}</th>
                <th className="px-3 py-2">{t("Club Name")}</th>
                <th className="px-3 py-2">{t("Department / Class")}</th>
                <th className="px-3 py-2">{t("Role & Position")}</th>
                <th className="px-3 py-2">{t("Chat Room Access")}</th>
                <th className="px-3 py-2">{t("Status")}</th>
                <th className="px-3 py-2 text-right">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-normal">
              {loading ? (<tr>
                  <td colSpan={7} className="px-3 py-8 text-center text-slate-400">
                    {t("Loading club members directory...")}</td>
                </tr>) : members.length === 0 ? (<tr>
                  <td colSpan={7} className="px-3 py-8 text-center text-slate-400">
                    {t("No club members enrolled yet. Click \"+ Enroll Members\" to filter students by department, class, or registration number and enroll them.")}</td>
                </tr>) : (members.map((item: any) => (<tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center font-semibold text-[11px] text-slate-700 dark:text-slate-200 shrink-0">
                          {item.student_name ? item.student_name.charAt(0).toUpperCase() : 'S'}
                        </div>
                        <div>
                          <p className="font-medium text-slate-900 dark:text-white leading-tight">{item.student_name}</p>
                          <p className="text-[10px] text-primary font-mono mt-0.5">
                            {t("Reg")}{":"}{' '}{item.registration_no || '—'} {item.roll_no ? `| Roll: ${item.roll_no}` : ''}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-3 py-2">
                      <span className="font-medium text-slate-800 dark:text-slate-200">{item.club_name}</span>
                      <p className="text-[10px] text-slate-400">{item.club_category}</p>
                    </td>

                    <td className="px-3 py-2 text-slate-600 dark:text-slate-400">
                      <span>{[item.department_name, item.class_name].filter(Boolean).join(' • ') || 'General'}</span>
                      {item.section_name && <span className="text-[10px] text-slate-400 block">{t("Sec")}{":"}{' '}{item.section_name}</span>}
                    </td>

                    <td className="px-3 py-2">
                      <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-semibold border ${item.role === 'president' || item.role === 'general_secretary'
                ? 'bg-primary/10 text-primary-dark border-primary/25 dark:text-primary-light'
                : item.role === 'executive' || item.role === 'treasurer'
                    ? 'bg-secondary/15 text-secondary-dark border-secondary/25 dark:text-secondary-light'
                    : 'bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'}`}>
                        {item.role.replace('_', ' ').toUpperCase()}
                      </span>
                    </td>

                    <td className="px-3 py-2">
                      <button onClick={() => handleQuickToggleChat(item)} className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium border cursor-pointer transition ${item.can_access_chat
                ? 'bg-secondary/15 text-secondary-dark border-secondary/25 dark:text-secondary-light hover:bg-secondary/25'
                : 'bg-slate-50 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 hover:bg-slate-100'}`} title={t("Click to toggle live chat permissions")}>
                        {item.can_access_chat ? 'Authorized' : 'Restricted'}
                      </button>
                    </td>

                    <td className="px-3 py-2">
                      <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-medium border ${item.status === 'active'
                ? 'bg-secondary/10 text-secondary-dark border-secondary/30 dark:bg-secondary/15 dark:text-secondary-light dark:border-secondary/30'
                : item.status === 'pending'
                    ? 'bg-primary/10 text-primary-dark border-primary/30 dark:bg-primary/15 dark:text-primary-light dark:border-primary/30'
                    : 'bg-primary/10 text-primary-dark border-primary/30 dark:bg-primary/15 dark:text-primary-light dark:border-primary/30'}`}>
                        {item.status.toUpperCase()}
                      </span>
                    </td>

                    <td className="px-3 py-2 text-right space-x-1 whitespace-nowrap">
                      {confirmDeleteId === item.id ? (<div className="inline-flex items-center gap-1.5">
                          <span className="text-[10px] text-primary font-semibold">{t("Confirm?")}</span>
                          <button onClick={() => handleDeleteMember(item.id)} disabled={deletingId === item.id} className="px-2 py-0.5 rounded text-[10px] font-semibold bg-primary hover:bg-primary-dark text-white cursor-pointer transition disabled:opacity-50">
                            {deletingId === item.id ? '...' : 'Yes'}
                          </button>
                          <button onClick={() => setConfirmDeleteId(null)} className="px-2 py-0.5 rounded text-[10px] border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                            {t("No")}</button>
                        </div>) : (<>
                          <button onClick={() => openEditForm(item)} className="p-1 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer inline-flex items-center" title={t("Edit Role & Permissions")}>
                            <FiEdit2 className="text-xs"/>
                          </button>
                          <button onClick={() => setConfirmDeleteId(item.id)} className="p-1 rounded text-primary hover:bg-primary/10 dark:hover:bg-primary/15 cursor-pointer inline-flex items-center" title={t("Remove Member")}>
                            <FiTrash2 className="text-xs"/>
                          </button>
                        </>)}
                    </td>
                  </tr>)))}
            </tbody>
          </table>
        </div>
      </div>
    </div>);
}
