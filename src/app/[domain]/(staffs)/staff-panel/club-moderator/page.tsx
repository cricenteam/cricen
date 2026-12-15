'use client';
import React, { useState, useEffect } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { FiTrash2 } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';
export default function ClubModeratorPage() {
  const { t: __t } = useTranslation('common');
    const params: any = useParams();
    const searchParams = useSearchParams();
    const domain = params?.domain || '';
    const initialClubId = searchParams.get('club_id');
    const [clubs, setClubs] = useState<any>([]);
    const [teachers, setTeachers] = useState<any>([]);
    const [students, setStudents] = useState<any>([]);
    const [selectedClubId, setSelectedClubId] = useState<any>(initialClubId || '');
    const [selectedClubMembers, setSelectedClubMembers] = useState<any>([]);
    const [selectedClubChatMessages, setSelectedClubChatMessages] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const [assignedTeacherId, setAssignedTeacherId] = useState<any>('');
    const [assigning, setAssigning] = useState<any>(false);
    const [chatTitle, setChatTitle] = useState<any>('');
    const [chatDescription, setChatDescription] = useState<any>('');
    const [creatingChat, setCreatingChat] = useState<any>(false);
    const [chatMessageText, setChatMessageText] = useState<any>('');
    const [sendingMsg, setSendingMsg] = useState<any>(false);
    const [isAddMemberOpen, setIsAddMemberOpen] = useState<any>(false);
    const [newMemberStudentId, setNewMemberStudentId] = useState<any>('');
    const [newMemberRole, setNewMemberRole] = useState<any>('member');
    const [newMemberCanChat, setNewMemberCanChat] = useState<any>(true);
    const [addingMember, setAddingMember] = useState<any>(false);
    const [confirmDeleteMemberId, setConfirmDeleteMemberId] = useState<any>(null);
    const [deletingMemberId, setDeletingMemberId] = useState<any>(null);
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
    const loadData = async (targetClubId: any) => {
        setLoading(true);
        try {
            let url = `/api/${domain}/staff/panel/clubs/moderator`;
            if (targetClubId) {
                url += `?club_id=${targetClubId}`;
            }
            const res = await fetch(url);
            const data = await res.json();
            if (data.success) {
                setClubs(data.clubs || []);
                setTeachers(data.teachers || []);
                setStudents(data.students || []);
                const activeId = targetClubId || (data.clubs?.[0]?.id ? String(data.clubs[0].id) : '');
                setSelectedClubId(String(activeId));
                if (activeId) {
                    const activeClub = data.clubs.find((c: any) => String(c.id) === String(activeId));
                    if (activeClub) {
                        setAssignedTeacherId(activeClub.moderator_teacher_id ? String(activeClub.moderator_teacher_id) : '');
                        setChatTitle(activeClub.chat_box_title || `${activeClub.name} Official Chat`);
                    }
                }
                setSelectedClubMembers(data.selectedClubMembers || []);
                setSelectedClubChatMessages(data.selectedClubChatMessages || []);
            }
            else {
                showToast(data.error || 'Failed to load moderator details', true);
            }
        }
        catch (err: any) {
            console.error('Error loading moderator workstation:', err);
            showToast('Network error while loading moderator data.', true);
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        loadData(selectedClubId || initialClubId);
    }, [domain]);
    const handleClubSelect = (clubId: any) => {
        setSelectedClubId(clubId);
        loadData(clubId);
    };
    const currentClub = clubs.find((c: any) => String(c.id) === String(selectedClubId));
    const handleAssignModerator = async (e: any) => {
        e.preventDefault();
        if (!selectedClubId) {
            showToast('Please select a club first.', true);
            return;
        }
        setAssigning(true);
        try {
            const res = await fetch(`/api/${domain}/staff/panel/clubs/moderator`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'assign_moderator',
                    club_id: parseInt(selectedClubId, 10),
                    teacher_id: assignedTeacherId ? parseInt(assignedTeacherId, 10) : null,
                }),
            });
            const data = await res.json();
            if (data.success) {
                showToast(data.message || 'Moderator assigned successfully.');
                loadData(selectedClubId);
            }
            else {
                showToast(data.error || 'Failed to assign moderator.', true);
            }
        }
        catch (err: any) {
            console.error('Assign moderator error:', err);
            showToast('Network error while assigning moderator.', true);
        }
        finally {
            setAssigning(false);
        }
    };
    const handleCreateChatBox = async (e: any) => {
        e.preventDefault();
        if (!selectedClubId)
            return;
        setCreatingChat(true);
        try {
            const res = await fetch(`/api/${domain}/staff/panel/clubs/moderator`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'create_chat_box',
                    club_id: parseInt(selectedClubId, 10),
                    title: chatTitle.trim() || `${currentClub?.name || 'Club'} Official Chat`,
                    description: chatDescription.trim() || `Communication and live discussion for ${currentClub?.name}`,
                }),
            });
            const data = await res.json();
            if (data.success) {
                showToast(data.message || 'Chat Box created successfully.');
                loadData(selectedClubId);
            }
            else {
                showToast(data.error || 'Failed to create chat box', true);
            }
        }
        catch (err: any) {
            console.error('Create chat error:', err);
            showToast('Network error while creating chat box.', true);
        }
        finally {
            setCreatingChat(false);
        }
    };
    const handleToggleChatBox = async (newActiveStatus: any) => {
        if (!selectedClubId)
            return;
        try {
            const res = await fetch(`/api/${domain}/staff/panel/clubs/moderator`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'toggle_chat_box',
                    club_id: parseInt(selectedClubId, 10),
                    is_active: newActiveStatus,
                }),
            });
            const data = await res.json();
            if (data.success) {
                showToast(data.message || 'Chat box status updated.');
                loadData(selectedClubId);
            }
            else {
                showToast(data.error || 'Failed to update chat box status', true);
            }
        }
        catch (err: any) {
            console.error('Toggle chat error:', err);
            showToast('Network error.', true);
        }
    };
    const handleSendMessage = async (e: any) => {
        e.preventDefault();
        if (!chatMessageText.trim() || !selectedClubId)
            return;
        setSendingMsg(true);
        try {
            const res = await fetch(`/api/${domain}/staff/panel/clubs/chat`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    club_id: parseInt(selectedClubId, 10),
                    message: chatMessageText.trim(),
                    sender_name: currentClub?.moderator_name || 'Faculty Moderator',
                    sender_type: 'teacher',
                }),
            });
            const data = await res.json();
            if (data.success) {
                setChatMessageText('');
                loadData(selectedClubId);
            }
            else {
                showToast(data.error || 'Failed to send message', true);
            }
        }
        catch (err: any) {
            console.error('Send message error:', err);
            showToast('Network error while sending message', true);
        }
        finally {
            setSendingMsg(false);
        }
    };
    const handleAddMember = async (e: any) => {
        e.preventDefault();
        if (!selectedClubId || !newMemberStudentId) {
            showToast('Please select a student.', true);
            return;
        }
        setAddingMember(true);
        try {
            const res = await fetch(`/api/${domain}/staff/panel/clubs/moderator`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'add_member',
                    club_id: parseInt(selectedClubId, 10),
                    student_id: parseInt(newMemberStudentId, 10),
                    role: newMemberRole,
                    status: 'active',
                    can_access_chat: newMemberCanChat,
                }),
            });
            const data = await res.json();
            if (data.success) {
                showToast(data.message || 'Student enrolled successfully.');
                setIsAddMemberOpen(false);
                setNewMemberStudentId('');
                loadData(selectedClubId);
            }
            else {
                showToast(data.error || 'Failed to enroll student.', true);
            }
        }
        catch (err: any) {
            console.error('Add member error:', err);
            showToast('Network error while adding club member.', true);
        }
        finally {
            setAddingMember(false);
        }
    };
    const handleToggleMemberChat = async (memberId: any, currentAccess: any) => {
        try {
            const res = await fetch(`/api/${domain}/staff/panel/clubs/moderator`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'toggle_member_chat',
                    member_id: memberId,
                    can_access_chat: !currentAccess,
                }),
            });
            const data = await res.json();
            if (data.success) {
                showToast(data.message);
                loadData(selectedClubId);
            }
            else {
                showToast(data.error || 'Failed to update member chat access.', true);
            }
        }
        catch (err: any) {
            console.error('Toggle member chat error:', err);
            showToast('Network error.', true);
        }
    };
    const handleRemoveMember = async (memberId: any) => {
        setDeletingMemberId(memberId);
        try {
            const res = await fetch(`/api/${domain}/staff/panel/clubs/members?id=${memberId}`, {
                method: 'DELETE',
            });
            const data = await res.json();
            if (data.success) {
                showToast('Member removed from club.');
                setConfirmDeleteMemberId(null);
                loadData(selectedClubId);
            }
            else {
                showToast(data.error || 'Failed to remove member.', true);
            }
        }
        catch (err: any) {
            console.error('Remove member error:', err);
            showToast('Network error.', true);
        }
        finally {
            setDeletingMemberId(null);
        }
    };
    const hasChat = currentClub?.has_chat_box || currentClub?.chat_id;
    const isChatActive = (currentClub?.chat_box_status === 'active' || currentClub?.chat_is_active) && hasChat;
    return (<div className="w-full space-y-4">
      {toastMessage && (<div className="p-3 rounded text-xs bg-secondary/10 dark:bg-secondary/15 border border-secondary/30 dark:border-secondary/30 text-secondary-dark dark:text-secondary-light flex items-center justify-between shadow-2xs">
          <span>{toastMessage}</span>
          <span className="text-[10px] font-mono uppercase">{__t("OK")}</span>
        </div>)}
      {toastError && (<div className="p-3 rounded text-xs bg-primary/10 dark:bg-primary/15 border border-primary/30 dark:border-primary/30 text-primary-dark dark:text-primary-light flex items-center justify-between shadow-2xs">
          <span>{toastError}</span>
          <span className="text-[10px] font-mono uppercase">{__t("ERROR")}</span>
        </div>)}

      <div className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            {__t("Club Moderator & Chat Management")}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {__t("Assign faculty moderators, initialize official chat boxes, and manage student member chat authorization.")}</p>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap">
            {__t("Select Club")}{":"}</label>
          <select value={selectedClubId} onChange={(e: any) => handleClubSelect(e.target.value)} className="text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-medium focus:outline-hidden focus:ring-1 focus:ring-primary cursor-pointer">
            {clubs.map((c: any) => (<option key={c.id} value={c.id}>
                {c.name} ({c.category || 'General'})
              </option>))}
          </select>
        </div>
      </div>

      {loading ? (<div className="w-full p-12 text-center text-xs text-slate-400 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded">
          {__t("Loading moderator configuration workstation...")}</div>) : !currentClub ? (<div className="w-full p-8 text-center text-xs text-slate-400 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded">
          {__t("No clubs registered yet. Please create a club first.")}</div>) : (<div className="w-full space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {__t("Assigned Faculty Moderator")}</h3>
                  <p className="text-[11px] text-slate-500">
                    {__t("Faculty member responsible for guiding")}{' '}{currentClub.name}
                  </p>
                </div>
                <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium border ${currentClub.moderator_name
                ? 'bg-secondary/10 text-secondary-dark border-secondary/30 dark:bg-secondary/15 dark:text-secondary-light dark:border-secondary/30'
                : 'bg-primary/10 text-primary-dark border-primary/30 dark:bg-primary/15 dark:text-primary-light dark:border-primary/30'}`}>
                  {currentClub.moderator_name ? 'Assigned' : 'Vacant'}
                </span>
              </div>

              {currentClub.moderator_name ? (<div className="flex items-center gap-3 p-3 rounded border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
                  {currentClub.moderator_photo ? (<img src={currentClub.moderator_photo} alt={currentClub.moderator_name} className="w-10 h-10 rounded object-cover border border-slate-200 shrink-0"/>) : (<div className="w-10 h-10 rounded bg-primary/10 text-primary font-semibold text-xs flex items-center justify-center shrink-0 border border-primary/20">
                      {currentClub.moderator_name.slice(0, 2).toUpperCase()}
                    </div>)}
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {currentClub.moderator_name}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {currentClub.moderator_designation || 'Faculty Member'} {__t("&bull")}{";"}{' '}{currentClub.moderator_email}
                    </p>
                    {currentClub.moderator_phone && (<p className="text-[10px] text-slate-400 font-mono mt-0.5">
                        {__t("Tel")}{":"}{' '}{currentClub.moderator_phone}
                      </p>)}
                  </div>
                </div>) : (<div className="p-3 rounded border border-dashed border-slate-200 dark:border-slate-700 text-center text-xs text-slate-400">
                  {__t("No teacher is currently assigned as moderator for this club.")}</div>)}

              <form onSubmit={handleAssignModerator} className="space-y-3 pt-2">
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {__t("Assign Faculty Teacher")}</label>
                  <select value={assignedTeacherId} onChange={(e: any) => setAssignedTeacherId(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary cursor-pointer">
                    <option value="">Unassigned (Remove Moderator)</option>
                    {teachers.map((t: any) => (<option key={t.id} value={t.id}>
                        {t.name} {t.designation ? `(${t.designation})` : ''} - {t.email}
                      </option>))}
                  </select>
                </div>

                <div className="flex justify-end">
                  <button type="submit" disabled={assigning} className="px-3.5 py-1.5 rounded bg-primary hover:bg-primary-dark text-white text-xs font-medium cursor-pointer transition disabled:opacity-50">
                    {assigning ? 'Updating...' : 'Save Moderator Assignment'}
                  </button>
                </div>
              </form>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {__t("Club Live Chat Box")}</h3>
                  <p className="text-[11px] text-slate-500">
                    {__t("Real-time discussion box created by the assigned moderator")}</p>
                </div>
                <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium border ${isChatActive
                ? 'bg-secondary/10 text-secondary-dark border-secondary/30 dark:bg-secondary/15 dark:text-secondary-light dark:border-secondary/30'
                : hasChat
                    ? 'bg-primary/10 text-primary-dark border-primary/30 dark:bg-primary/15 dark:text-primary-light dark:border-primary/30'
                    : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'}`}>
                  {isChatActive ? 'Active' : hasChat ? 'Paused' : 'Not Created'}
                </span>
              </div>

              {!hasChat ? (<form onSubmit={handleCreateChatBox} className="space-y-3">
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {__t("Initialize a designated chat box for")}{' '}<strong>{currentClub.name}</strong>{". "}{__t("The assigned moderator teacher and approved members can communicate in real time")}{"."}</p>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                      {__t("Chat Box Title")}</label>
                    <input type="text" value={chatTitle} onChange={(e: any) => setChatTitle(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"/>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                      {__t("Room Description")}</label>
                    <input type="text" value={chatDescription} onChange={(e: any) => setChatDescription(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"/>
                  </div>
                  <div className="flex justify-end">
                    <button type="submit" disabled={creatingChat} className="px-3.5 py-1.5 rounded bg-primary hover:bg-primary-dark text-white text-xs font-medium cursor-pointer transition disabled:opacity-50">
                      {creatingChat ? 'Creating...' : '+ Create Chat Box'}
                    </button>
                  </div>
                </form>) : (<div className="space-y-3">
                  <div className="flex items-center justify-between p-3 rounded border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
                    <div>
                      <p className="text-xs font-semibold text-slate-900 dark:text-white">
                        {currentClub.chat_title || currentClub.chat_box_title || `${currentClub.name} Chat`}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {currentClub.chat_access_count || 0} members authorized to post &bull; Status: {currentClub.chat_box_status || 'active'}
                      </p>
                    </div>

                    <button onClick={() => handleToggleChatBox(!isChatActive)} className={`px-3 py-1 rounded text-xs font-medium border cursor-pointer transition ${isChatActive
                    ? 'border-primary/30 text-primary-dark hover:bg-primary/10 dark:border-primary/30 dark:text-primary-light'
                    : 'border-secondary/30 text-secondary-dark hover:bg-secondary/10 dark:border-secondary/30 dark:text-secondary-light'}`}>
                      {isChatActive ? 'Pause Chat' : 'Resume Chat'}
                    </button>
                  </div>

                  <div className="border border-slate-200 dark:border-slate-800 rounded p-3 h-44 overflow-y-auto space-y-2 bg-slate-50 dark:bg-slate-950/40">
                    {selectedClubChatMessages.length === 0 ? (<p className="text-center text-[11px] text-slate-400 pt-12">
                        {__t("No messages exchanged yet. Send the first announcement below.")}</p>) : (selectedClubChatMessages.map((msg: any) => (<div key={msg.id} className="text-xs space-y-0.5">
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-slate-800 dark:text-slate-200 text-[11px]">
                              {msg.sender_name}
                            </span>
                            <span className="text-[9px] uppercase px-1 py-0.2 rounded bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                              {msg.sender_type}
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono">
                              {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                          <p className="text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded px-2.5 py-1 text-[11px]">
                            {msg.message}
                          </p>
                        </div>)))}
                  </div>

                  <form onSubmit={handleSendMessage} className="flex gap-2">
                    <input type="text" value={chatMessageText} onChange={(e: any) => setChatMessageText(e.target.value)} className="flex-1 px-3 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"/>
                    <button type="submit" disabled={sendingMsg || !chatMessageText.trim()} className="px-3.5 py-1.5 rounded bg-primary hover:bg-primary-dark text-white text-xs font-medium cursor-pointer transition disabled:opacity-50">
                      {sendingMsg ? 'Posting...' : 'Send'}
                    </button>
                  </form>
                </div>)}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  {__t("Club Members & Chat Access Control")}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {__t("The moderator can add students to the club and grant or revoke their access to the live chat box.")}</p>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-mono text-slate-500">
                  {selectedClubMembers.length} Members ({selectedClubMembers.filter((m: any) => m.can_access_chat).length} {__t("Chat Authorized")}{")"}</span>
                <button onClick={() => setIsAddMemberOpen(!isAddMemberOpen)} className="px-3 py-1.5 rounded text-xs font-medium bg-primary hover:bg-primary-dark text-white cursor-pointer transition">
                  {isAddMemberOpen ? 'Close Form' : '+ Add Club Member'}
                </button>
              </div>
            </div>

            {isAddMemberOpen && (<div className="bg-slate-50 dark:bg-slate-800/50 border border-primary/30 rounded p-4 shadow-xs space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-700">
                  <h4 className="text-xs font-semibold text-slate-900 dark:text-white">
                    {__t("Enroll Student into")}{' '}{currentClub.name}
                  </h4>
                  <button onClick={() => setIsAddMemberOpen(false)} className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer">
                    {__t("Cancel")}</button>
                </div>

                <form onSubmit={handleAddMember} className="space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                        {__t("Select Student")}{" *"}</label>
                      <select required value={newMemberStudentId} onChange={(e: any) => setNewMemberStudentId(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary cursor-pointer">
                        <option value="">{__t("Select an enrolled student...")}</option>
                        {students.map((s: any) => (<option key={s.id} value={s.id}>
                            {s.name} ({s.registration_no || `Roll: ${s.roll_no}`}) - {s.class_name || 'Class'}
                          </option>))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                        {__t("Club Position / Role")}</label>
                      <select value={newMemberRole} onChange={(e: any) => setNewMemberRole(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary cursor-pointer">
                        <option value="member">{__t("General Member")}</option>
                        <option value="executive">{__t("Executive Committee Member")}</option>
                        <option value="president">{__t("President")}</option>
                        <option value="general_secretary">{__t("General Secretary")}</option>
                        <option value="treasurer">{__t("Treasurer")}</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <div className="flex items-center gap-2">
                      <input type="checkbox" id="newMemberCanChat" checked={newMemberCanChat} onChange={(e: any) => setNewMemberCanChat(e.target.checked)} className="rounded border-slate-300 text-primary focus:ring-primary cursor-pointer"/>
                      <label htmlFor="newMemberCanChat" className="text-xs font-medium text-slate-900 dark:text-white cursor-pointer">
                        {__t("Grant Access to Club Chat Box")}</label>
                    </div>

                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => setIsAddMemberOpen(false)} className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 cursor-pointer">
                        {__t("Cancel")}</button>
                      <button type="submit" disabled={addingMember} className="px-4 py-1.5 rounded bg-primary hover:bg-primary-dark text-white text-xs font-medium cursor-pointer transition disabled:opacity-50">
                        {addingMember ? 'Enrolling...' : 'Enroll Student'}
                      </button>
                    </div>
                  </div>
                </form>
              </div>)}

            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded">
              <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300 divide-y divide-slate-200 dark:divide-slate-800">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-semibold text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="px-3 py-2">{__t("Student Name")}</th>
                    <th className="px-3 py-2">{__t("Reg No / Roll")}</th>
                    <th className="px-3 py-2">{__t("Class")}</th>
                    <th className="px-3 py-2">{__t("Club Role")}</th>
                    <th className="px-3 py-2 text-center">{__t("Chat Box Access")}</th>
                    <th className="px-3 py-2">{__t("Membership Status")}</th>
                    <th className="px-3 py-2 text-right">{__t("Actions")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-normal">
                  {selectedClubMembers.length === 0 ? (<tr>
                      <td colSpan={7} className="px-3 py-8 text-center text-slate-400">
                        {__t("No student members added to this club yet. Click \"+ Add Club Member\" to enroll members.")}</td>
                    </tr>) : (selectedClubMembers.map((member: any) => (<tr key={member.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="px-3 py-2 font-medium text-slate-900 dark:text-white">
                          {member.student_name || `Student #${member.student_id}`}
                        </td>
                        <td className="px-3 py-2 font-mono text-[11px] text-slate-500">
                          {member.registration_no || member.roll_no || '—'}
                        </td>
                        <td className="px-3 py-2 text-slate-500">
                          {member.class_name || 'General'}
                        </td>
                        <td className="px-3 py-2">
                          <span className="capitalize font-medium text-slate-700 dark:text-slate-300">
                            {member.role?.replace('_', ' ') || 'member'}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-center">
                          <button onClick={() => handleToggleMemberChat(member.id, member.can_access_chat)} className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium border cursor-pointer transition ${member.can_access_chat
                    ? 'bg-secondary/10 text-secondary-dark border-secondary/30 dark:bg-secondary/15 dark:text-secondary-light dark:border-secondary/30 hover:bg-secondary/10'
                    : 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 hover:bg-slate-200'}`} title={__t("Click to toggle chat box access")}>
                            {member.can_access_chat ? 'Granted (Can Chat)' : 'Restricted (No Chat)'}
                          </button>
                        </td>
                        <td className="px-3 py-2">
                          <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-medium border capitalize ${member.status === 'active'
                    ? 'bg-secondary/10 text-secondary-dark border-secondary/30 dark:bg-secondary/15 dark:text-secondary-light dark:border-secondary/30'
                    : 'bg-primary/10 text-primary-dark border-primary/30'}`}>
                            {member.status}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right">
                          {confirmDeleteMemberId === member.id ? (<div className="inline-flex items-center gap-1.5 bg-primary/10 dark:bg-primary/15 border border-primary/30 dark:border-primary/30 p-1 rounded">
                              <span className="text-[10px] text-primary-dark dark:text-primary-light">{__t("Remove?")}</span>
                              <button onClick={() => handleRemoveMember(member.id)} disabled={deletingMemberId === member.id} className="px-1.5 py-0.5 bg-primary text-white text-[10px] rounded cursor-pointer">
                                {__t("Yes")}</button>
                              <button onClick={() => setConfirmDeleteMemberId(null)} className="px-1.5 py-0.5 border border-slate-300 text-slate-600 text-[10px] rounded cursor-pointer">
                                {__t("No")}</button>
                            </div>) : (<button onClick={() => setConfirmDeleteMemberId(member.id)} className="p-1 rounded text-primary hover:bg-primary/10 dark:hover:bg-primary/15 cursor-pointer inline-flex items-center" title={__t("Remove Member")}>
                              <FiTrash2 className="text-xs"/>
                            </button>)}
                        </td>
                      </tr>)))}
                </tbody>
              </table>
            </div>
          </div>
        </div>)}
    </div>);
}
