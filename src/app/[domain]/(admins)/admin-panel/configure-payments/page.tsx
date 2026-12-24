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
import useTranslation from 'next-translate/useTranslation';

const GATEWAY_NAMES: Record<string, string> = {
  cash_counter: 'Institutional Cash Counter / Fund',
  paystation: 'PayStation Merchant Gateway',
  sslcommerz: 'SSLCommerz Payment Gateway',
  bkash: 'bKash Tokenized Checkout',
  nagad: 'Nagad Merchant Checkout',
  eps: 'Easy Payment System (EPS)',
  surjopay: 'shurjoPay Merchant Gateway',
  sonali_gateway: 'Sonali Bank e-Payment Gateway',
  pubali_bank: 'Pubali Bank E-Payment & Bangla QR',
  stripe: 'Stripe Connect & Card Processing',
  paypal: 'PayPal Commerce Platform',
  paddle: 'Paddle Billing (Global Cards & Multi-Currency)',
};

const GATEWAY_BADGES: Record<string, string> = {
  cash_counter: 'bg-primary/10 text-primary border-primary/20',
  paystation: 'bg-primary/10 text-primary border-primary/20',
  sslcommerz: 'bg-secondary/10 text-secondary-dark border-secondary/20',
  bkash: 'bg-primary/10 text-primary border-primary/20',
  nagad: 'bg-secondary/10 text-secondary-dark border-secondary/20',
  eps: 'bg-primary/10 text-primary border-primary/20',
  surjopay: 'bg-secondary/10 text-secondary-dark border-secondary/20',
  sonali_gateway: 'bg-primary/10 text-primary border-primary/20',
  pubali_bank: 'bg-secondary/10 text-secondary-dark border-secondary/20',
  stripe: 'bg-primary/10 text-primary border-primary/20',
  paypal: 'bg-primary/10 text-primary border-primary/20',
  paddle: 'bg-secondary/10 text-secondary-dark border-secondary/20',
};

export default function ConfigurePaymentsPage() {
  const { t: __t } = useTranslation('common');
  const params: any = useParams();
  const domain = params?.domain || '';

  const [loading, setLoading] = useState(true);
  const [gatewayLockedError, setGatewayLockedError] = useState<string | null>(null);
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

  // Granular scope & fund routing builder state
  const [scopeOptions, setScopeOptions] = useState<any>({
    hostels: [],
    departments: [],
    classes: [],
    sessions: [],
    semesters: [],
    sections: [],
    funds: [],
    academic_config: {},
  });
  const [scopedRouteForm, setScopedRouteForm] = useState({
    purpose: 'education_fees',
    gatewayAccountId: '',
    fallbackGatewayAccountId: '',
    fundId: '',
    hostelId: '',
    departmentId: '',
    classId: '',
    sessionId: '',
    semesterId: '',
    sectionId: '',
    isPrimary: true,
  });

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
    setScopeOptions({
      hostels: data.hostels || [],
      departments: data.departments || [],
      classes: data.classes || [],
      sessions: data.sessions || [],
      semesters: data.semesters || [],
      sections: data.sections || [],
      funds: data.funds || [],
      academic_config: data.academic_config || {},
    });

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
      const res = await fetch(`/api/${domain}/admin-panel/configure/payments`);
      const data = await res.json();
      if (data.success) {
        setGatewayLockedError(null);
        applyConfigData(data);
      } else {
        if (res.status === 403 || data.code === 'GATEWAY_NOT_IN_PACKAGE') {
          setGatewayLockedError(data.error || 'Online payment gateways are not included in your current subscription package.');
        }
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
      const res = await fetch(`/api/${domain}/admin-panel/configure/payments`, {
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
      const res = await fetch(`/api/${domain}/admin-panel/configure/payments`, {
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
      const res = await fetch(`/api/${domain}/admin-panel/configure/payments`, {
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
      const res = await fetch(`/api/${domain}/admin-panel/configure/payments`, {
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
      const res = await fetch(`/api/${domain}/admin-panel/configure/payments`, {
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
      const res = await fetch(`/api/${domain}/admin-panel/configure/payments`, {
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

  const handleAddScopedRoute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scopedRouteForm.purpose || !scopedRouteForm.gatewayAccountId) {
      setToast({ type: 'error', text: 'Select fee purpose and gateway account.' });
      return;
    }
    setSavingRoute('scoped');
    try {
      const res = await fetch(`/api/${domain}/admin-panel/configure/payments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'ADD_PURPOSE_ASSIGNMENT',
          purpose: scopedRouteForm.purpose,
          gatewayAccountId: Number(scopedRouteForm.gatewayAccountId),
          fallbackGatewayAccountId: scopedRouteForm.fallbackGatewayAccountId ? Number(scopedRouteForm.fallbackGatewayAccountId) : null,
          fundId: scopedRouteForm.fundId ? Number(scopedRouteForm.fundId) : null,
          hostelId: scopedRouteForm.hostelId ? Number(scopedRouteForm.hostelId) : null,
          departmentId: scopedRouteForm.departmentId ? Number(scopedRouteForm.departmentId) : null,
          classId: scopedRouteForm.classId ? Number(scopedRouteForm.classId) : null,
          sessionId: scopedRouteForm.sessionId ? Number(scopedRouteForm.sessionId) : null,
          semesterId: scopedRouteForm.semesterId ? Number(scopedRouteForm.semesterId) : null,
          sectionId: scopedRouteForm.sectionId ? Number(scopedRouteForm.sectionId) : null,
          isPrimary: scopedRouteForm.isPrimary,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setToast({ type: 'success', text: 'Granular scope gateway route saved.' });
        setScopedRouteForm((p) => ({
          ...p,
          gatewayAccountId: '',
          fallbackGatewayAccountId: '',
          fundId: '',
          hostelId: '',
          departmentId: '',
          classId: '',
          sessionId: '',
          semesterId: '',
          sectionId: '',
        }));
        await loadData();
      } else {
        setToast({ type: 'error', text: data.error || 'Failed to save granular route.' });
      }
    } catch {
      setToast({ type: 'error', text: 'Network error saving granular route.' });
    } finally {
      setSavingRoute(null);
    }
  };

  const handleSetPrimaryRoute = async (assignmentId: number, purposeCode: string) => {
    setSavingRoute(purposeCode);
    try {
      const res = await fetch(`/api/${domain}/admin-panel/configure/payments`, {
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
      const res = await fetch(`/api/${domain}/admin-panel/configure/payments`, {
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
      const res = await fetch(`/api/${domain}/admin-panel/pay/create`, {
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
      const res = await fetch(`/api/${domain}/admin-panel/pay/check?tx=${simResult.transactionRecordId}&live=true`);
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
      const res = await fetch(`/api/${domain}/admin-panel/pay/verify`, {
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
      const res = await fetch(`/api/${domain}/admin-panel/configure/payments`, {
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
      <div className="py-16 flex flex-col items-center justify-center">
        <div className="loader loader-md" role="status" aria-label={__t("Loading")} />
      </div>
    );
  }

  if (gatewayLockedError) {
    return (
      <div className="w-full max-w-2xl mx-auto my-8 bg-surface border border-secondary/30 rounded p-6 text-center space-y-3">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-secondary/10 text-secondary border border-secondary/25 text-[11px] font-semibold">
          <FiShield className="w-3.5 h-3.5" />
          <span>{__t("Package Restriction")}</span>
        </div>
        <h2 className="text-sm font-bold text-fg">
          {__t("Payment Gateways Locked by Subscription Plan")}
        </h2>
        <p className="text-xs text-fg-muted text-fg-subtle leading-relaxed">
          {gatewayLockedError}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {toast && (
        <div
          className={`fixed top-16 right-6 z-50 flex items-center gap-2.5 px-4 py-2.5 rounded-lg text-xs font-semibold ${
            toast.type === 'success' ? 'bg-primary text-light' : 'bg-secondary text-light'
          }`}
        >
          {toast.type === 'success' ? <FiCheckCircle className="text-sm" /> : <FiAlertCircle className="text-sm" />}
          <span>{toast.text}</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <h1 className="text-xl font-bold text-fg">{__t("Payment Gateways & Purpose Routing")}</h1>
          <p className="text-xs text-fg-subtle">
            {__t("Connect merchant accounts (AES-256-GCM) and assign single or multiple gateways across institutional fee purposes.")}</p>
        </div>

        <button
          type="button"
          onClick={() => (isAccountFormOpen ? setIsAccountFormOpen(false) : handleOpenCreateAccount('bkash'))}
          className="px-4 py-2 bg-primary hover:bg-primary-dark text-light font-semibold rounded-lg text-xs flex items-center gap-2 transition-colors cursor-pointer"
        >
          <span>{isAccountFormOpen ? 'Hide Account Form' : '+ Add Gateway Account'}</span>
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-surface p-4 rounded-xl border border-border">
          <span className="text-[11px] text-fg-subtle font-medium block">{__t("Total Accounts")}</span>
          <span className="text-xl font-bold text-fg font-mono">{metrics.totalAccounts || accounts.length}</span>
        </div>
        <div className="bg-surface p-4 rounded-xl border border-border">
          <span className="text-[11px] text-fg-subtle font-medium block">{__t("Active")}</span>
          <span className="text-xl font-bold text-primary font-mono">{metrics.activeAccounts || 0}</span>
        </div>
        <div className="bg-surface p-4 rounded-xl border border-border">
          <span className="text-[11px] text-fg-subtle font-medium block">{__t("Live Mode")}</span>
          <span className="text-xl font-bold text-primary font-mono">{metrics.liveAccounts || 0}</span>
        </div>
        <div className="bg-surface p-4 rounded-xl border border-border">
          <span className="text-[11px] text-fg-subtle font-medium block">{__t("Sandbox")}</span>
          <span className="text-xl font-bold text-secondary font-mono">{metrics.sandboxAccounts || 0}</span>
        </div>
        <div className="bg-surface p-4 rounded-xl border border-border">
          <span className="text-[11px] text-fg-subtle font-medium block">{__t("Covered Purposes")}</span>
          <span className="text-xl font-bold text-fg font-mono">{metrics.assignedRoutes || 0}</span>
        </div>
        <div className="bg-surface p-4 rounded-xl border border-border">
          <span className="text-[11px] text-fg-subtle font-medium block">{__t("Base Currency")}</span>
          <span className="text-xl font-bold text-fg font-mono">{websiteCurrency}</span>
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
                  ? 'bg-primary text-light'
                  : 'bg-surface border border-border text-fg-muted hover:bg-bg-subtle hover:bg-surface-hover'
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
            <div className="bg-surface rounded-xl border border-primary/30 dark:border-primary/40 overflow-hidden">
              <div className="px-5 py-3.5 bg-primary bg-surface text-light flex justify-between items-center border-b border-border">
                <div>
                  <h3 className="font-bold text-sm">
                    {formMode === 'create' ? 'Connect Merchant Gateway Account' : 'Edit Gateway Account & Purposes'}
                  </h3>
                  <p className="text-[11px] text-fg-subtle">
                    {__t("Credentials encrypted via AES-256-GCM. Assign this account to one or multiple institutional fee purposes below.")}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAccountFormOpen(false)}
                  className="px-3 py-1 rounded-lg bg-primary hover:bg-primary-dark text-xs font-semibold text-fg-muted cursor-pointer"
                >
                  {__t("Cancel")}</button>
              </div>

              <form onSubmit={handleSaveAccount} className="p-5 space-y-4 text-xs">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-fg-muted mb-1" htmlFor="gwCodeSelect">
                      {__t("Gateway Provider")}</label>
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
                      className="w-full px-3 py-2 text-sm border border-border rounded-lg bg-surface text-fg disabled:bg-surface-muted disabled:bg-surface-hover"
                    >
                      {gateways.map((g) => (
                        <option key={g.code} value={g.code}>
                          {g.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-fg-muted mb-1" htmlFor="accNameInput">
                      {__t("Account Label / Nickname")}{" *"}</label>
                    <input
                      id="accNameInput"
                      type="text"
                      required
                      value={formData.account_name}
                      onChange={(e) => handleFormChange('account_name', e.target.value)}
                      placeholder="e.g. Main Tuition bKash / Course Stripe"
                      className="w-full px-3 py-2 text-sm border border-border rounded-lg bg-surface text-fg"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-fg-muted mb-1" htmlFor="accNumberInput">
                      {__t("Account / Wallet / Store ID")}</label>
                    <input
                      id="accNumberInput"
                      type="text"
                      value={formData.account_number}
                      onChange={(e) => handleFormChange('account_number', e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-border rounded-lg bg-surface text-fg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-fg-muted mb-1" htmlFor="envSelect">
                      {__t("Mode / Environment")}</label>
                    <select
                      id="envSelect"
                      value={formData.environment}
                      onChange={(e) => handleFormChange('environment', e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-border rounded-lg bg-surface text-fg"
                    >
                      <option value="sandbox">{__t("Sandbox / Test")}</option>
                      <option value="live">{__t("Live Production")}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-fg-muted mb-1" htmlFor="currSelect">
                      {__t("Settlement Currency")}</label>
                    <select
                      id="currSelect"
                      value={formData.currency}
                      onChange={(e) => handleFormChange('currency', e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-border rounded-lg bg-surface text-fg"
                    >
                      {(activeGatewayObj?.supported_currencies || ['BDT']).map((c: string) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-bg-subtle bg-surface border border-border space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-fg-muted text-fg">
                      Assign Fee Purposes (Single or Multiple)
                    </span>
                    <span className="text-[11px] text-fg-subtle">
                      {__t("Selected")}{":"}{' '}{(formData.purposes || []).length}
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
                              ? 'bg-primary/10 border-primary text-primary font-semibold'
                              : 'bg-surface border-border text-fg-muted'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleFormPurpose(fp.code)}
                            className="mt-0.5 rounded text-primary"
                          />
                          <span>
                            <span className="block">{fp.label}</span>
                            <span className="text-[10px] font-mono text-fg-subtle">{fp.code}</span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-3 border-t border-border space-y-3">
                  {formData.gateway_code === 'cash_counter' ? (
                    <div className="p-3 rounded-lg bg-primary/5 border border-primary/20 text-xs text-fg-muted">
                      {__t("Internal Cash Counter Fund — no external merchant API credentials are required. You can assign this counter to any fee purpose, make it the default fallback, receive manual counter collections, and fund purchase expenses.")}
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-fg-muted text-fg">{__t("Merchant API Credentials")}</h4>
                        <span className="text-[11px] font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded-full">
                          {__t("AES-256-GCM")}</span>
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
                                  <label className="block text-xs font-semibold text-fg-muted" htmlFor={`field_${field.key}`}>
                                    {field.label} {field.required && <span className="text-secondary">*</span>}
                                  </label>
                                  {isSecret && (
                                    <button
                                      type="button"
                                      onClick={() => toggleSecretVisibility(field.key)}
                                      className="text-xs text-fg-subtle hover:text-fg flex items-center gap-1 cursor-pointer"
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
                                  className="w-full px-3 py-2 text-sm border border-border rounded-lg bg-surface text-fg font-mono"
                                />
                              </div>
                            );
                          })}
                      </div>
                    </>
                  )}
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-semibold text-fg-muted cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(formData.is_default)}
                    onChange={(e) => handleFormChange('is_default', e.target.checked)}
                    className="rounded text-primary"
                  />
                  <span>{__t("Set as Institution Default Fallback Gateway")}</span>
                </label>

                {testResult && (
                  <div
                    className={`p-3 rounded-lg text-xs font-medium ${
                      testResult.success
                        ? 'bg-primary/10 text-primary border border-primary/30'
                        : 'bg-secondary/10 text-secondary border border-secondary/30'
                    }`}
                  >
                    {testResult.message || testResult.error}
                  </div>
                )}

                <div className="pt-4 border-t border-border flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => handleTestConnection(null)}
                    disabled={testingAccountId === 'form'}
                    className="px-4 py-2 bg-surface-muted bg-surface-hover hover:bg-surface-muted text-fg font-bold rounded-lg text-xs cursor-pointer"
                  >
                    {testingAccountId === 'form' ? 'Testing Handshake...' : 'Test Connection'}
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsAccountFormOpen(false)}
                      className="px-4 py-2 text-fg-muted hover:bg-surface-muted hover:bg-surface-hover font-medium rounded-lg text-xs cursor-pointer"
                    >
                      {__t("Cancel")}</button>
                    <button
                      type="submit"
                      disabled={actionLoading}
                      className="px-5 py-2 bg-primary hover:bg-primary-dark text-light font-bold rounded-lg text-xs disabled:opacity-50 cursor-pointer"
                    >
                      {actionLoading ? 'Saving Account...' : 'Save Account'}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          )}

          <div className="flex flex-col sm:flex-row justify-between items-center gap-3 bg-surface p-4 rounded-xl border border-border">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={__t("Search accounts or store IDs...")}
              aria-label={__t("Search gateway accounts")}
              className="px-3 py-2 text-xs border border-border rounded-lg bg-surface text-fg w-full sm:w-72"
            />
            <div className="flex items-center gap-3 w-full sm:w-auto">
              <select
                value={filterGateway}
                onChange={(e) => setFilterGateway(e.target.value)}
                aria-label={__t("Filter by gateway")}
                className="px-3 py-2 text-xs border border-border rounded-lg bg-surface text-fg"
              >
                <option value="all">{__t("All Gateways")}</option>
                {gateways.map((g) => (
                  <option key={g.code} value={g.code}>
                    {g.name}
                  </option>
                ))}
              </select>
              <select
                value={filterEnv}
                onChange={(e) => setFilterEnv(e.target.value)}
                aria-label={__t("Filter by environment")}
                className="px-3 py-2 text-xs border border-border rounded-lg bg-surface text-fg"
              >
                <option value="all">{__t("All Modes")}</option>
                <option value="live">{__t("Live Production")}</option>
                <option value="sandbox">{__t("Sandbox / Test")}</option>
              </select>
            </div>
          </div>

          {filteredAccounts.length === 0 ? (
            <div className="bg-surface rounded-xl p-10 text-center border border-dashed border-border space-y-3">
              <h3 className="text-sm font-bold text-fg">{__t("No Merchant Gateway Accounts Configured")}</h3>
              <p className="text-xs text-fg-subtle max-w-md mx-auto">
                {__t("Connect your institutional merchant accounts for PayStation, bKash, Nagad, EPS, shurjoPay, Sonali Bank, Pubali Bank, Stripe, PayPal, or Paddle.")}</p>
              <button
                type="button"
                onClick={() => handleOpenCreateAccount('bkash')}
                className="px-4 py-2 bg-primary hover:bg-primary-dark text-light font-semibold rounded-lg text-xs cursor-pointer"
              >
                {"+ "}{__t("Connect Your First Gateway")}</button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredAccounts.map((acc) => {
                const badgeStyle = GATEWAY_BADGES[acc.gateway_code] || 'bg-surface-muted text-fg-muted border-border';
                const isTestingThis = testingAccountId === acc.id;
                const isExpanded = expandedDetailsId === acc.id;
                const isConfirmDelete = confirmDeleteId === acc.id;
                return (
                  <div
                    key={acc.id}
                    className="bg-surface rounded-xl border border-border p-4 flex flex-col justify-between space-y-3"
                  >
                    <div>
                      <div className="flex justify-between items-start gap-2">
                        <span className={`px-2 py-0.5 text-[11px] font-bold rounded-md border ${badgeStyle}`}>
                          {GATEWAY_NAMES[acc.gateway_code] || acc.gateway_code}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            acc.environment === 'live'
                              ? 'bg-primary/15 text-primary'
                              : 'bg-secondary/15 text-secondary'
                          }`}
                        >
                          {acc.environment}
                        </span>
                      </div>

                      <h4 className="font-bold text-sm text-fg mt-3">{acc.account_name}</h4>
                      {acc.account_number && <p className="text-[11px] text-fg-subtle font-mono mt-0.5">{__t("ID")}{":"}{' '}{acc.account_number}</p>}

                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {Array.isArray(acc.purposes) && acc.purposes.length > 0 ? (
                          acc.purposes.map((p: string) => (
                            <span
                              key={p}
                              className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary/10 text-primary border border-primary/20 font-mono"
                            >
                              {p}
                            </span>
                          ))
                        ) : (
                          <span className="text-[11px] text-fg-subtle">{__t("No purposes assigned yet")}</span>
                        )}
                      </div>

                      <div className="mt-3 pt-3 border-t border-border grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <span className="text-fg-subtle block">{__t("Currency")}</span>
                          <span className="font-bold text-fg-muted text-fg">{acc.currency}</span>
                        </div>
                        <div>
                          <span className="text-fg-subtle block">{__t("Status")}</span>
                          <span className={`font-bold ${acc.is_active ? 'text-primary' : 'text-fg-subtle'}`}>
                            {acc.is_active ? 'Enabled' : 'Disabled'}
                          </span>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="mt-3 p-3 rounded-lg bg-bg-subtle bg-surface border border-border space-y-1.5">
                          <div className="text-[10px] font-bold uppercase text-fg-subtle">{__t("Masked Credentials")}</div>
                          {Object.entries(acc.credentials || {}).map(([k, v]: any) => (
                            <div key={k} className="flex justify-between text-[11px] border-b border-border pb-1 last:border-none">
                              <span className="text-fg-muted text-fg-subtle">{k.replace(/_/g, ' ')}</span>
                              <span className="font-mono text-fg">{String(v)}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      {isConfirmDelete && (
                        <div className="mt-3 p-3 rounded-lg bg-secondary/10 border border-secondary/30 space-y-2">
                          <p className="text-xs font-semibold text-secondary">{__t("Remove this merchant account and its route bindings?")}</p>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => executeDeleteAccount(acc.id)}
                              disabled={actionLoading}
                              className="px-3 py-1 bg-secondary text-light text-xs font-bold rounded-lg"
                            >
                              {__t("Confirm Delete")}</button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-3 py-1 bg-surface bg-surface-hover border border-border text-fg-muted text-fg text-xs font-semibold rounded-lg"
                            >
                              {__t("Cancel")}</button>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="space-y-2 pt-2 border-t border-border">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleTestConnection(acc.id)}
                          disabled={isTestingThis}
                          className="flex-1 py-1.5 px-3 bg-surface-muted bg-surface-hover hover:bg-surface-muted text-fg-muted text-fg rounded-lg text-xs font-semibold disabled:opacity-50"
                        >
                          {isTestingThis ? 'Pinging...' : 'Test Connection'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setExpandedDetailsId(isExpanded ? null : acc.id)}
                          className="py-1.5 px-3 bg-surface-muted bg-surface-hover hover:bg-surface-muted text-fg-muted text-fg rounded-lg text-xs font-semibold"
                        >
                          {isExpanded ? 'Hide Details' : 'Details'}
                        </button>
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <button
                          type="button"
                          onClick={() => handleToggleAccountActive(acc)}
                          className={`text-xs font-semibold ${acc.is_active ? 'text-secondary' : 'text-primary'}`}
                        >
                          {acc.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleOpenEditAccount(acc)}
                            className="p-1.5 text-fg-subtle hover:text-fg rounded-lg hover:bg-surface-muted hover:bg-surface-hover"
                            aria-label={__t("Edit Account")}
                          >
                            <FiEdit2 />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(isConfirmDelete ? null : acc.id)}
                            className="p-1.5 text-secondary hover:text-secondary-dark rounded-lg hover:bg-secondary/10"
                            aria-label={__t("Delete Account")}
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
          <div className="bg-surface p-5 rounded-xl border border-border space-y-4">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div>
                <h3 className="text-sm font-bold text-fg">{__t("Multi-Gateway Purpose Routing Matrix")}</h3>
                <p className="text-xs text-fg-subtle">
                  {__t("Assign one or multiple active gateway accounts per institutional fee purpose, or establish a universal default.")}</p>
              </div>
              <div className="flex items-center bg-surface-muted bg-surface-hover p-1 rounded-lg">
                <button
                  type="button"
                  onClick={() => setRoutingMode('universal')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold ${
                    routingMode === 'universal' ? 'bg-surface text-primary' : 'text-fg-muted text-fg-subtle'
                  }`}
                >
                  Universal (All Fees)
                </button>
                <button
                  type="button"
                  onClick={() => setRoutingMode('modular')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold ${
                    routingMode === 'modular' ? 'bg-surface text-primary' : 'text-fg-muted text-fg-subtle'
                  }`}
                >
                  {__t("Modular Per-Purpose")}</button>
              </div>
            </div>

            {routingMode === 'universal' && (
              <div className="bg-primary/5 border border-primary/25 rounded-xl p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <FiShield className="text-primary text-base" />
                  <h4 className="font-bold text-fg text-xs">Universal Gateway Route (all_fees)</h4>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <select
                    value={universalGatewayId}
                    onChange={(e) => setUniversalGatewayId(e.target.value)}
                    className="px-3 py-2 text-xs border border-border rounded-lg bg-surface text-fg"
                  >
                    <option value="">{__t("Select Primary Universal Account")}</option>
                    {accounts.filter((a) => a.is_active).map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.account_name} ({a.gateway_code} - {a.environment})
                      </option>
                    ))}
                  </select>
                  <select
                    value={universalFallbackId}
                    onChange={(e) => setUniversalFallbackId(e.target.value)}
                    className="px-3 py-2 text-xs border border-border rounded-lg bg-surface text-fg"
                  >
                    <option value="">{__t("No Fallback Account")}</option>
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
                      className="px-4 py-1.5 bg-secondary/10 border border-secondary/30 hover:bg-secondary/20 text-secondary font-semibold text-xs rounded-lg cursor-pointer"
                    >
                      {__t("Clear Universal Route")}</button>
                  )}
                  <button
                    type="button"
                    onClick={handleSaveAllUniversal}
                    disabled={savingRoute === 'all_fees'}
                    className="px-4 py-1.5 bg-primary hover:bg-primary-dark text-light font-semibold text-xs rounded-lg cursor-pointer"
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
                const purposeRoutes = assignments.filter(
                  (a) =>
                    a.purpose === fp.code &&
                    !a.hostel_id &&
                    !a.department_id &&
                    !a.class_id &&
                    !a.session_id &&
                    !a.semester_id &&
                    !a.section_id &&
                    a.gateway_account_id
                );
                const assignedIds = new Set(purposeRoutes.map((r) => Number(r.gateway_account_id)));
                const availableToAdd = accounts.filter((a) => a.is_active && !assignedIds.has(Number(a.id)));
                const isSaving = savingRoute === fp.code;

                return (
                  <div key={fp.code} className="bg-surface rounded-xl border border-border p-4 space-y-3">
                    <div className="flex justify-between items-start gap-3">
                      <div>
                        <h4 className="font-bold text-sm text-fg">{fp.label}</h4>
                        <p className="text-[11px] text-fg-subtle mt-0.5">{fp.description}</p>
                      </div>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-surface-muted bg-surface-hover text-fg-muted font-mono">
                        {fp.code}
                      </span>
                    </div>

                    <div className="space-y-2">
                      {purposeRoutes.length === 0 ? (
                        <div className="p-3 rounded-lg bg-bg-subtle bg-surface border border-dashed border-border text-xs text-fg-subtle">
                          {__t("No dedicated gateways assigned. Uses Universal (all_fees) or Institution Default if configured.")}</div>
                      ) : (
                        purposeRoutes.map((route) => (
                          <div
                            key={route.id}
                            className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-bg-subtle bg-surface border border-border text-xs"
                          >
                            <div>
                              <div className="flex items-center gap-2 font-bold text-fg">
                                <span>{route.primary_account_name || `Account #${route.gateway_account_id}`}</span>
                                {route.is_primary && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] bg-primary/15 text-primary">
                                    {__t("Primary")}</span>
                                )}
                              </div>
                              <span className="text-[11px] font-mono text-fg-subtle uppercase">
                                {route.primary_gateway_code} • {route.primary_environment || 'sandbox'} • {route.primary_currency || websiteCurrency}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              {!route.is_primary && (
                                <button
                                  type="button"
                                  disabled={isSaving}
                                  onClick={() => handleSetPrimaryRoute(route.id, fp.code)}
                                  className="px-2.5 py-1 rounded bg-surface bg-surface-hover border border-border hover:bg-surface-muted font-semibold text-fg-muted text-fg"
                                >
                                  {__t("Set Primary")}</button>
                              )}
                              <button
                                type="button"
                                disabled={isSaving}
                                onClick={() => handleRemovePurposeRoute(route.id, fp.code)}
                                className="px-2.5 py-1 rounded bg-secondary/10 border border-secondary/30 hover:bg-secondary/20 font-semibold text-secondary"
                              >
                                {__t("Remove")}</button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t border-border">
                      <select
                        value={pendingRouteAccountByPurpose[fp.code] || ''}
                        onChange={(e) =>
                          setPendingRouteAccountByPurpose((prev) => ({ ...prev, [fp.code]: e.target.value }))
                        }
                        aria-label={`Assign Gateway for ${fp.label}`}
                        className="flex-1 px-3 py-1.5 text-xs border border-border rounded-lg bg-surface text-fg"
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
                        className="px-4 py-1.5 bg-primary hover:bg-primary-dark text-light font-semibold rounded-lg text-xs disabled:opacity-50"
                      >
                        {isSaving ? 'Adding...' : 'Assign'}
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>

          {/* Granular Scope Overrides (Hostel / Department / Academic Config / Fund) */}
          <div className="bg-surface rounded-xl border border-border p-5 space-y-4">
            <div>
              <h4 className="font-bold text-sm text-fg">{__t("Granular Scope & Fund Gateway Overrides")}</h4>
              <p className="text-xs text-fg-subtle mt-0.5">
                {__t("Override payment gateways and institutional funds per Hostel, Department, Class, Session, Semester, or Section. Most specific scope wins at checkout.")}
              </p>
            </div>

            <form onSubmit={handleAddScopedRoute} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-4 rounded-xl bg-bg-subtle border border-border">
              <select
                value={scopedRouteForm.purpose}
                onChange={(e) => setScopedRouteForm({ ...scopedRouteForm, purpose: e.target.value })}
                className="text-xs px-2.5 py-2 rounded-lg border border-border bg-surface text-fg"
              >
                {feePurposes.map((fp) => (
                  <option key={fp.code} value={fp.code}>{fp.label}</option>
                ))}
              </select>

              <select
                required
                value={scopedRouteForm.gatewayAccountId}
                onChange={(e) => setScopedRouteForm({ ...scopedRouteForm, gatewayAccountId: e.target.value })}
                className="text-xs px-2.5 py-2 rounded-lg border border-border bg-surface text-fg"
              >
                <option value="">{__t("Primary Gateway Account")} *</option>
                {accounts.filter((a) => a.is_active).map((a) => (
                  <option key={a.id} value={a.id}>{a.account_name} ({a.gateway_code})</option>
                ))}
              </select>

              <select
                value={scopedRouteForm.fallbackGatewayAccountId}
                onChange={(e) => setScopedRouteForm({ ...scopedRouteForm, fallbackGatewayAccountId: e.target.value })}
                className="text-xs px-2.5 py-2 rounded-lg border border-border bg-surface text-fg"
              >
                <option value="">{__t("Optional Fallback Gateway")}</option>
                {accounts.filter((a) => a.is_active).map((a) => (
                  <option key={a.id} value={a.id}>{a.account_name} ({a.gateway_code})</option>
                ))}
              </select>

              <select
                value={scopedRouteForm.fundId}
                onChange={(e) => setScopedRouteForm({ ...scopedRouteForm, fundId: e.target.value })}
                className="text-xs px-2.5 py-2 rounded-lg border border-border bg-surface text-fg"
              >
                <option value="">{__t("Auto-Match Institutional Fund")}</option>
                {(scopeOptions.funds || []).map((f: any) => (
                  <option key={f.id} value={f.id}>{f.name} ({f.code})</option>
                ))}
              </select>

              {(scopeOptions.hostels || []).length > 0 && (
                <select
                  value={scopedRouteForm.hostelId}
                  onChange={(e) => setScopedRouteForm({ ...scopedRouteForm, hostelId: e.target.value })}
                  className="text-xs px-2.5 py-2 rounded-lg border border-border bg-surface text-fg"
                >
                  <option value="">{__t("Any Hostel (Optional)")}</option>
                  {(scopeOptions.hostels || []).map((h: any) => <option key={h.id} value={h.id}>{h.name}</option>)}
                </select>
              )}

              {scopeOptions.academic_config?.use_department && (
                <select
                  value={scopedRouteForm.departmentId}
                  onChange={(e) => setScopedRouteForm({ ...scopedRouteForm, departmentId: e.target.value })}
                  className="text-xs px-2.5 py-2 rounded-lg border border-border bg-surface text-fg"
                >
                  <option value="">{__t("Any Department")}</option>
                  {(scopeOptions.departments || []).map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              )}

              {scopeOptions.academic_config?.use_class && (
                <select
                  value={scopedRouteForm.classId}
                  onChange={(e) => setScopedRouteForm({ ...scopedRouteForm, classId: e.target.value })}
                  className="text-xs px-2.5 py-2 rounded-lg border border-border bg-surface text-fg"
                >
                  <option value="">{__t("Any Class")}</option>
                  {(scopeOptions.classes || []).map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              )}

              {scopeOptions.academic_config?.use_session && (
                <select
                  value={scopedRouteForm.sessionId}
                  onChange={(e) => setScopedRouteForm({ ...scopedRouteForm, sessionId: e.target.value })}
                  className="text-xs px-2.5 py-2 rounded-lg border border-border bg-surface text-fg"
                >
                  <option value="">{__t("Any Session")}</option>
                  {(scopeOptions.sessions || []).map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              )}

              {scopeOptions.academic_config?.use_semester && (
                <select
                  value={scopedRouteForm.semesterId}
                  onChange={(e) => setScopedRouteForm({ ...scopedRouteForm, semesterId: e.target.value })}
                  className="text-xs px-2.5 py-2 rounded-lg border border-border bg-surface text-fg"
                >
                  <option value="">{__t("Any Semester")}</option>
                  {(scopeOptions.semesters || []).map((sem: any) => <option key={sem.id} value={sem.id}>{sem.name}</option>)}
                </select>
              )}

              {scopeOptions.academic_config?.use_section && (
                <select
                  value={scopedRouteForm.sectionId}
                  onChange={(e) => setScopedRouteForm({ ...scopedRouteForm, sectionId: e.target.value })}
                  className="text-xs px-2.5 py-2 rounded-lg border border-border bg-surface text-fg"
                >
                  <option value="">{__t("Any Section")}</option>
                  {(scopeOptions.sections || []).map((sec: any) => <option key={sec.id} value={sec.id}>{sec.name}</option>)}
                </select>
              )}

              <div className="sm:col-span-2 lg:col-span-4 flex items-center justify-end gap-2 pt-1">
                <button
                  type="submit"
                  disabled={savingRoute === 'scoped'}
                  className="px-4 py-1.5 bg-primary hover:bg-primary-dark text-light font-semibold text-xs rounded-lg cursor-pointer disabled:opacity-50"
                >
                  {savingRoute === 'scoped' ? 'Saving...' : '+ Assign Scoped / Fund Route'}
                </button>
              </div>
            </form>

            {(() => {
              const scopedRows = assignments.filter(
                (a) =>
                  a.hostel_id ||
                  a.department_id ||
                  a.class_id ||
                  a.session_id ||
                  a.semester_id ||
                  a.section_id ||
                  a.fund_id
              );
              if (scopedRows.length === 0) {
                return (
                  <p className="text-xs text-fg-subtle">
                    {__t("No granular scope or fund overrides configured yet.")}
                  </p>
                );
              }
              return (
                <div className="overflow-x-auto border border-border rounded-lg">
                  <table className="w-full text-left text-xs divide-y divide-border">
                    <thead className="bg-bg-subtle text-[10px] uppercase font-bold text-fg-subtle">
                      <tr>
                        <th className="px-3 py-2">{__t("Purpose")}</th>
                        <th className="px-3 py-2">{__t("Scope Filters")}</th>
                        <th className="px-3 py-2">{__t("Fund")}</th>
                        <th className="px-3 py-2">{__t("Gateway Account")}</th>
                        <th className="px-3 py-2 text-right">{__t("Action")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {scopedRows.map((sr: any) => (
                        <tr key={sr.id}>
                          <td className="px-3 py-2 font-mono">{sr.purpose}</td>
                          <td className="px-3 py-2 text-fg">
                            {[sr.hostel_name && `Hostel: ${sr.hostel_name}`, sr.department_name, sr.class_name, sr.session_name, sr.semester_name, sr.section_name]
                              .filter(Boolean)
                              .join(' · ') || 'All Scopes'}
                          </td>
                          <td className="px-3 py-2 text-fg-muted">{sr.fund_name || 'Auto'}</td>
                          <td className="px-3 py-2 font-semibold">{sr.primary_account_name || sr.account_name}</td>
                          <td className="px-3 py-2 text-right">
                            <button
                              type="button"
                              onClick={() => handleRemovePurposeRoute(sr.id, sr.purpose)}
                              className="px-2.5 py-1 rounded bg-secondary/10 border border-secondary/30 hover:bg-secondary/20 font-semibold text-secondary cursor-pointer"
                            >
                              {__t("Remove")}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {activeTab === 'simulator' && (
        <div className="max-w-2xl bg-surface rounded-xl border border-border p-5 space-y-5">
          <div>
            <h3 className="text-sm font-bold text-fg">{__t("Payment Create, Check & Verify Tester")}</h3>
            <p className="text-xs text-fg-subtle">
              {__t("Exercises /pay/create, /pay/check, and /pay/verify against your real assigned merchant gateways.")}</p>
          </div>

          <form onSubmit={handleRunSimulation} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-fg-muted mb-1" htmlFor="simTaskSelect">
                  {__t("Fee Purpose Category")}</label>
                <select
                  id="simTaskSelect"
                  value={simTask}
                  onChange={(e) => setSimTask(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-border rounded-lg bg-surface text-fg"
                >
                  {feePurposes.map((fp) => (
                    <option key={fp.code} value={fp.code}>
                      {fp.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-fg-muted mb-1" htmlFor="simGwSelect">
                  Explicit Gateway Account (Optional)
                </label>
                <select
                  id="simGwSelect"
                  value={simGatewayAccountId}
                  onChange={(e) => setSimGatewayAccountId(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-border rounded-lg bg-surface text-fg"
                >
                  <option value="">{__t("Auto-resolve from Purpose Routing")}</option>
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
                <label className="block text-xs font-semibold text-fg-muted mb-1" htmlFor="simAmountInput">
                  Amount ({websiteCurrency})
                </label>
                <input
                  id="simAmountInput"
                  type="number"
                  value={simAmount}
                  onChange={(e) => setSimAmount(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-border rounded-lg bg-surface text-fg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-fg-muted mb-1" htmlFor="simPayerNameInput">
                  {__t("Payer Name")}</label>
                <input
                  id="simPayerNameInput"
                  type="text"
                  value={simPayerName}
                  onChange={(e) => setSimPayerName(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-border rounded-lg bg-surface text-fg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-fg-muted mb-1" htmlFor="simPayerPhoneInput">
                  {__t("Payer Phone")}</label>
                <input
                  id="simPayerPhoneInput"
                  type="tel"
                  value={simPayerPhone}
                  onChange={(e) => setSimPayerPhone(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-border rounded-lg bg-surface text-fg"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={simulating}
              className="w-full py-2.5 bg-primary hover:bg-primary-dark text-light font-semibold rounded-lg text-xs disabled:opacity-50 cursor-pointer"
            >
              {simulating ? 'Creating Payment Session...' : '1. Create Payment Session (/pay/create)'}
            </button>
          </form>

          {simResult && (
            <div
              className={`p-4 rounded-xl border text-xs space-y-3 ${
                simResult.success ? 'bg-primary/10 border-primary/30' : 'bg-secondary/10 border-secondary/30'
              }`}
            >
              <div className="flex justify-between items-center">
                <span className="font-bold text-sm">
                  {simResult.success ? `Session Created (#${simResult.transactionRecordId})` : `Failed: ${simResult.error}`}
                </span>
                {simResult.gateway && (
                  <span className="px-2 py-0.5 rounded font-bold uppercase bg-surface border border-border">
                    {simResult.gateway} ({simResult.environment})
                  </span>
                )}
              </div>
              {simResult.success && (
                <>
                  <div className="font-mono text-fg-muted">
                    {__t("Invoice")}{":"}{' '}{simResult.invoiceRef} {"• "}{__t("Ref")}{":"}{' '}{simResult.gatewayReference || 'N/A'}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {simResult.checkoutUrl && (
                      <a
                        href={simResult.checkoutUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 bg-primary text-light font-semibold rounded-lg"
                      >
                        {__t("Open Checkout URL ↗")}</a>
                    )}
                    <button
                      type="button"
                      onClick={handleSimCheck}
                      className="px-3 py-1.5 bg-surface bg-surface-hover border border-border font-semibold rounded-lg text-fg"
                    >
                      2. Check Live Status (/pay/check)
                    </button>
                    <button
                      type="button"
                      onClick={handleSimVerify}
                      className="px-3 py-1.5 bg-primary text-light font-semibold rounded-lg"
                    >
                      3. Verify &amp; Settle (/pay/verify)
                    </button>
                  </div>
                </>
              )}
              {simCheckResult && (
                <pre className="p-2.5 bg-surface rounded border border-border text-[11px] overflow-x-auto">
                  {JSON.stringify(simCheckResult.liveCheck || simCheckResult, null, 2)}
                </pre>
              )}
              {simVerifyResult && (
                <pre className="p-2.5 bg-surface rounded border border-border text-[11px] overflow-x-auto">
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
            <div key={gw.code} className="bg-surface rounded-xl border border-border p-4 space-y-3 flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-start">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-fg-subtle font-mono">{gw.code}</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary/15 text-primary">
                    {__t("Active Driver")}</span>
                </div>
                <h4 className="font-bold text-sm text-fg mt-2">{gw.name}</h4>
                <p className="text-xs text-fg-subtle mt-1">{gw.description}</p>
              </div>
              <div className="pt-3 border-t border-border flex justify-between items-center">
                <span className="text-[11px] text-fg-subtle font-mono">{(gw.supported_currencies || []).join(', ')}</span>
                <button
                  type="button"
                  onClick={() => handleOpenCreateAccount(gw.code)}
                  className="px-3 py-1 bg-surface-muted bg-surface-hover hover:bg-surface-muted text-fg font-semibold rounded-lg text-xs"
                >
                  {__t("Configure")}</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'currencies' && (
        <div className="bg-surface rounded-xl border border-border p-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-fg">{__t("Supported Currencies & Base Denomination")}</h3>
            <p className="text-xs text-fg-subtle">
              {__t("The primary base currency governs student tuition ledger records and merchant settlement defaults.")}</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {portalCurrencies.map((c) => {
              const isConfirming = confirmBaseCurrencyCode === c.code;
              return (
                <div
                  key={c.code}
                  className={`p-4 rounded-xl border flex flex-col justify-between gap-3 ${
                    c.is_base_currency
                      ? 'border-primary/40 bg-primary/5'
                      : 'border-border bg-surface'
                  }`}
                >
                  <div className="flex justify-between items-center">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-fg">{c.code}</span>
                        <span className="text-xs font-bold text-fg-subtle">({c.symbol})</span>
                        {c.is_base_currency && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary/15 text-primary">
                            {__t("Primary Base")}</span>
                        )}
                      </div>
                      <span className="text-xs text-fg-subtle block mt-0.5">{c.name}</span>
                    </div>
                    {!c.is_base_currency && !isConfirming && (
                      <button
                        type="button"
                        onClick={() => setConfirmBaseCurrencyCode(c.code)}
                        className="px-3 py-1 bg-surface-muted bg-surface-hover hover:bg-surface-muted text-fg-muted text-fg font-semibold text-xs rounded-lg"
                      >
                        {__t("Set Base")}</button>
                    )}
                  </div>
                  {isConfirming && (
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-border text-xs">
                      <span className="text-fg-muted font-medium">{__t("Confirm")}{' '}{c.code} {__t("base?")}</span>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          disabled={actionLoading}
                          onClick={() => handleSetBaseCurrency(c)}
                          className="px-2.5 py-1 bg-primary text-light font-bold rounded"
                        >
                          {__t("Yes")}</button>
                        <button
                          type="button"
                          onClick={() => setConfirmBaseCurrencyCode(null)}
                          className="px-2.5 py-1 bg-surface-muted bg-surface-hover text-fg-muted text-fg font-semibold rounded"
                        >
                          {__t("Cancel")}</button>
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
