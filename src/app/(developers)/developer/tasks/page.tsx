'use client';
import { useState, useEffect, useContext } from 'react';
import Link from 'next/link';
import { Context } from 'src/component/helper/Context';
import LoadingScreen from 'src/component/common/LoadingScreen';
import { FiCheckCircle, FiClock, FiPlus, FiX, FiTrash2, FiMessageSquare, FiUser, FiShield, FiArrowLeft, FiRefreshCw, FiCalendar, FiAlertCircle } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';
export default function DeveloperTasksPage() {
  const { t: __t } = useTranslation('common');
    const { user } = useContext<any>(Context);
    const permissions = Array.isArray(user?.permissions) ? user.permissions : [];
    const isOwner = Number(user?.id) === 1 || String(user?.email).toLowerCase() === 'tanvir004006@gmail.com' || permissions.includes('*');
    const isAuthorized = isOwner || permissions.includes('tasks') || permissions.includes('task');
    const [tasks, setTasks] = useState<any>([]);
    const [developers, setDevelopers] = useState<any>([]);
    const [canManage, setCanManage] = useState<any>(false);
    const [loading, setLoading] = useState<any>(true);
    const [confirmInlineDeleteKey, setConfirmInlineDeleteKey] = useState<any>(null);
    const [statusFilter, setStatusFilter] = useState<any>('ALL');
    const [priorityFilter, setPriorityFilter] = useState<any>('ALL');
    const [assigneeFilter, setAssigneeFilter] = useState<any>('ALL');
    const [viewMode, setViewMode] = useState<any>('board');
    const [selectedTask, setSelectedTask] = useState<any>(null);
    const [taskComments, setTaskComments] = useState<any>([]);
    const [commentInput, setCommentInput] = useState<any>('');
    const [postingComment, setPostingComment] = useState<any>(false);
    const [showCreatePanel, setShowCreatePanel] = useState<any>(false);
    const [createForm, setCreateForm] = useState<any>({
        title: '',
        description: '',
        status: 'TODO',
        priority: 'MEDIUM',
        assigned_to_developer_id: '',
        due_date: '',
    });
    const [savingTask, setSavingTask] = useState<any>(false);
    const fetchTasks = async (showLoading: any = true) => {
        try {
            if (showLoading)
                setLoading(true);
            const params = new URLSearchParams();
            if (statusFilter !== 'ALL')
                params.append('status', statusFilter as any);
            if (priorityFilter !== 'ALL')
                params.append('priority', priorityFilter as any);
            if (assigneeFilter !== 'ALL')
                params.append('assigned_to', assigneeFilter as any);
            const res = await fetch(`/api/marketing/developer/tasks?${params.toString()}`);
            const data = await res.json();
            if (data.success) {
                setTasks(data.tasks || []);
                setDevelopers(data.developers || []);
                setCanManage(Boolean(data.canManage));
            }
        }
        catch (err: any) {
            console.error(err);
        }
        finally {
            setLoading(false);
        }
    };
    const openTaskDetail = async (task: any) => {
        setSelectedTask(task);
        try {
            const res = await fetch(`/api/marketing/developer/tasks/${task.id}/comments`);
            const data = await res.json();
            if (data.success) {
                setTaskComments(data.comments || []);
            }
        }
        catch (err: any) {
            console.error(err);
        }
    };
    useEffect(() => {
        if (isAuthorized) {
            fetchTasks();
        }
    }, [statusFilter, priorityFilter, assigneeFilter, isAuthorized]);
    const handleCreateTask = async (e: any) => {
        e.preventDefault();
        try {
            setSavingTask(true);
            const res = await fetch('/api/marketing/developer/tasks', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(createForm),
            });
            const data = await res.json();
            if (data.success) {
                setShowCreatePanel(false);
                setCreateForm({
                    title: '',
                    description: '',
                    status: 'TODO',
                    priority: 'MEDIUM',
                    assigned_to_developer_id: '',
                    due_date: '',
                });
                fetchTasks(false);
            }
            else {
                console.warn(data.error || 'Failed to create task');
            }
        }
        catch (err: any) {
            console.warn(err.message);
        }
        finally {
            setSavingTask(false);
        }
    };
    const handleUpdateStatus = async (taskId: any, newStatus: any) => {
        try {
            const res = await fetch(`/api/marketing/developer/tasks/${taskId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: newStatus }),
            });
            const data = await res.json();
            if (data.success) {
                if (selectedTask && selectedTask.id === taskId) {
                    setSelectedTask({ ...selectedTask, status: newStatus });
                }
                fetchTasks(false);
            }
        }
        catch (err: any) {
            console.error(err);
        }
    };
    const handleDeleteTask = async (taskId: any) => {
        
        try {
            const res = await fetch(`/api/marketing/developer/tasks/${taskId}`, { method: 'DELETE' });
            const data = await res.json();
            if (data.success) {
                if (selectedTask?.id === taskId)
                    setSelectedTask(null);
                fetchTasks(false);
            }
            else {
                console.warn(data.error || 'Failed to delete task');
            }
        }
        catch (err: any) {
            console.warn(err.message);
        }
    };
    const handlePostComment = async (e: any) => {
        e.preventDefault();
        if (!selectedTask || !commentInput.trim())
            return;
        try {
            setPostingComment(true);
            const res = await fetch(`/api/marketing/developer/tasks/${selectedTask.id}/comments`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ comment: commentInput.trim() }),
            });
            const data = await res.json();
            if (data.success) {
                setTaskComments((prev: any) => [...prev, data.comment]);
                setCommentInput('');
            }
        }
        catch (err: any) {
            console.error(err);
        }
        finally {
            setPostingComment(false);
        }
    };
    const handleDeleteComment = async (commentId: any) => {
        
        try {
            const res = await fetch(`/api/marketing/developer/tasks/${selectedTask.id}/comments?comment_id=${commentId}`, {
                method: 'DELETE',
            });
            const data = await res.json();
            if (data.success) {
                setTaskComments((prev: any) => prev.filter((c: any) => c.id !== commentId));
            }
        }
        catch (err: any) {
            console.error(err);
        }
    };
    const getPriorityStyle = (priority: any) => {
        switch (String(priority || '').toUpperCase()) {
            case 'URGENT':
                return 'bg-secondary/10 text-secondary border-secondary/25 dark:bg-secondary/90 dark:text-secondary dark:border-secondary';
            case 'HIGH':
                return 'bg-secondary/10 text-secondary border-secondary/25 dark:bg-secondary/90 dark:text-secondary dark:border-secondary';
            case 'MEDIUM':
                return 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
            case 'LOW':
                return 'bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800/60 dark:text-slate-400 dark:border-slate-700';
            default:
                return 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
        }
    };
    if (!isAuthorized && user) {
        return (<div className="min-h-[60vh] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-secondary/25 dark:border-secondary rounded p-6 text-center">
          <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-secondary/10 dark:bg-secondary/90 text-secondary flex items-center justify-center text-xl">
            <FiShield />
          </div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-1">{__t("Access Restricted")}</h2>
          <p className="text-xs text-slate-500 mb-4">{__t("You require task management permissions to access this board.")}</p>
          <Link href="/developer/overview" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-medium">
            <FiArrowLeft /> {__t("Return to Overview")}</Link>
        </div>
      </div>);
    }
    const COLUMNS = [
        { key: 'TODO', label: 'To Do' },
        { key: 'IN_PROGRESS', label: 'In Progress' },
        { key: 'IN_REVIEW', label: 'In Review' },
        { key: 'COMPLETED', label: 'Completed' },
    ];
    return (<div className="w-full space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-base font-semibold text-slate-900 dark:text-white">
              {__t("Team Sprints & Task Board")}</h1>

          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {__t("Sprint tracking, task delegation, and cross-team comments for all platform developers.")}</p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex bg-slate-100 dark:bg-slate-800 p-0.5 rounded text-xs font-medium">
            <button type="button" onClick={() => setViewMode('board')} className={`px-2.5 py-1 rounded transition-colors cursor-pointer ${viewMode === 'board'
            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs font-semibold'
            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}`}>
              {__t("Kanban")}</button>
            <button type="button" onClick={() => setViewMode('list')} className={`px-2.5 py-1 rounded transition-colors cursor-pointer ${viewMode === 'list'
            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs font-semibold'
            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}`}>
              {__t("List")}</button>
          </div>

          <button type="button" onClick={() => fetchTasks(true)} className="p-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs cursor-pointer" title={__t("Refresh Tasks")}>
            <FiRefreshCw />
          </button>

          {canManage && (<button type="button" onClick={() => setShowCreatePanel(!showCreatePanel)} className="px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 text-xs font-medium transition-colors cursor-pointer inline-flex items-center gap-1.5">
              <FiPlus />
              <span>{showCreatePanel ? 'Close Form' : 'New Task'}</span>
            </button>)}
        </div>
      </div>

      {showCreatePanel && (<div className="bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{__t("Create New Team Task")}</h3>
              <p className="text-[11px] text-slate-500">{__t("Add a ticket to the sprint board and assign to a developer")}</p>
            </div>
            <button type="button" onClick={() => setShowCreatePanel(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs cursor-pointer">
              {__t("Close")}</button>
          </div>

          <form onSubmit={handleCreateTask} className="space-y-3 text-xs">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {__t("Task Title")}{" *"}</label>
              <input type="text" required value={createForm.title} onChange={(e: any) => setCreateForm({ ...createForm, title: e.target.value })} className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-slate-800"/>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {__t("Description & Acceptance Criteria")}</label>
              <textarea rows={3} value={createForm.description} onChange={(e: any) => setCreateForm({ ...createForm, description: e.target.value })} className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded p-3 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-slate-800"/>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{__t("Priority")}</label>
                <select value={createForm.priority} onChange={(e: any) => setCreateForm({ ...createForm, priority: e.target.value })} className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none">
                  <option value="LOW">{__t("Low")}</option>
                  <option value="MEDIUM">{__t("Medium")}</option>
                  <option value="HIGH">{__t("High")}</option>
                  <option value="URGENT">{__t("Urgent")}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{__t("Due Date")}</label>
                <input type="date" value={createForm.due_date} onChange={(e: any) => setCreateForm({ ...createForm, due_date: e.target.value })} className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none font-mono"/>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{__t("Assign Developer")}</label>
                <select value={createForm.assigned_to_developer_id} onChange={(e: any) => setCreateForm({ ...createForm, assigned_to_developer_id: e.target.value })} className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none">
                  <option value="">{__t("Unassigned")}</option>
                  {developers.map((dev: any) => (<option key={dev.id} value={dev.id}>
                      {dev.name} ({dev.role || 'Developer'})
                    </option>))}
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button type="button" onClick={() => setShowCreatePanel(false)} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium cursor-pointer">
                {__t("Cancel")}</button>
              <button type="submit" disabled={savingTask} className="px-4 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 text-xs font-semibold disabled:opacity-50 cursor-pointer">
                {savingTask ? 'Creating...' : 'Create Task'}
              </button>
            </div>
          </form>
        </div>)}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-slate-600 dark:text-slate-400">{__t("Filter")}{":"}</span>
          <button type="button" onClick={() => setAssigneeFilter(assigneeFilter === 'me' ? 'ALL' : 'me')} className={`px-2.5 py-1 rounded font-medium transition-colors cursor-pointer ${assigneeFilter === 'me'
            ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
            : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'}`}>
            {__t("My Assigned Tasks")}</button>

          <select aria-label={__t("Filter by Priority")} value={priorityFilter} onChange={(e: any) => setPriorityFilter(e.target.value)} className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-2.5 py-1 text-xs text-slate-900 dark:text-white focus:outline-none">
            <option value="ALL">{__t("All Priorities")}</option>
            <option value="URGENT">{__t("Urgent")}</option>
            <option value="HIGH">{__t("High")}</option>
            <option value="MEDIUM">{__t("Medium")}</option>
            <option value="LOW">{__t("Low")}</option>
          </select>

          <select aria-label={__t("Filter by Status")} value={statusFilter} onChange={(e: any) => setStatusFilter(e.target.value)} className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-2.5 py-1 text-xs text-slate-900 dark:text-white focus:outline-none">
            <option value="ALL">{__t("All Statuses")}</option>
            <option value="TODO">{__t("To Do")}</option>
            <option value="IN_PROGRESS">{__t("In Progress")}</option>
            <option value="IN_REVIEW">{__t("In Review")}</option>
            <option value="COMPLETED">{__t("Completed")}</option>
          </select>
        </div>

        <div className="text-xs text-slate-500 font-medium font-mono">
          {tasks.length} {__t("total tasks")}</div>
      </div>

      {loading ? (<div className="py-16 text-center">
          <LoadingScreen fullScreen={false} size="sm" label="Loading tasks..."/>
        </div>) : viewMode === 'board' ? (<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {COLUMNS.map((col: any) => {
                const colTasks = tasks.filter((t: any) => String(t.status || '').toUpperCase() === col.key);
                return (<div key={col.key} className="bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 rounded p-3 flex flex-col min-h-[420px]">
                <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-slate-200 dark:border-slate-700">
                  <span className="font-semibold text-xs text-slate-900 dark:text-white">
                    {col.label}
                  </span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold">
                    {colTasks.length}
                  </span>
                </div>

                <div className="space-y-2.5 flex-1 overflow-y-auto">
                  {colTasks.length === 0 ? (<div className="py-8 text-center text-slate-400 text-xs">
                      {__t("No tasks in")}{' '}{col.label.toLowerCase()}
                    </div>) : (colTasks.map((task: any) => (<div key={task.id} onClick={() => openTaskDetail(task)} className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600 rounded shadow-xs cursor-pointer space-y-2 transition-all">
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-semibold text-xs text-slate-900 dark:text-white line-clamp-2">
                            {task.title}
                          </span>
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase border shrink-0 ${getPriorityStyle(task.priority)}`}>
                            {task.priority || 'MED'}
                          </span>
                        </div>

                        {task.description && (<p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                            {task.description}
                          </p>)}

                        <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-[10px] text-slate-500">
                          <div className="flex items-center gap-1">
                            <FiUser className="text-[11px]"/>
                            <span className="truncate max-w-[90px]">
                              {task.assignee_name || 'Unassigned'}
                            </span>
                          </div>

                          <div className="flex items-center gap-2 font-mono">
                            {task.due_date && (<span className="flex items-center gap-0.5">
                                <FiCalendar className="text-[10px]"/>
                                {new Date(task.due_date).toLocaleDateString()}
                              </span>)}
                            <span className="flex items-center gap-0.5 text-slate-400">
                              <FiMessageSquare className="text-[10px]"/>
                              {task.comments_count || 0}
                            </span>
                          </div>
                        </div>
                      </div>)))}
                </div>
              </div>);
            })}
        </div>) : (<div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 text-[10px] uppercase font-semibold">
                <th className="p-3">{__t("Task Title")}</th>
                <th className="p-3">{__t("Status")}</th>
                <th className="p-3">{__t("Priority")}</th>
                <th className="p-3">{__t("Assignee")}</th>
                <th className="p-3">{__t("Due Date")}</th>
                <th className="p-3 text-right">{__t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {tasks.length === 0 ? (<tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    {__t("No tasks match the filter criteria.")}</td>
                </tr>) : (tasks.map((task: any) => (<tr key={task.id} onClick={() => openTaskDetail(task)} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer">
                    <td className="p-3 font-semibold text-slate-900 dark:text-white">
                      {task.title}
                    </td>
                    <td className="p-3">
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold uppercase bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        {task.status}
                      </span>
                    </td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${getPriorityStyle(task.priority)}`}>
                        {task.priority || 'MEDIUM'}
                      </span>
                    </td>
                    <td className="p-3 text-slate-700 dark:text-slate-300">
                      {task.assignee_name || 'Unassigned'}
                    </td>
                    <td className="p-3 font-mono text-slate-500">
                      {task.due_date ? new Date(task.due_date).toLocaleDateString() : '—'}
                    </td>
                    <td className="p-3 text-right">
                      <button type="button" onClick={(e: any) => {
                    e.stopPropagation();
                    handleDeleteTask(task.id);
                }} className="text-secondary hover:text-secondary p-1 cursor-pointer" title={__t("Delete task")}>
                        <FiTrash2 />
                      </button>
                    </td>
                  </tr>)))}
            </tbody>
          </table>
        </div>)}

      {selectedTask && (<div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold">
                  {__t("Task #")}{selectedTask.id}
                </span>
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${getPriorityStyle(selectedTask.priority)}`}>
                  {selectedTask.priority || 'MEDIUM'}
                </span>
              </div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">{selectedTask.title}</h2>
            </div>

            <div className="flex items-center gap-2">
              {confirmInlineDeleteKey === ("handleDeleteTask:" + String(selectedTask.id)) ? (<span className="inline-flex items-center gap-1"><button type="button" onClick={() => { handleDeleteTask(selectedTask.id); setConfirmInlineDeleteKey(null); }} className="px-2 py-0.5 rounded bg-secondary text-white text-[11px] font-medium cursor-pointer">{__t("Confirm")}</button><button type="button" onClick={() => setConfirmInlineDeleteKey(null)} className="px-2 py-0.5 rounded border border-slate-300 text-slate-600 text-[11px] cursor-pointer">{__t("Cancel")}</button></span>) : (<button type="button" onClick={() => setConfirmInlineDeleteKey("handleDeleteTask:" + String(selectedTask.id))} className="p-1.5 rounded border border-secondary/25 text-secondary hover:bg-secondary/10 dark:border-secondary dark:hover:bg-secondary/90 text-xs cursor-pointer" title={__t("Delete task")}>
                <FiTrash2 />
              </button>)}
              <button type="button" onClick={() => setSelectedTask(null)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs cursor-pointer px-2 py-1">
                {__t("Close Panel")}</button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2 space-y-4 text-xs">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                  {__t("Description")}</label>
                <div className="p-3 rounded bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                  {selectedTask.description || 'No detailed description provided.'}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Discussion &amp; Comments ({taskComments.length})
                  </label>
                </div>

                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {taskComments.length === 0 ? (<div className="py-4 text-center text-slate-400 text-xs">
                      {__t("No comments posted on this task yet.")}</div>) : (taskComments.map((c: any) => (<div key={c.id} className="p-2.5 rounded bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 space-y-1">
                        <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                          <span className="font-semibold text-slate-700 dark:text-slate-300">
                            {c.author_name || 'Developer'}
                          </span>
                          <div className="flex items-center gap-2">
                            <span>{new Date(c.created_at).toLocaleDateString()}</span>
                            {confirmInlineDeleteKey === ("handleDeleteComment:" + String(c.id)) ? (<span className="inline-flex items-center gap-1"><button type="button" onClick={() => { handleDeleteComment(c.id); setConfirmInlineDeleteKey(null); }} className="px-2 py-0.5 rounded bg-secondary text-white text-[11px] font-medium cursor-pointer">{__t("Confirm")}</button><button type="button" onClick={() => setConfirmInlineDeleteKey(null)} className="px-2 py-0.5 rounded border border-slate-300 text-slate-600 text-[11px] cursor-pointer">{__t("Cancel")}</button></span>) : (<button type="button" onClick={() => setConfirmInlineDeleteKey("handleDeleteComment:" + String(c.id))} className="text-secondary hover:text-secondary cursor-pointer" title={__t("Delete comment")}>
                              ✕
                            </button>)}
                          </div>
                        </div>
                        <p className="text-xs text-slate-800 dark:text-slate-200">{c.comment}</p>
                      </div>)))}
                </div>

                <form onSubmit={handlePostComment} className="flex gap-2 pt-2">
                  <input type="text" aria-label={__t("Add a task comment")} value={commentInput} onChange={(e: any) => setCommentInput(e.target.value)} className="flex-1 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-slate-800"/>
                  <button type="submit" disabled={postingComment || !commentInput.trim()} className="px-4 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 text-xs font-semibold disabled:opacity-50 cursor-pointer">
                    {postingComment ? 'Posting...' : 'Comment'}
                  </button>
                </form>
              </div>
            </div>

            <div className="space-y-3 p-4 rounded bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 text-xs">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                  {__t("Change Status")}</label>
                <select aria-label={__t("Change Task Status")} value={String(selectedTask.status).toUpperCase()} onChange={(e: any) => handleUpdateStatus(selectedTask.id, e.target.value)} className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-900 dark:text-white font-semibold focus:outline-none">
                  <option value="TODO">{__t("To Do")}</option>
                  <option value="IN_PROGRESS">{__t("In Progress")}</option>
                  <option value="IN_REVIEW">{__t("In Review")}</option>
                  <option value="COMPLETED">{__t("Completed")}</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">
                  {__t("Assigned Developer")}</label>
                <div className="font-semibold text-slate-900 dark:text-white">
                  {selectedTask.assignee_name || 'Unassigned'}
                </div>
                <div className="text-[11px] text-slate-400 font-mono">{selectedTask.assignee_email || ''}</div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">
                  {__t("Due Date")}</label>
                <div className="font-mono text-slate-700 dark:text-slate-300">
                  {selectedTask.due_date ? new Date(selectedTask.due_date).toLocaleDateString() : 'None set'}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">
                  {__t("Created Date")}</label>
                <div className="font-mono text-slate-500">
                  {selectedTask.created_at ? new Date(selectedTask.created_at).toLocaleDateString() : '—'}
                </div>
              </div>
            </div>
          </div>
        </div>)}
    </div>);
}
