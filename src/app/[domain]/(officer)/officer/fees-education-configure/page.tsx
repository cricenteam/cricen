'use client';
import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { FiDollarSign, FiPlus, FiFilter, FiSearch, FiEdit2, FiTrash2, FiCheckCircle, FiAlertCircle, FiRefreshCw, FiX, FiLayers, FiCalendar, FiClock, FiCheck, } from 'react-icons/fi';
export default function FeesEducationConfigurePage() {
    const params: any = useParams();
    const domain = params?.domain || '';
    const [fees, setFees] = useState<any>([]);
    const [meta, setMeta] = useState<any>({ classes: [], sessions: [], feeTypes: [], frequencies: [] });
    const [loading, setLoading] = useState<any>(true);
    const [saving, setSaving] = useState<any>(false);
    const [feedback, setFeedback] = useState<any>(null);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [selectedClass, setSelectedClass] = useState<any>('all');
    const [selectedStatus, setSelectedStatus] = useState<any>('all');
    const [isModalOpen, setIsModalOpen] = useState<any>(false);
    const [editingFee, setEditingFee] = useState<any>(null);
    const [formData, setFormData] = useState<any>({
        class_id: '',
        session_id: '',
        fee_title: '',
        fee_type: 'tuition',
        frequency: 'monthly',
        amount: '',
        late_fee: '0',
        due_day_of_month: '10',
        description: '',
        status: 'active',
    });
    const loadData = async () => {
        if (!domain)
            return;
        setLoading(true);
        try {
            const [metaRes, feesRes] = await Promise.all([
                fetch(`/api/${domain}/fees/education/meta`),
                fetch(`/api/${domain}/fees/education`),
            ]);
            if (metaRes.ok) {
                const metaJson = await metaRes.json();
                if (metaJson.success) {
                    setMeta({
                        classes: metaJson.classes || [],
                        sessions: metaJson.sessions || [],
                        feeTypes: metaJson.feeTypes || [],
                        frequencies: metaJson.frequencies || [],
                    });
                }
            }
            if (feesRes.ok) {
                const feesJson = await feesRes.json();
                if (feesJson.success) {
                    setFees(feesJson.data || []);
                }
            }
        }
        catch (err: any) {
            console.error('Error loading fee configuration data:', err);
            showFeedback('error', 'Network error loading fee configuration data.');
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        if (domain) {
            loadData();
        }
    }, [domain]);
    const showFeedback = (type: any, message: any) => {
        setFeedback({ type, message });
        setTimeout(() => setFeedback(null), 4000);
    };
    const handleOpenModal = (fee: any = null) => {
        if (fee) {
            setEditingFee(fee);
            setFormData({
                class_id: fee.class_id || '',
                session_id: fee.session_id || '',
                fee_title: fee.fee_title || '',
                fee_type: fee.fee_type || 'tuition',
                frequency: fee.frequency || 'monthly',
                amount: fee.amount || '',
                late_fee: fee.late_fee || '0',
                due_day_of_month: fee.due_day_of_month || '10',
                description: fee.description || '',
                status: fee.status || 'active',
            });
        }
        else {
            setEditingFee(null);
            setFormData({
                class_id: meta.classes[0]?.id || '',
                session_id: meta.sessions[0]?.id || '',
                fee_title: '',
                fee_type: 'tuition',
                frequency: 'monthly',
                amount: '',
                late_fee: '0',
                due_day_of_month: '10',
                description: '',
                status: 'active',
            });
        }
        setIsModalOpen(true);
    };
    const handleCloseModal = () => {
        setIsModalOpen(false);
        setEditingFee(null);
    };
    const handleSubmit = async (e: any) => {
        e.preventDefault();
        if (!formData.class_id) {
            showFeedback('error', 'Please select a class.');
            return;
        }
        if (!formData.fee_title.trim()) {
            showFeedback('error', 'Please enter a fee title.');
            return;
        }
        if (!formData.amount || parseFloat(formData.amount) < 0) {
            showFeedback('error', 'Please enter a valid fee amount.');
            return;
        }
        setSaving(true);
        try {
            const url = `/api/${domain}/fees/education`;
            const method = editingFee ? 'PUT' : 'POST';
            const payload = editingFee ? { ...formData, id: editingFee.id } : formData;
            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const resJson = await res.json();
            if (res.ok && resJson.success) {
                showFeedback('success', resJson.message || 'Saved successfully.');
                handleCloseModal();
                loadData();
            }
            else {
                showFeedback('error', resJson.error || 'Failed to save fee structure.');
            }
        }
        catch (err: any) {
            console.error('Error saving fee:', err);
            showFeedback('error', 'Network error occurred while saving.');
        }
        finally {
            setSaving(false);
        }
    };
    const handleDelete = async (id: any) => {
        if (!true)
            return;
        try {
            const res = await fetch(`/api/${domain}/fees/education?id=${id}`, { method: 'DELETE' });
            const resJson = await res.json();
            if (res.ok && resJson.success) {
                showFeedback('success', resJson.message || 'Fee configuration removed.');
                loadData();
            }
            else {
                showFeedback('error', resJson.error || 'Failed to delete.');
            }
        }
        catch (err: any) {
            showFeedback('error', 'Network error deleting fee structure.');
        }
    };
    const handleToggleStatus = async (fee: any) => {
        const nextStatus = fee.status === 'active' ? 'inactive' : 'active';
        try {
            const res = await fetch(`/api/${domain}/fees/education`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: fee.id, status: nextStatus }),
            });
            const resJson = await res.json();
            if (res.ok && resJson.success) {
                showFeedback('success', `Status updated to ${nextStatus}.`);
                loadData();
            }
            else {
                showFeedback('error', resJson.error || 'Failed to update status.');
            }
        }
        catch (err: any) {
            showFeedback('error', 'Network error toggling status.');
        }
    };
    const filteredFees = fees.filter((f: any) => {
        const matchSearch = !searchTerm ||
            f.fee_title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            f.class_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            f.fee_type?.toLowerCase().includes(searchTerm.toLowerCase());
        const matchClass = selectedClass === 'all' || String(f.class_id) === String(selectedClass);
        const matchStatus = selectedStatus === 'all' || f.status === selectedStatus;
        return matchSearch && matchClass && matchStatus;
    });
    const totalConfigs = fees.length;
    const activeConfigs = fees.filter((f: any) => f.status === 'active').length;
    const totalClassesConfigured = new Set(fees.map((f: any) => f.class_id)).size;
    const avgAmount = totalConfigs > 0 ? fees.reduce((sum: any, f: any) => sum + parseFloat(f.amount || 0), 0) / totalConfigs : 0;
    return (<div className="w-full space-y-4">
      {feedback && (<div className={`px-3.5 py-2.5 rounded-lg border flex items-center justify-between text-xs font-semibold ${feedback.type === 'success'
                ? 'bg-primary/10 text-primary border-primary/30'
                : 'bg-secondary/10 text-secondary border-secondary/30'}`}>
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? <FiCheckCircle className="text-sm"/> : <FiAlertCircle className="text-sm"/>}
            <span>{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="cursor-pointer opacity-70 hover:opacity-100">
            <FiX />
          </button>
        </div>)}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <FiDollarSign className="text-primary"/> Education Fees Configuration
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Configure standard monthly tuition fees, admission charges, session fees, and late fine rules per academic class.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => isModalOpen ? handleCloseModal() : handleOpenModal()} className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-primary hover:bg-primary-dark text-white text-xs font-semibold transition-colors shadow-xs cursor-pointer">
            <FiPlus className="text-sm"/> {isModalOpen ? 'Close Form' : 'Configure New Fee'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Total Fee Tariffs</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-slate-900 dark:text-white font-mono">{totalConfigs}</span>
            <span className="text-[11px] font-medium text-primary bg-primary/10 px-2 py-0.5 rounded-full">
              Structures
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Active Tariffs</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-primary font-mono">{activeConfigs}</span>
            <span className="text-[11px] font-medium text-primary bg-primary/10 px-2 py-0.5 rounded-full">
              Enforced
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Covered Classes</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-slate-900 dark:text-white font-mono">{totalClassesConfigured}</span>
            <span className="text-[11px] font-medium text-secondary bg-secondary/10 px-2 py-0.5 rounded-full">
              Classes
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Average Fee</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-slate-900 dark:text-white font-mono">৳{avgAmount.toFixed(0)}</span>
            <span className="text-[11px] font-medium text-secondary bg-secondary/10 px-2 py-0.5 rounded-full">
              Per Rule
            </span>
          </div>
        </div>
      </div>

      {isModalOpen && (<div className="bg-white dark:bg-slate-900 border border-primary/30 rounded-xl p-4 shadow-2xs space-y-4">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {editingFee ? 'Edit Fee Configuration' : 'Configure New Education Fee'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Define fee rules, rates, and collection terms for this class.
                </p>
              </div>
              <button onClick={handleCloseModal} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                <FiX className="text-base"/>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                    Academic Class <span className="text-secondary">*</span>
                  </label>
                  <select value={formData.class_id} onChange={(e: any) => setFormData({ ...formData, class_id: e.target.value })} className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary" required>
                    <option value="">Select Class</option>
                    {meta.classes.map((cls: any) => (<option key={cls.id} value={cls.id}>
                        {cls.class_name}
                      </option>))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                    Academic Session
                  </label>
                  <select value={formData.session_id} onChange={(e: any) => setFormData({ ...formData, session_id: e.target.value })} className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary">
                    <option value="">All Sessions (General)</option>
                    {meta.sessions.map((sess: any) => (<option key={sess.id} value={sess.id}>
                        {sess.session_name} {sess.is_current ? '(Current)' : ''}
                      </option>))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                    Fee Title / Descriptor <span className="text-secondary">*</span>
                  </label>
                  <input type="text" value={formData.fee_title} onChange={(e: any) => setFormData({ ...formData, fee_title: e.target.value })} className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-primary" required/>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                    Fee Category
                  </label>
                  <select value={formData.fee_type} onChange={(e: any) => setFormData({ ...formData, fee_type: e.target.value })} className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary">
                    {meta.feeTypes.map((t: any) => (<option key={t.id} value={t.id}>
                        {t.label}
                      </option>))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                    Frequency
                  </label>
                  <select value={formData.frequency} onChange={(e: any) => setFormData({ ...formData, frequency: e.target.value })} className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary">
                    {meta.frequencies.map((freq: any) => (<option key={freq.id} value={freq.id}>
                        {freq.label}
                      </option>))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                    Amount (৳) <span className="text-secondary">*</span>
                  </label>
                  <input type="number" step="0.01" min="0" value={formData.amount} onChange={(e: any) => setFormData({ ...formData, amount: e.target.value })} className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono focus:outline-hidden focus:ring-1 focus:ring-primary" required/>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                    Late Fine (৳)
                  </label>
                  <input type="number" step="0.01" min="0" value={formData.late_fee} onChange={(e: any) => setFormData({ ...formData, late_fee: e.target.value })} className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono focus:outline-hidden focus:ring-1 focus:ring-primary"/>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                    Due Day of Month
                  </label>
                  <input type="number" min="1" max="31" value={formData.due_day_of_month} onChange={(e: any) => setFormData({ ...formData, due_day_of_month: e.target.value })} className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono focus:outline-hidden focus:ring-1 focus:ring-primary"/>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                    Description / Remarks
                  </label>
                  <input type="text" value={formData.description} onChange={(e: any) => setFormData({ ...formData, description: e.target.value })} className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-primary"/>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={handleCloseModal} className="px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="px-4 py-1.5 rounded-lg bg-primary hover:bg-primary-dark text-white text-xs font-semibold shadow-xs cursor-pointer disabled:opacity-50 flex items-center justify-center min-w-[120px]">
                  {saving ? (<div className="loader loader-sm loader-white"/>) : editingFee ? ('Save Changes') : ('Create Fee Structure')}
                </button>
              </div>
            </form>
        </div>)}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-2xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="relative flex-1 max-w-xs">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs"/>
            <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full text-xs pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-primary" placeholder="Search title, class, type..."/>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select value={selectedClass} onChange={(e: any) => setSelectedClass(e.target.value)} className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer">
              <option value="all">All Classes</option>
              {meta.classes.map((cls: any) => (<option key={cls.id} value={cls.id}>
                  {cls.class_name}
                </option>))}
            </select>

            <select value={selectedStatus} onChange={(e: any) => setSelectedStatus(e.target.value)} className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer">
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>

            <button onClick={loadData} className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer transition-colors" title="Refresh">
              <FiRefreshCw className={`text-xs ${loading ? 'animate-spin' : ''}`}/>
            </button>
          </div>
        </div>

        {loading ? (<TenantLoader fullScreen={false}/>) : filteredFees.length === 0 ? (<div className="py-12 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
            <FiLayers className="text-2xl text-slate-300 mx-auto mb-1.5"/>
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">No education fee configurations found</p>
            <p className="text-[11px] text-slate-400 mt-0.5">Click "Configure New Fee" above to establish fee tariffs for your classes.</p>
          </div>) : (<div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  <th className="py-2.5 px-3">Fee Title & Type</th>
                  <th className="py-2.5 px-3">Target Class</th>
                  <th className="py-2.5 px-3">Frequency</th>
                  <th className="py-2.5 px-3 text-right">Standard Amount</th>
                  <th className="py-2.5 px-3 text-right">Late Fine</th>
                  <th className="py-2.5 px-3 text-center">Due Day</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-xs">
                {filteredFees.map((fee: any) => (<tr key={fee.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">
                      <div className="flex items-center gap-2">
                        <span>{fee.fee_title}</span>
                        <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                          {fee.fee_type}
                        </span>
                      </div>
                      {fee.description && (<p className="text-[11px] text-slate-400 font-normal mt-0.5 line-clamp-1">{fee.description}</p>)}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-primary/10 text-primary border border-primary/20">
                        {fee.class_name}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-xs font-medium text-slate-600 dark:text-slate-300 capitalize">
                      {fee.frequency}
                    </td>
                    <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white text-right font-mono">
                      ৳{parseFloat(fee.amount).toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-secondary text-right font-mono text-xs">
                      {parseFloat(fee.late_fee || 0) > 0 ? `+৳${parseFloat(fee.late_fee).toFixed(2)}` : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-center text-xs font-semibold text-slate-500 font-mono">
                      {fee.due_day_of_month}th
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <button onClick={() => handleToggleStatus(fee)} className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase cursor-pointer transition-all ${fee.status === 'active'
                    ? 'bg-primary/10 text-primary border border-primary/20'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-200 dark:border-slate-700'}`} title="Click to toggle status">
                        {fee.status === 'active' ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button onClick={() => handleOpenModal(fee)} className="p-1.5 rounded-lg text-slate-600 hover:text-primary hover:bg-primary/10 dark:hover:bg-slate-800 transition-colors cursor-pointer" title="Edit">
                          <FiEdit2 className="text-xs"/>
                        </button>
                        <button onClick={() => handleDelete(fee.id)} className="p-1.5 rounded-lg text-slate-600 hover:text-secondary hover:bg-secondary/10 dark:hover:bg-slate-800 transition-colors cursor-pointer" title="Delete">
                          <FiTrash2 className="text-xs"/>
                        </button>
                      </div>
                    </td>
                  </tr>))}
              </tbody>
            </table>
          </div>)}
      </div>
    </div>);
}
