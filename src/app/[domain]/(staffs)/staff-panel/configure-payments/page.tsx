'use client';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useParams } from 'next/navigation';
import {
  FiEdit2,
  FiTrash2,
  FiSettings,
  FiEye,
  FiEyeOff,
  FiCheckCircle,
  FiAlertCircle,
  FiShield,
  FiCreditCard,
  FiGlobe,
  FiDollarSign,
  FiActivity,
} from 'react-icons/fi';

const GATEWAY_NAMES: Record<string, string> = {
  bkash: 'bKash Tokenized Checkout',
  eps: 'Easy Payment System (EPS)',
  sslcommerz: 'SSLCommerz Payment Gateway',
  surjopay: 'shurjoPay Merchant Gateway',
  sonali_gateway: 'Sonali Bank e-Payment Gateway',
  stripe: 'Stripe Connect & Card Processing',
  paypal: 'PayPal Commerce Platform',
  paddle: 'Paddle Billing (Global Cards & Multi-Currency)',
};

const GATEWAY_BADGES: Record<string, string> = {
  bkash: 'bg-pink-50 text-pink-700 border-pink-200',
  eps: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  sslcommerz: 'bg-blue-50 text-blue-700 border-blue-200',
  surjopay: 'bg-orange-50 text-orange-700 border-orange-200',
  sonali_gateway: 'bg-amber-50 text-amber-700 border-amber-200',
  stripe: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  paypal: 'bg-sky-50 text-sky-700 border-sky-200',
  paddle: 'bg-teal-50 text-teal-700 border-teal-200',
};

export default function ConfigurePaymentsPage() {
  const params: any = useParams();
  const domain = params?.domain || '';

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'accounts' | 'routing' | 'simulator' | 'catalog' | 'currencies'>('accounts');

  const [gateways, setGateways] = useState<any[]>([]);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [assignments, setAssignments] = useState<any[]>([]);
  const [feePurposes, setFeePurposes] = useState<any[]>([]);
  const [portalCurrencies, setPortalCurrencies] = useState<any[]>([]);
  const [websiteCurrency, setWebsiteCurrency] = useState('BDT');
  const [metrics, setMetrics] = useState<any>({
    totalAccounts: 0,
    activeAccounts: 0,
    sandboxAccounts: 0,
    liveAccounts: 0,
    assignedRoutes: 0,
    totalRoutes: 7,
  });

  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [filterGateway, setFilterGateway] = useState('all');
  const [filterEnv, setFilterEnv] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Inline create/edit form panel state (no popup modals)
  const [isAccountFormOpen, setIsAccountFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<'create' | 'edit'>('create');
  const [editingAccountId, setEditingAccountId] = useState<number | null>(null);
  const [formData, setFormData] = useState<any>({
    gateway_code: 'bkash',
    account_name: '',
    account_number: '',
    environment: 'sandbox',
    currency: 'BDT',
    credentials: {},
    purposes: [] as string[],
    is_active: true,
    is_default: false,
    notes: '',
  });
  const [showSecrets, setShowSecrets] = useState<Record<string, boolean>>({});
  const [testResult, setTestResult] = useState<any>(null);
  const [testingAccountId, setTestingAccountId] = useState<any>(null);

  // Inline card inspection & delete confirmation state
  const [expandedDetailsId, setExpandedDetailsId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [confirmBaseCurrencyCode, setConfirmBaseCurrencyCode] = useState<string | null>(null);

  // Multi-gateway purpose routing state
  const [routingMode, setRoutingMode] = useState<'modular' | 'universal'>('modular');
  const [universalGatewayId, setUniversalGatewayId] = useState('');
  const [universalFallbackId, setUniversalFallbackId] = useState('');
  const [pendingRouteAccountByPurpose, setPendingRouteAccountByPurpose] = useState<Record<string, string>>({});
  const [savingRoute, setSavingRoute] = useState<string | null>(null);

  // Checkout lifecycle simulator (Create -> Check -> Verify)
  const [simTask, setSimTask] = useState('education_fees');
  const [simGatewayAccountId, setSimGatewayAccountId] = useState('');
  const [simAmount, setSimAmount] = useState('2500');
  const [simPayerName, setSimPayerName] = useState('Rahim Ahmed');
  const [simPayerPhone, setSimPayerPhone] = useState('01712345678');
  const [simResult, setSimResult] = useState<any>(null);
  const [simCheckResult, setSimCheckResult] = useState<any>(null);
  const [simVerifyResult, setSimVerifyResult] = useState<any>(null);
  const [simulating, setSimulating] = useState(false);

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  const applyConfigData = useCallback((data: any) => {
    if (!data) return;
    if (data.websiteCurrency) setWebsiteCurrency(data.websiteCurrency);
    setGateways(data.gateways || []);
    setAccounts(data.accounts || []);
    const allAssignments = data.purposeAssignments || data.assignments || [];
    setAssignments(allAssignments);
    setFeePurposes(data.feePurposes || data.fee_purposes || []);
    setPortalCurrencies(data.currencies || []);
    setMetrics(data.metrics || {});

    const universalMatch = allAssignments.find((a: any) => a.purpose === 'all_fees' && a.is_primary) ||
      allAssignments.find((a: any) => a.purpose === 'all_fees');
    if (universalMatch && universalMatch.gateway_account_id && universalMatch.is_active) {
      setRoutingMode('universal');
      setUniversalGatewayId(String(universalMatch.gateway_account_id));
      setUniversalFallbackId(universalMatch.fallback_gateway_account_id ? String(universalMatch.fallback_gateway_account_id) : '');
    } else {
      setRoutingMode('modular');
    }
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/${domain}/staff/panel/configure/payments`);
      const data = await res.json();
      if (data.success) {
        applyConfigData(data);
      } else {
        setToast({ type: 'error', text: data.error || 'Failed to load payment configuration.' });
      }
    } catch {
      setToast({ type: 'error', text: 'Network error loading payment gateways.' });
    } finally {
      setLoading(false);
    }
  }, [domain, applyConfigData]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeGatewayObj = useMemo(() => {
    return gateways.find((g: any) => g.code === formData.gateway_code) || null;
  }, [gateways, formData.gateway_code]);

  const filteredAccounts = useMemo(() => {
    return accounts.filter((acc: any) => {
      const matchGateway = filterGateway === 'all' || acc.gateway_code === filterGateway;
      const matchEnv = filterEnv === 'all' || acc.environment === filterEnv;
      const matchSearch =
        !searchQuery ||
        acc.account_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (acc.account_number && acc.account_number.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (GATEWAY_NAMES[acc.gateway_code] && GATEWAY_NAMES[acc.gateway_code].toLowerCase().includes(searchQuery.toLowerCase()));
      return matchGateway && matchEnv && matchSearch;
    });
  }, [accounts, filterGateway, filterEnv, searchQuery]);

  const handleOpenCreateAccount = (gwCode = 'bkash') => {
    setFormMode('create');
    setEditingAccountId(null);
    setTestResult(null);
    const chosenGw = gateways.find((g: any) => g.code === gwCode);
    const supported = Array.isArray(chosenGw?.supported_currencies) ? chosenGw.supported_currencies : ['BDT'];
    const initialCurrency = supported.includes(websiteCurrency) ? websiteCurrency : supported[0];
    setFormData({
      gateway_code: gwCode,
      account_name: '',
      account_number: '',
      environment: 'sandbox',
      currency: initialCurrency,
      credentials: {},
      purposes: [],
      is_active: true,
      is_default: false,
      notes: '',
    });
    setShowSecrets({});
    setActiveTab('accounts');
    setIsAccountFormOpen(true);
  };

  const handleOpenEditAccount = (acc: any) => {
    setFormMode('edit');
    setEditingAccountId(acc.id);
    setTestResult(null);
    setFormData({
      gateway_code: acc.gateway_code,
      account_name: acc.account_name,
      account_number: acc.account_number || '',
      environment: acc.environment || 'sandbox',
      currency: acc.currency || 'BDT',
      credentials: acc.credentials || {},
      purposes: Array.isArray(acc.purposes) ? acc.purposes : [],
      is_active: Boolean(acc.is_active),
      is_default: Boolean(acc.is_default),
      notes: acc.notes || '',
    });
    setShowSecrets({});
    setIsAccountFormOpen(true);
  };

  const handleFormChange = (field: string, value: any) => {
    setFormData((prev: any) => ({ ...prev, [field]: value }));
  };

  const handleCredentialChange = (key: string, value: any) => {
    setFormData((prev: any) => ({
      ...prev,
      credentials: { ...prev.credentials, [key]: value },
    }));
  };

  const toggleFormPurpose = (purposeCode: string) => {
    setFormData((prev: any) => {
      const current: string[] = Array.isArray(prev.purposes) ? prev.purposes : [];
      const exists = current.includes(purposeCode);
      return {
        ...prev,
        purposes: exists ? current.filter((p) => p !== purposeCode) : [...current, purposeCode],
      };
    });
  };

  const toggleSecretVisibility = (key: string) => {
    setShowSecrets((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleTestConnection = async (targetAccountId: number | null = null) => {
    const testingKey = targetAccountId || 'form';
    setTestingAccountId(testingKey);
    setTestResult(null);
    try {
      const targetAcc = accounts.find((a: any) => a.id === targetAccountId);
      const payload = targetAccountId
        ? {
            action: 'TEST_CONNECTION',
            accountId: targetAccountId,
            gatewayCode: targetAcc?.gateway_code,
            environment: targetAcc?.environment,
          }
        : {
            action: 'TEST_CONNECTION',
            accountId: formMode === 'edit' ? editingAccountId : undefined,
            gatewayCode: formData.gateway_code,
            environment: formData.environment,
            credentials: formData.credentials,
          };
      const res = await fetch(`/api/${domain}/staff/panel/configure/payments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      setTestResult(data);
      if (data.success) {
        setToast({ type: 'success', text: `Verified: ${data.message}` });
      } else {
        setToast({ type: 'error', text: `Failed: ${data.message || data.error}` });
      }
    } catch (err: any) {
      setTestResult({ success: false, message: err.message });
      setToast({ type: 'error', text: 'Error executing gateway ping test.' });
    } finally {
      setTestingAccountId(null);
    }
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.account_name.trim()) {
      setToast({ type: 'error', text: 'Account name is required.' });
      return;
    }
    setActionLoading(true);
    try {
      const action = formMode === 'create' ? 'ADD_MERCHANT_ACCOUNT' : 'UPDATE_MERCHANT_ACCOUNT';
      const payload = {
        action,
        accountId: editingAccountId,
        gatewayCode: formData.gateway_code,
        accountName: formData.account_name,
        accountNumber: formData.account_number,
        environment: formData.environment,
        currency: formData.currency,
        credentials: formData.credentials,
        purposes: formData.purposes || [],
        isActive: formData.is_active,
        isDefault: formData.is_default,
        notes: formData.notes,
      };
      const res = await fetch(`/api/${domain}/staff/panel/configure/payments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.success) {
        setToast({
          type: 'success',
          text: `Gateway account successfully ${formMode === 'create' ? 'created' : 'updated'}.`,
        });
        setIsAccountFormOpen(false);
        await loadData();
      } else {
        setToast({ type: 'error', text: data.error || 'Failed to save account.' });
      }
    } catch {
      setToast({ type: 'error', text: 'Failed to communicate with server.' });
    } finally {
      setActionLoading(false);
    }
  };

  const handleToggleAccountActive = async (acc: any) => {
    try {
      const res = await fetch(`/api/${domain}/staff/panel/configure/payments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'UPDATE_MERCHANT_ACCOUNT',
          accountId: acc.id,
          isActive: !acc.is_active,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setToast({
          type: 'success',
          text: `Account '${acc.account_name}' is now ${!acc.is_active ? 'Active' : 'Disabled'}.`,
        });
        setAccounts((prev) => prev.map((a) => (a.id === acc.id ? { ...a, is_active: !acc.is_active } : a)));
      } else {
        setToast({ type: 'error', text: data.error || 'Failed to toggle status.' });
      }
    } catch {
      setToast({ type: 'error', text: 'Error updating account status.' });
    }
  };

  const executeDeleteAccount = async (accountId: number) => {
    setActionLoading(true);
    try {
      const res = await fetch(`/api/${domain}/staff/panel/configure/payments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'DELETE_MERCHANT_ACCOUNT', accountId }),
      });
      const data = await res.json();
      if (data.success) {
        setToast({ type: 'success', text: 'Gateway account removed.' });
        setConfirmDeleteId(null);
        await loadData();
      } else {
        setToast({ type: 'error', text: data.error || 'Failed to delete account.' });
      }
    } catch {
      setToast({ type: 'error', text: 'Error deleting gateway account.' });
    } finally {
      setActionLoading(false);
    }
  };

  const handleAddPurposeRoute = async (purposeCode: string) => {
    const gatewayAccountId = pendingRouteAccountByPurpose[purposeCode];
    if (!gatewayAccountId) {
      setToast({ type: 'error', text: 'Choose a gateway account to assign.' });
      return;
    }
    setSavingRoute(purposeCode);
    try {
      const existingForPurpose = assignments.filter((a: any) => a.purpose === purposeCode && !a.hostel_id);
      const res = await fetch(`/api/${domain}/staff/panel/configure/payments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'ADD_PURPOSE_ASSIGNMENT',
          purpose: purposeCode,
          gatewayAccountId: Number(gatewayAccountId),
          isPrimary: existingForPurpose.length === 0,
          priority: existingForPurpose.length,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setToast({ type: 'success', text: 'Gateway assigned to purpose.' });
        setPendingRouteAccountByPurpose((prev) => ({ ...prev, [purposeCode]: '' }));
        await loadData();
      } else {
        setToast({ type: 'error', text: data.error || 'Failed to assign gateway.' });
      }
    } catch {
      setToast({ type: 'error', text: 'Network error assigning gateway.' });
    } finally {
      setSavingRoute(null);
    }
  };

  const handleRemovePurposeRoute = async (assignmentId: number, purposeCode: string) => {
    setSavingRoute(purposeCode);
    try {
      const res = await fetch(`/api/${domain}/staff/panel/configure/payments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'REMOVE_PURPOSE_ASSIGNMENT', assignmentId }),
      });
      const data = await res.json();
      if (data.success) {
        setToast({ type: 'success', text: 'Gateway route removed.' });
        await loadData();
      } else {
        setToast({ type: 'error', text: data.error || 'Failed to remove route.' });
      }
    } catch {
      setToast({ type: 'error', text: 'Error removing route.' });
    } finally {
      setSavingRoute(null);
    }
  };

  const handleSetPrimaryRoute = async (assignmentId: number, purposeCode: string) => {
    setSavingRoute(purposeCode);
    try {
      const res = await fetch(`/api/${domain}/staff/panel/configure/payments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'SET_PRIMARY_ROUTE', assignmentId }),
      });
      const data = await res.json();
      if (data.success) {
        setToast({ type: 'success', text: 'Primary gateway updated.' });
        await loadData();
      } else {
        setToast({ type: 'error', text: data.error || 'Failed to set primary.' });
      }
    } catch {
      setToast({ type: 'error', text: 'Error setting primary gateway.' });
    } finally {
      setSavingRoute(null);
    }
  };

  const handleSaveAllUniversal = async () => {
    if (!universalGatewayId) {
      setToast({ type: 'error', text: 'Please select a primary gateway account for Universal Fees.' });
      return;
    }
    setSavingRoute('all_fees');
    try {
      const res = await fetch(`/api/${domain}/staff/panel/configure/payments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'ASSIGN_PURPOSES',
          assignments: [
            {
              purpose: 'all_fees',
              hostelId: null,
              gatewayAccountIds: [Number(universalGatewayId)],
              fallbackGatewayAccountId: universalFallbackId ? Number(universalFallbackId) : null,
              is_active: true,
              is_primary: true,
              allow_student_portal: true,
              allow_public_checkout: true,
              title: 'Universal Institutional Fee Route',
              description: 'Universal route handling all student fees, exam dues, courses, and admissions.',
            },
          ],
        }),
      });
      const data = await res.json();
      if (data.success) {
        setToast({ type: 'success', text: 'Universal fee routing established.' });
        await loadData();
      } else {
        setToast({ type: 'error', text: data.error || 'Failed to establish universal routing.' });
      }
    } catch {
      setToast({ type: 'error', text: 'Error establishing universal routing.' });
    } finally {
      setSavingRoute(null);
    }
  };

  const handleRunSimulation = async (e: React.FormEvent) => {
    e.preventDefault();
    setSimulating(true);
    setSimResult(null);
    setSimCheckResult(null);
    setSimVerifyResult(null);
    try {
      const res = await fetch(`/api/${domain}/pay/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          purpose: simTask,
          gatewayAccountId: simGatewayAccountId ? Number(simGatewayAccountId) : null,
          amount: parseFloat(simAmount),
          payerName: simPayerName,
          payerPhone: simPayerPhone,
          invoiceRef: `SIM-${Date.now()}`,
        }),
      });
      const data = await res.json();
      setSimResult(data);
      if (data.success) {
        setToast({ type: 'success', text: 'Checkout session created.' });
      } else {
        setToast({ type: 'error', text: data.error || 'Creation failed.' });
      }
    } catch (err: any) {
      setSimResult({ success: false, error: err.message });
      setToast({ type: 'error', text: 'Simulation network error.' });
    } finally {
      setSimulating(false);
    }
  };

  const handleSimCheck = async () => {
    if (!simResult?.transactionRecordId) return;
    try {
      const res = await fetch(`/api/${domain}/pay/check?tx=${simResult.transactionRecordId}&live=true`);
      const data = await res.json().catch(() => ({}));
      setSimCheckResult(data);
      if (!data.success) {
        setToast({ type: 'error', text: data.error || 'Status check failed.' });
      }
    } catch (err: any) {
      setToast({ type: 'error', text: err?.message || 'Error checking payment status.' });
    }
  };

  const handleSimVerify = async () => {
    if (!simResult?.transactionRecordId) return;
    try {
      const res = await fetch(`/api/${domain}/pay/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          txId: simResult.transactionRecordId,
          gatewayQuery: {
            paymentID: simResult.gatewayReference,
            order_id: simResult.gatewayReference,
            session_id: simResult.gatewayReference,
            tran_id: simResult.gatewayReference,
            txn_id: simResult.gatewayReference,
            status: simResult.isSimulated ? 'simulated' : undefined,
          },
        }),
      });
      const data = await res.json().catch(() => ({}));
      setSimVerifyResult(data);
      if (data.success) {
        setToast({ type: 'success', text: 'Transaction verified and settled!' });
      } else {
        setToast({ type: 'error', text: data.error || 'Verification failed.' });
      }
    } catch (err: any) {
      setToast({ type: 'error', text: err?.message || 'Error verifying payment.' });
    }
  };

  const handleSetBaseCurrency = async (cur: any) => {
    setActionLoading(true);
    try {
      const res = await fetch(`/api/${domain}/staff/panel/configure/payments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'SET_WEBSITE_CURRENCY',
          currencyCode: cur.code,
          symbol: cur.symbol,
          exchangeRate: cur.exchange_rate,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setToast({ type: 'success', text: `Primary currency set to ${cur.code}.` });
        setConfirmBaseCurrencyCode(null);
        await loadData();
      } else {
        setToast({ type: 'error', text: data.error || 'Failed to set currency.' });
      }
    } catch {
      setToast({ type: 'error', text: 'Error updating currency.' });
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="py-16 flex flex-col items-center justify-center text-xs text-slate-500 dark:text-slate-400 space-y-3">
        <div className="loader loader-md" />
        <p>Loading payment gateway configurations...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {toast && (
        <div
          className={`fixed top-16 right-6 z-50 flex items-center gap-2.5 px-4 py-2.5 rounded-lg shadow-lg text-xs font-semibold ${
            toast.type === 'success' ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
          }`}
        >
          {toast.type === 'success' ? <FiCheckCircle className="text-sm" /> : <FiAlertCircle className="text-sm" />}
          <span>{toast.text}</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Payment Gateways &amp; Purpose Routing</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Connect merchant accounts (AES-256-GCM) and assign single or multiple gateways across institutional fee purposes.
          </p>
        </div>

        <button
          type="button"
          onClick={() => (isAccountFormOpen ? setIsAccountFormOpen(false) : handleOpenCreateAccount('bkash'))}
          className="px-4 py-2 bg-primary hover:bg-primary-dark text-white font-semibold rounded-lg text-xs flex items-center gap-2 transition-colors cursor-pointer"
        >
          <span>{isAccountFormOpen ? 'Hide Account Form' : '+ Add Gateway Account'}</span>
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium block">Total Accounts</span>
          <span className="text-xl font-bold text-slate-900 dark:text-white font-mono">{metrics.totalAccounts || accounts.length}</span>
        </div>
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium block">Active</span>
          <span className="text-xl font-bold text-emerald-600 dark:text-emerald-400 font-mono">{metrics.activeAccounts || 0}</span>
        </div>
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium block">Live Mode</span>
          <span className="text-xl font-bold text-blue-600 dark:text-blue-400 font-mono">{metrics.liveAccounts || 0}</span>
        </div>
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium block">Sandbox</span>
          <span className="text-xl font-bold text-amber-600 dark:text-amber-400 font-mono">{metrics.sandboxAccounts || 0}</span>
        </div>
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium block">Covered Purposes</span>
          <span className="text-xl font-bold text-indigo-600 dark:text-indigo-400 font-mono">{metrics.assignedRoutes || 0}</span>
        </div>
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium block">Base Currency</span>
          <span className="text-xl font-bold text-slate-900 dark:text-white font-mono">{websiteCurrency}</span>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'accounts', label: 'Merchant Accounts', icon: FiCreditCard },
          { id: 'routing', label: 'Purpose Routing Matrix', icon: FiSettings },
          { id: 'simulator', label: 'Create / Check / Verify Tester', icon: FiActivity },
          { id: 'catalog', label: `Supported Providers (${gateways.length})`, icon: FiGlobe },
          { id: 'currencies', label: 'Currencies', icon: FiDollarSign },
        ].map((t: any) => {
          const Icon = t.icon;
          const isActive = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-primary text-white'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Icon />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {activeTab === 'accounts' && (
        <div className="space-y-6">
          {isAccountFormOpen && (
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-primary/30 dark:border-primary/40 overflow-hidden">
              <div className="px-5 py-3.5 bg-slate-900 dark:bg-slate-950 text-white flex justify-between items-center border-b border-slate-800">
                <div>
                  <h3 className="font-bold text-sm">
                    {formMode === 'create' ? 'Connect Merchant Gateway Account' : 'Edit Gateway Account & Purposes'}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Credentials encrypted via AES-256-GCM. Assign this account to one or multiple institutional fee purposes below.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAccountFormOpen(false)}
                  className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
              </div>

              <form onSubmit={handleSaveAccount} className="p-5 space-y-4 text-xs">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1" htmlFor="gwCodeSelect">
                      Gateway Provider
                    </label>
                    <select
                      id="gwCodeSelect"
                      value={formData.gateway_code}
                      onChange={(e) => {
                        const code = e.target.value;
                        handleFormChange('gateway_code', code);
                        const chosen = gateways.find((g) => g.code === code);
                        const supported = Array.isArray(chosen?.supported_currencies) ? chosen.supported_currencies : ['BDT'];
                        handleFormChange('currency', supported.includes(websiteCurrency) ? websiteCurrency : supported[0]);
                      }}
                      disabled={formMode === 'edit'}
                      className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:bg-slate-100 dark:disabled:bg-slate-800/70"
                    >
                      {gateways.map((g) => (
                        <option key={g.code} value={g.code}>
                          {g.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1" htmlFor="accNameInput">
                      Account Label / Nickname *
                    </label>
                    <input
                      id="accNameInput"
                      type="text"
                      required
                      value={formData.account_name}
                      onChange={(e) => handleFormChange('account_name', e.target.value)}
                      placeholder="e.g. Main Tuition bKash / Course Stripe"
                      className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1" htmlFor="accNumberInput">
                      Account / Wallet / Store ID
                    </label>
                    <input
                      id="accNumberInput"
                      type="text"
                      value={formData.account_number}
                      onChange={(e) => handleFormChange('account_number', e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1" htmlFor="envSelect">
                      Mode / Environment
                    </label>
                    <select
                      id="envSelect"
                      value={formData.environment}
                      onChange={(e) => handleFormChange('environment', e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    >
                      <option value="sandbox">Sandbox / Test</option>
                      <option value="live">Live Production</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1" htmlFor="currSelect">
                      Settlement Currency
                    </label>
                    <select
                      id="currSelect"
                      value={formData.currency}
                      onChange={(e) => handleFormChange('currency', e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    >
                      {(activeGatewayObj?.supported_currencies || ['BDT']).map((c: string) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                      Assign Fee Purposes (Single or Multiple)
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Selected: {(formData.purposes || []).length}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-1">
                    {feePurposes.map((fp: any) => {
                      const checked = (formData.purposes || []).includes(fp.code);
                      return (
                        <label
                          key={fp.code}
                          className={`flex items-start gap-2 p-2.5 rounded-lg border text-xs cursor-pointer transition ${
                            checked
                              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-400 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200 font-semibold'
                              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleFormPurpose(fp.code)}
                            className="mt-0.5 rounded text-emerald-600"
                          />
                          <span>
                            <span className="block">{fp.label}</span>
                            <span className="text-[10px] font-mono text-slate-400">{fp.code}</span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">Merchant API Credentials</h4>
                    <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full">
                      AES-256-GCM
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {Array.isArray(activeGatewayObj?.credential_schema) &&
                      activeGatewayObj.credential_schema.map((field: any) => {
                        const isSecret = Boolean(field.secret);
                        const isVisible = showSecrets[field.key];
                        const currentVal = formData.credentials[field.key] || '';
                        return (
                          <div key={field.key}>
                            <div className="flex justify-between items-center mb-1">
                              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300" htmlFor={`field_${field.key}`}>
                                {field.label} {field.required && <span className="text-rose-500">*</span>}
                              </label>
                              {isSecret && (
                                <button
                                  type="button"
                                  onClick={() => toggleSecretVisibility(field.key)}
                                  className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 flex items-center gap-1 cursor-pointer"
                                >
                                  {isVisible ? <FiEyeOff /> : <FiEye />}
                                  <span>{isVisible ? 'Mask' : 'Reveal'}</span>
                                </button>
                              )}
                            </div>
                            <input
                              id={`field_${field.key}`}
                              type={isSecret && !isVisible ? 'password' : 'text'}
                              required={field.required && formMode === 'create'}
                              value={currentVal}
                              onChange={(e) => handleCredentialChange(field.key, e.target.value)}
                              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono"
                            />
                          </div>
                        );
                      })}
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(formData.is_default)}
                    onChange={(e) => handleFormChange('is_default', e.target.checked)}
                    className="rounded text-emerald-600"
                  />
                  <span>Set as Institution Default Fallback Gateway</span>
                </label>

                {testResult && (
                  <div
                    className={`p-3 rounded-lg text-xs font-medium ${
                      testResult.success
                        ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                        : 'bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                    }`}
                  >
                    {testResult.message || testResult.error}
                  </div>
                )}

                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => handleTestConnection(null)}
                    disabled={testingAccountId === 'form'}
                    className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold rounded-lg text-xs cursor-pointer"
                  >
                    {testingAccountId === 'form' ? 'Testing Handshake...' : 'Test Connection'}
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsAccountFormOpen(false)}
                      className="px-4 py-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium rounded-lg text-xs cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={actionLoading}
                      className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-xs shadow-md disabled:opacity-50 cursor-pointer"
                    >
                      {actionLoading ? 'Saving Account...' : 'Save Account'}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          )}

          <div className="flex flex-col sm:flex-row justify-between items-center gap-3 bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search accounts or store IDs..."
              aria-label="Search gateway accounts"
              className="px-3 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 w-full sm:w-72"
            />
            <div className="flex items-center gap-3 w-full sm:w-auto">
              <select
                value={filterGateway}
                onChange={(e) => setFilterGateway(e.target.value)}
                aria-label="Filter by gateway"
                className="px-3 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="all">All Gateways</option>
                {gateways.map((g) => (
                  <option key={g.code} value={g.code}>
                    {g.name}
                  </option>
                ))}
              </select>
              <select
                value={filterEnv}
                onChange={(e) => setFilterEnv(e.target.value)}
                aria-label="Filter by environment"
                className="px-3 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="all">All Modes</option>
                <option value="live">Live Production</option>
                <option value="sandbox">Sandbox / Test</option>
              </select>
            </div>
          </div>

          {filteredAccounts.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 rounded-xl p-10 text-center border border-dashed border-slate-300 dark:border-slate-700 space-y-3">
              <h3 className="text-sm font-bold text-slate-800 dark:text-white">No Merchant Gateway Accounts Configured</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Connect your institutional merchant accounts for bKash, EPS, SSLCommerz, shurjoPay, Sonali Bank, Stripe, PayPal, or Paddle.
              </p>
              <button
                type="button"
                onClick={() => handleOpenCreateAccount('bkash')}
                className="px-4 py-2 bg-primary hover:bg-primary-dark text-white font-semibold rounded-lg text-xs cursor-pointer"
              >
                + Connect Your First Gateway
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredAccounts.map((acc) => {
                const badgeStyle = GATEWAY_BADGES[acc.gateway_code] || 'bg-slate-100 text-slate-700 border-slate-200';
                const isTestingThis = testingAccountId === acc.id;
                const isExpanded = expandedDetailsId === acc.id;
                const isConfirmDelete = confirmDeleteId === acc.id;
                return (
                  <div
                    key={acc.id}
                    className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between space-y-3"
                  >
                    <div>
                      <div className="flex justify-between items-start gap-2">
                        <span className={`px-2 py-0.5 text-[11px] font-bold rounded-md border ${badgeStyle}`}>
                          {GATEWAY_NAMES[acc.gateway_code] || acc.gateway_code}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            acc.environment === 'live'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                          }`}
                        >
                          {acc.environment}
                        </span>
                      </div>

                      <h4 className="font-bold text-sm text-slate-900 dark:text-white mt-3">{acc.account_name}</h4>
                      {acc.account_number && <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono mt-0.5">ID: {acc.account_number}</p>}

                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {Array.isArray(acc.purposes) && acc.purposes.length > 0 ? (
                          acc.purposes.map((p: string) => (
                            <span
                              key={p}
                              className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800 font-mono"
                            >
                              {p}
                            </span>
                          ))
                        ) : (
                          <span className="text-[11px] text-slate-400">No purposes assigned yet</span>
                        )}
                      </div>

                      <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <span className="text-slate-400 block">Currency</span>
                          <span className="font-bold text-slate-700 dark:text-slate-200">{acc.currency}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 block">Status</span>
                          <span className={`font-bold ${acc.is_active ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`}>
                            {acc.is_active ? 'Enabled' : 'Disabled'}
                          </span>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="mt-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1.5">
                          <div className="text-[10px] font-bold uppercase text-slate-500">Masked Credentials</div>
                          {Object.entries(acc.credentials || {}).map(([k, v]: any) => (
                            <div key={k} className="flex justify-between text-[11px] border-b border-slate-200/70 dark:border-slate-800 pb-1 last:border-none">
                              <span className="text-slate-600 dark:text-slate-400">{k.replace(/_/g, ' ')}</span>
                              <span className="font-mono text-slate-900 dark:text-slate-100">{String(v)}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      {isConfirmDelete && (
                        <div className="mt-3 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 space-y-2">
                          <p className="text-xs font-semibold text-rose-800 dark:text-rose-300">Remove this merchant account and its route bindings?</p>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => executeDeleteAccount(acc.id)}
                              disabled={actionLoading}
                              className="px-3 py-1 bg-rose-600 text-white text-xs font-bold rounded-lg"
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-3 py-1 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleTestConnection(acc.id)}
                          disabled={isTestingThis}
                          className="flex-1 py-1.5 px-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg text-xs font-semibold disabled:opacity-50"
                        >
                          {isTestingThis ? 'Pinging...' : 'Test Connection'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setExpandedDetailsId(isExpanded ? null : acc.id)}
                          className="py-1.5 px-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg text-xs font-semibold"
                        >
                          {isExpanded ? 'Hide Details' : 'Details'}
                        </button>
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <button
                          type="button"
                          onClick={() => handleToggleAccountActive(acc)}
                          className={`text-xs font-semibold ${acc.is_active ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`}
                        >
                          {acc.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleOpenEditAccount(acc)}
                            className="p-1.5 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                            aria-label="Edit Account"
                          >
                            <FiEdit2 />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(isConfirmDelete ? null : acc.id)}
                            className="p-1.5 text-rose-500 hover:text-rose-700 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30"
                            aria-label="Delete Account"
                          >
                            <FiTrash2 />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === 'routing' && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Multi-Gateway Purpose Routing Matrix</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Assign one or multiple active gateway accounts per institutional fee purpose, or establish a universal default.
                </p>
              </div>
              <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-lg">
                <button
                  type="button"
                  onClick={() => setRoutingMode('universal')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold ${
                    routingMode === 'universal' ? 'bg-white dark:bg-slate-900 text-primary shadow-2xs' : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Universal (All Fees)
                </button>
                <button
                  type="button"
                  onClick={() => setRoutingMode('modular')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold ${
                    routingMode === 'modular' ? 'bg-white dark:bg-slate-900 text-primary shadow-2xs' : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Modular Per-Purpose
                </button>
              </div>
            </div>

            {routingMode === 'universal' && (
              <div className="bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 rounded-xl p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <FiShield className="text-emerald-600 text-base" />
                  <h4 className="font-bold text-slate-900 dark:text-white text-xs">Universal Gateway Route (all_fees)</h4>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <select
                    value={universalGatewayId}
                    onChange={(e) => setUniversalGatewayId(e.target.value)}
                    className="px-3 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    <option value="">Select Primary Universal Account</option>
                    {accounts.filter((a) => a.is_active).map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.account_name} ({a.gateway_code} - {a.environment})
                      </option>
                    ))}
                  </select>
                  <select
                    value={universalFallbackId}
                    onChange={(e) => setUniversalFallbackId(e.target.value)}
                    className="px-3 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    <option value="">No Fallback Account</option>
                    {accounts.filter((a) => a.is_active).map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.account_name} ({a.gateway_code} - {a.environment})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex justify-end gap-2">
                  {assignments.some((a) => a.purpose === 'all_fees') && (
                    <button
                      type="button"
                      disabled={savingRoute === 'all_fees'}
                      onClick={async () => {
                        const uni = assignments.find((a) => a.purpose === 'all_fees');
                        if (uni?.id) {
                          await handleRemovePurposeRoute(uni.id, 'all_fees');
                          setUniversalGatewayId('');
                          setUniversalFallbackId('');
                        }
                      }}
                      className="px-4 py-1.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 text-rose-700 dark:text-rose-300 font-semibold text-xs rounded-lg cursor-pointer"
                    >
                      Clear Universal Route
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleSaveAllUniversal}
                    disabled={savingRoute === 'all_fees'}
                    className="px-4 py-1.5 bg-primary hover:bg-primary-dark text-white font-semibold text-xs rounded-lg cursor-pointer"
                  >
                    {savingRoute === 'all_fees' ? 'Saving...' : 'Apply Universal Route'}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {feePurposes
              .filter((fp) => fp.code !== 'all_fees')
              .map((fp) => {
                const purposeRoutes = assignments.filter((a) => a.purpose === fp.code && !a.hostel_id && a.gateway_account_id);
                const assignedIds = new Set(purposeRoutes.map((r) => Number(r.gateway_account_id)));
                const availableToAdd = accounts.filter((a) => a.is_active && !assignedIds.has(Number(a.id)));
                const isSaving = savingRoute === fp.code;

                return (
                  <div key={fp.code} className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                    <div className="flex justify-between items-start gap-3">
                      <div>
                        <h4 className="font-bold text-sm text-slate-900 dark:text-white">{fp.label}</h4>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{fp.description}</p>
                      </div>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono">
                        {fp.code}
                      </span>
                    </div>

                    <div className="space-y-2">
                      {purposeRoutes.length === 0 ? (
                        <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                          No dedicated gateways assigned. Uses Universal (all_fees) or Institution Default if configured.
                        </div>
                      ) : (
                        purposeRoutes.map((route) => (
                          <div
                            key={route.id}
                            className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs"
                          >
                            <div>
                              <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                                <span>{route.primary_account_name || `Account #${route.gateway_account_id}`}</span>
                                {route.is_primary && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                                    Primary
                                  </span>
                                )}
                              </div>
                              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 uppercase">
                                {route.primary_gateway_code} • {route.primary_environment || 'sandbox'} • {route.primary_currency || websiteCurrency}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              {!route.is_primary && (
                                <button
                                  type="button"
                                  disabled={isSaving}
                                  onClick={() => handleSetPrimaryRoute(route.id, fp.code)}
                                  className="px-2.5 py-1 rounded bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 font-semibold text-slate-700 dark:text-slate-200"
                                >
                                  Set Primary
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={isSaving}
                                onClick={() => handleRemovePurposeRoute(route.id, fp.code)}
                                className="px-2.5 py-1 rounded bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 font-semibold text-rose-700 dark:text-rose-300"
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <select
                        value={pendingRouteAccountByPurpose[fp.code] || ''}
                        onChange={(e) =>
                          setPendingRouteAccountByPurpose((prev) => ({ ...prev, [fp.code]: e.target.value }))
                        }
                        aria-label={`Assign Gateway for ${fp.label}`}
                        className="flex-1 px-3 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                      >
                        <option value="">
                          {availableToAdd.length > 0 ? '+ Add Gateway Account...' : 'All active accounts assigned'}
                        </option>
                        {availableToAdd.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.account_name} ({a.gateway_code} - {a.environment})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={isSaving || !pendingRouteAccountByPurpose[fp.code]}
                        onClick={() => handleAddPurposeRoute(fp.code)}
                        className="px-4 py-1.5 bg-primary hover:bg-primary-dark text-white font-semibold rounded-lg text-xs disabled:opacity-50"
                      >
                        {isSaving ? 'Adding...' : 'Assign'}
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {activeTab === 'simulator' && (
        <div className="max-w-2xl bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-5">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Payment Create, Check &amp; Verify Tester</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Exercises /pay/create, /pay/check, and /pay/verify against your real assigned merchant gateways.
            </p>
          </div>

          <form onSubmit={handleRunSimulation} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1" htmlFor="simTaskSelect">
                  Fee Purpose Category
                </label>
                <select
                  id="simTaskSelect"
                  value={simTask}
                  onChange={(e) => setSimTask(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  {feePurposes.map((fp) => (
                    <option key={fp.code} value={fp.code}>
                      {fp.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1" htmlFor="simGwSelect">
                  Explicit Gateway Account (Optional)
                </label>
                <select
                  id="simGwSelect"
                  value={simGatewayAccountId}
                  onChange={(e) => setSimGatewayAccountId(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value="">Auto-resolve from Purpose Routing</option>
                  {accounts.filter((a) => a.is_active).map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.account_name} ({a.gateway_code} - {a.environment})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1" htmlFor="simAmountInput">
                  Amount ({websiteCurrency})
                </label>
                <input
                  id="simAmountInput"
                  type="number"
                  value={simAmount}
                  onChange={(e) => setSimAmount(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1" htmlFor="simPayerNameInput">
                  Payer Name
                </label>
                <input
                  id="simPayerNameInput"
                  type="text"
                  value={simPayerName}
                  onChange={(e) => setSimPayerName(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1" htmlFor="simPayerPhoneInput">
                  Payer Phone
                </label>
                <input
                  id="simPayerPhoneInput"
                  type="tel"
                  value={simPayerPhone}
                  onChange={(e) => setSimPayerPhone(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={simulating}
              className="w-full py-2.5 bg-primary hover:bg-primary-dark text-white font-semibold rounded-lg text-xs disabled:opacity-50 cursor-pointer"
            >
              {simulating ? 'Creating Payment Session...' : '1. Create Payment Session (/pay/create)'}
            </button>
          </form>

          {simResult && (
            <div
              className={`p-4 rounded-xl border text-xs space-y-3 ${
                simResult.success ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800' : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800'
              }`}
            >
              <div className="flex justify-between items-center">
                <span className="font-bold text-sm">
                  {simResult.success ? `Session Created (#${simResult.transactionRecordId})` : `Failed: ${simResult.error}`}
                </span>
                {simResult.gateway && (
                  <span className="px-2 py-0.5 rounded font-bold uppercase bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                    {simResult.gateway} ({simResult.environment})
                  </span>
                )}
              </div>
              {simResult.success && (
                <>
                  <div className="font-mono text-slate-700 dark:text-slate-300">
                    Invoice: {simResult.invoiceRef} • Ref: {simResult.gatewayReference || 'N/A'}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {simResult.checkoutUrl && (
                      <a
                        href={simResult.checkoutUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 bg-slate-900 text-white font-semibold rounded-lg"
                      >
                        Open Checkout URL ↗
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={handleSimCheck}
                      className="px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-semibold rounded-lg text-slate-800 dark:text-slate-200"
                    >
                      2. Check Live Status (/pay/check)
                    </button>
                    <button
                      type="button"
                      onClick={handleSimVerify}
                      className="px-3 py-1.5 bg-primary text-white font-semibold rounded-lg"
                    >
                      3. Verify &amp; Settle (/pay/verify)
                    </button>
                  </div>
                </>
              )}
              {simCheckResult && (
                <pre className="p-2.5 bg-white dark:bg-slate-950 rounded border border-slate-200 dark:border-slate-800 text-[11px] overflow-x-auto">
                  {JSON.stringify(simCheckResult.liveCheck || simCheckResult, null, 2)}
                </pre>
              )}
              {simVerifyResult && (
                <pre className="p-2.5 bg-white dark:bg-slate-950 rounded border border-slate-200 dark:border-slate-800 text-[11px] overflow-x-auto">
                  {JSON.stringify(simVerifyResult, null, 2)}
                </pre>
              )}
            </div>
          )}
        </div>
      )}

      {activeTab === 'catalog' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {gateways.map((gw) => (
            <div key={gw.code} className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-start">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 font-mono">{gw.code}</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                    Active Driver
                  </span>
                </div>
                <h4 className="font-bold text-sm text-slate-900 dark:text-white mt-2">{gw.name}</h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{gw.description}</p>
              </div>
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center">
                <span className="text-[11px] text-slate-400 font-mono">{(gw.supported_currencies || []).join(', ')}</span>
                <button
                  type="button"
                  onClick={() => handleOpenCreateAccount(gw.code)}
                  className="px-3 py-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-semibold rounded-lg text-xs"
                >
                  Configure
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'currencies' && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Supported Currencies &amp; Base Denomination</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              The primary base currency governs student tuition ledger records and merchant settlement defaults.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {portalCurrencies.map((c) => {
              const isConfirming = confirmBaseCurrencyCode === c.code;
              return (
                <div
                  key={c.code}
                  className={`p-4 rounded-xl border flex flex-col justify-between gap-3 ${
                    c.is_base_currency
                      ? 'border-purple-300 dark:border-purple-700 bg-purple-50/50 dark:bg-purple-950/20'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950'
                  }`}
                >
                  <div className="flex justify-between items-center">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-slate-900 dark:text-white">{c.code}</span>
                        <span className="text-xs font-bold text-slate-400">({c.symbol})</span>
                        {c.is_base_currency && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800 dark:bg-purple-950/40 dark:text-purple-300">
                            Primary Base
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-slate-500 dark:text-slate-400 block mt-0.5">{c.name}</span>
                    </div>
                    {!c.is_base_currency && !isConfirming && (
                      <button
                        type="button"
                        onClick={() => setConfirmBaseCurrencyCode(c.code)}
                        className="px-3 py-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs rounded-lg"
                      >
                        Set Base
                      </button>
                    )}
                  </div>
                  {isConfirming && (
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
                      <span className="text-slate-600 dark:text-slate-300 font-medium">Confirm {c.code} base?</span>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          disabled={actionLoading}
                          onClick={() => handleSetBaseCurrency(c)}
                          className="px-2.5 py-1 bg-purple-600 text-white font-bold rounded"
                        >
                          Yes
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmBaseCurrencyCode(null)}
                          className="px-2.5 py-1 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold rounded"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
