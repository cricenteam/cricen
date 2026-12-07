'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  FiCreditCard,
  FiShield,
  FiLock,
  FiShuffle,
  FiServer,
  FiLayout,
  FiCheckCircle,
  FiActivity,
  FiGlobe,
  FiArrowRight,
  FiLayers,
} from 'react-icons/fi';

const GATEWAY_PROVIDERS = [
  {
    id: 'bkash',
    name: 'bKash Tokenized Checkout',
    category: 'Mobile Banking',
    currencies: ['BDT'],
    setupNeeds: 'App Key, App Secret, Merchant Username & Password',
    notes:
      'Supports full tokenized grant negotiation, hosted wallet authorization, immediate payment execution, and live status queries across Sandbox and Live production.',
  },
  {
    id: 'eps',
    name: 'Easy Payment System (EPS)',
    category: 'Banking Portal',
    currencies: ['BDT'],
    setupNeeds: 'Merchant ID, Store ID, Username, Password & Hash Key',
    notes:
      'Connects institutional portals to local Bangladeshi banks and mobile wallets using signed HMAC request headers and instant settlement verification.',
  },
  {
    id: 'sslcommerz',
    name: 'SSLCommerz Payment Gateway',
    category: 'Aggregator',
    currencies: ['BDT', 'USD', 'EUR', 'GBP'],
    setupNeeds: 'Store ID & Store Password',
    notes:
      'Delivers multi-channel checkout covering local/international cards and MFS wallets, paired with IPN validation and automated fraud risk screening.',
  },
  {
    id: 'surjopay',
    name: 'shurjoPay Merchant Gateway',
    category: 'Aggregator',
    currencies: ['BDT', 'USD'],
    setupNeeds: 'Merchant Username, Password & Assigned Prefix',
    notes:
      'Provides token-based session initialization and bank/MFS verification workflows tailored for educational institutions.',
  },
  {
    id: 'sonali_gateway',
    name: 'Sonali Bank e-Payment Gateway',
    category: 'Treasury / Banking Portal',
    currencies: ['BDT'],
    setupNeeds: 'Portal ID, Secret Key, Institution Code & Service ID',
    notes:
      'Official national treasury and public institutional e-payment gateway with automated challan handshakes and status polling.',
  },
  {
    id: 'stripe',
    name: 'Stripe Connect & Card Processing',
    category: 'Global Cards',
    currencies: ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'SGD', 'BDT'],
    setupNeeds: 'Publishable Key, Secret Key, Optional Webhook Signing Secret & Connected Account',
    notes:
      'Enables global debit/credit cards, Apple Pay, and Google Pay through hosted Checkout Sessions with cryptographic webhook signature verification.',
  },
  {
    id: 'paypal',
    name: 'PayPal Commerce Platform',
    category: 'Global Wallet',
    currencies: ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'SGD'],
    setupNeeds: 'Client ID, Client Secret & Optional Webhook Identifier',
    notes:
      'Integrates OAuth2 order creation and capture flows for international tuition collection and online course enrollments.',
  },
  {
    id: 'paddle',
    name: 'Paddle Billing',
    category: 'Merchant of Record',
    currencies: ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'SGD'],
    setupNeeds: 'Vendor / Account ID, API Key, Client Token & Webhook Secret',
    notes:
      'Global tax-compliant checkout transactions backed by cryptographic webhook verification for cross-border students.',
  },
];

const FEE_PURPOSES = [
  { label: 'All Institutional Fees (Universal Default)', scope: 'Global catch-all fallback route across every campus fee type' },
  { label: 'Education / Tuition Fees', scope: 'Monthly school and college tuition, lab fees, and session charges' },
  { label: 'Examination & Admit Card Fees', scope: 'Term exams, semester finals, practicals, and board registration dues' },
  { label: 'Admission Circular & Application Fees', scope: 'Online admission form purchases and applicant registration' },
  { label: 'Residential Hall & Hostel Fees', scope: 'Dormitory rent, dining charges, and optional per-hostel gateway overrides' },
  { label: 'Course & LMS Enrollment Fees', scope: 'Public or student course checkout, discounts, and instant access unlocking' },
  { label: 'Other & Miscellaneous Dues', scope: 'Library fines, ID card re-issuance, certificates, and activity charges' },
];

const FRONTEND_SYSTEMS = [
  {
    component: 'Staff Gateway & Routing Studio',
    audience: 'Institutional Finance & System Admins',
    features: [
      'Merchant Account Manager: Connect unlimited sandbox and live accounts per gateway with dynamic credential forms, masked secret previews, active toggles, and one-click connection ping tests.',
      'Purpose Routing Matrix: Switch between Universal Mode (one primary & fallback gateway for all fees) and Modular Mode (assign dedicated accounts per fee category or residential hostel).',
      'End-to-End Checkout Simulator: Test payment creation, live upstream status polling, and verification directly inside the admin studio before going live.',
      'Multi-Currency Manager: Maintain portal exchange rates and switch institutional base currencies safely with automatic provider compatibility checks.',
    ],
  },
  {
    component: 'Multi-Account Payment Launcher Modal',
    audience: 'Students, Applicants & Guardians',
    features: [
      'Purpose-Aware Gateway Picker: Automatically displays only the active accounts routed for the invoice category (tuition, exam, admission, hostel, or course) with clear sandbox/live indicators.',
      'Smart Payer Collection: Captures optional payer contact metadata, initiates a secure checkout session, and handles hosted gateway redirects or instant confirmation smoothly.',
      'Guided Recovery States: Displays human-readable validation and gateway response feedback without losing invoice context.',
    ],
  },
  {
    component: 'Interactive Branded Checkout Experience',
    audience: 'Guided Multi-Step Fee Checkout',
    features: [
      'Tailored Input Flows: Supports mobile wallet verification steps, card formatting helpers, aggregator channel tabs, and treasury portal selections inside a clean modal interface.',
      'Multi-Currency Awareness: Dynamically renders local currency symbols and formatted payable balances matching the tenant base denomination.',
      'Instant Receipt Projection: Summarizes settled amounts, transaction references, and confirmation details immediately after verification.',
    ],
  },
  {
    component: 'Dedicated Fee & Ledger Portals',
    audience: 'Student, Learner & Accounting Teams',
    features: [
      'Self-Service Dues Lookup: Lets guardians and students check outstanding tuition, exam, and residence bills by roll, registration, or tracking number while keeping personal details masked.',
      'Unified Ledger & Receipts: Tracks initiated, pending, verified, failed, and refunded transactions with downloadable receipt templates and payroll reconciliation.',
    ],
  },
];

const PAYMENT_BACKEND_SYSTEMS = [
  {
    title: 'Configuration & Permission Gateway',
    scope: 'Merchant Vault, Currency Sync & Routing Matrix',
    desc: 'Handles merchant onboarding, validates selected currencies against each provider’s supported list, manages primary and fallback assignments per fee category, runs non-destructive credential tests, and invalidates caches when institutional currency changes.',
  },
  {
    title: 'Intelligent Route Resolution & Initiation',
    scope: 'Pre-Flight Ledger & Hosted Checkout Creation',
    desc: 'Resolves the optimal active gateway account (checking explicit selection, exact purpose/hostel match, universal default, and fallback candidates), records an initiated audit row before calling the provider, decrypts credentials in memory, and returns secure checkout redirect URLs.',
  },
  {
    title: 'Callback, Live Status Check & Settlement Pipeline',
    scope: 'Redirect Handling & Upstream Polling',
    desc: 'Normalizes GET/POST JSON or form-encoded provider redirects, gracefully marks user cancellations or failures, polls live gateway status APIs on demand, and routes confirmed payments into idempotent financial settlement—including instant LMS course activation.',
  },
  {
    title: 'Webhook Ingestion & Integrity Validator',
    scope: 'Asynchronous Provider Events & Anti-Tamper Checks',
    desc: 'Ingests asynchronous webhooks across mobile banking, aggregator, and international card networks, matches external references back to tenant transactions, verifies cryptographic webhook headers, checks gateway risk flags, and enforces exact amount and currency parity before marking invoices paid.',
  },
];

const LEDGER_LAYERS = [
  {
    name: 'Provider Registry',
    desc: 'Defines active supported payment drivers, categories, supported currencies, and dynamic form schemas for credential capture.',
  },
  {
    name: 'Encrypted Account Vault',
    desc: 'Stores per-tenant merchant accounts, sandbox/live modes, settlement currencies, payout preferences, verification status, and encrypted credentials.',
  },
  {
    name: 'Purpose Assignment Matrix',
    desc: 'Maps fee types and optional residential halls to primary and fallback merchant accounts with ordering priority and portal visibility flags.',
  },
  {
    name: 'Multi-Gateway Audit Ledger',
    desc: 'Maintains immutable logs for every attempt including gross amounts, processing fees, platform/net splits, gateway references, and validation states.',
  },
  {
    name: 'Tenant Currency Registry',
    desc: 'Synchronizes the institution’s primary operating currency and custom multi-currency conversion rates cleanly across invoices and gateways.',
  },
];

const PIPELINE_STAGES = [
  {
    step: '01',
    title: 'Encrypt & Store',
    desc: 'Merchant keys entered by finance staff are encrypted on the server using AES-256-GCM with unique initialization vectors and authentication tags before database persistence.',
  },
  {
    step: '02',
    title: 'Route Resolution',
    desc: 'At checkout, the dispatcher ranks active candidates by exact fee purpose and residential hall match, falling back to universal or default accounts if needed.',
  },
  {
    step: '03',
    title: 'Initiate & Redirect',
    desc: 'A pre-flight ledger transaction is created first so callback and cancel links remain reliably bound while the chosen provider generates a hosted checkout session.',
  },
  {
    step: '04',
    title: 'Verify & Settle',
    desc: 'Returned callbacks and webhooks undergo signature, risk, amount, and currency validation before idempotently settling tuition, exam, admission, or course balances.',
  },
];

export default function PaymentHandlersPage() {
  const [selectedProviderId, setSelectedProviderId] = useState<string>('bkash');
  const activeProvider = GATEWAY_PROVIDERS.find((d) => d.id === selectedProviderId) || GATEWAY_PROVIDERS[0];

  const fadeUp: any = {
    hidden: { opacity: 0, y: 24 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.5 } },
  };

  return (
    <div className="w-full text-slate-900 dark:text-slate-100 antialiased">
      {/* Hero */}
      <section className="w-full bg-slate-900 dark:bg-slate-950 text-white border-b border-slate-800 px-4 sm:px-6 lg:px-12 py-16 lg:py-24">
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-semibold tracking-wider uppercase text-emerald-300">
            <FiCreditCard /> Multi-Gateway Payment Architecture
          </div>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.08] max-w-4xl">
            Multi-Tenant{' '}
            <span className="text-transparent bg-clip-text bg-linear-to-r from-emerald-300 via-teal-300 to-sky-400">
              Payment Gateways &amp; API Handlers
            </span>
          </h1>
          <p className="text-base sm:text-lg text-slate-300 max-w-3xl leading-relaxed">
            Built so every institution can collect tuition, examination, admission, residential hostel, and course fees
            using its own merchant accounts across 8 domestic and global gateways. Powered by authenticated credential
            encryption, smart purpose-based routing, interactive checkout components, and tamper-proof settlement
            verification.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/academics"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-primary hover:bg-primary-dark text-white font-semibold text-sm transition shadow-lg"
            >
              <span>Academic Management System</span>
              <FiArrowRight />
            </Link>
            <Link
              href="/packages"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white/10 hover:bg-white/15 border border-white/20 text-white font-semibold text-sm transition"
            >
              Explore Packages
            </Link>
          </div>
        </div>
      </section>

      {/* 4 Core Execution Stages */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 py-14 space-y-8">
        <div className="space-y-2">
          <span className="text-xs font-bold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
            End-to-End Orchestration
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Four-Stage Payment Lifecycle
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {PIPELINE_STAGES.map((item) => (
            <motion.div
              key={item.step}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              variants={fadeUp}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3 shadow-2xs"
            >
              <span className="inline-block text-xs font-bold font-mono px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                STAGE {item.step}
              </span>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">{item.title}</h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{item.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Interactive Gateway Providers Explorer */}
      <section className="w-full bg-white dark:bg-slate-900/60 border-y border-slate-200 dark:border-slate-800 py-16 px-4 sm:px-6 lg:px-12">
        <div className="max-w-7xl mx-auto space-y-8">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
              <FiGlobe /> Unified Gateway Adapter Layer
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              8 Supported Payment Gateway Integrations
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-3xl">
              Each gateway driver implements a standardized adapter interface covering connection testing, payment
              initiation, status polling, and verification—so switching providers or running multiple gateways side by
              side requires zero code changes.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {GATEWAY_PROVIDERS.map((gw) => (
              <button
                key={gw.id}
                type="button"
                onClick={() => setSelectedProviderId(gw.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  selectedProviderId === gw.id
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                    : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-400'
                }`}
              >
                {gw.name}
              </button>
            ))}
          </div>

          <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-xs font-bold">
                  {activeProvider.category}
                </span>
                <span className="text-xs font-medium text-slate-500">Sandbox &amp; Live Modes Supported</span>
              </div>
              <h3 className="text-xl font-bold text-slate-900 dark:text-white">{activeProvider.name}</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{activeProvider.notes}</p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-xs font-semibold text-slate-500">Supported Currencies:</span>
                {activeProvider.currencies.map((cur) => (
                  <span
                    key={cur}
                    className="px-2.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px] font-mono font-bold"
                  >
                    {cur}
                  </span>
                ))}
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500 border-b border-slate-100 dark:border-slate-800 pb-2">
                <FiLock className="text-emerald-600" /> Merchant Onboarding Requirements
              </div>
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {activeProvider.setupNeeds}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Sensitive keys and secrets are automatically masked in staff dashboards and encrypted before storage.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Encryption & Purpose Routing Overview */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 py-16 grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 shadow-2xs">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
            <FiShield /> Cryptographic Credential Vault
          </div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Authenticated AES-256-GCM Secret Protection
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Every institution brings its own merchant credentials without sharing keys with the platform globally or
            with other tenants. Before saving, sensitive credentials are sealed inside authenticated AES-256-GCM
            encrypted envelopes using per-record random initialization vectors and cryptographic integrity tags.
          </p>
          <ul className="space-y-2 text-xs sm:text-sm text-slate-700 dark:text-slate-300 pt-1">
            <li className="flex items-start gap-2">
              <FiCheckCircle className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              <span>Secret values are never returned in plaintext to browser clients—only partially masked previews.</span>
            </li>
            <li className="flex items-start gap-2">
              <FiCheckCircle className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              <span>Editing account labels, active status, or currencies preserves existing encrypted secrets safely.</span>
            </li>
            <li className="flex items-start gap-2">
              <FiCheckCircle className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              <span>Connection tests merge unsaved edits in memory without mutating live production credentials.</span>
            </li>
          </ul>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 shadow-2xs">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
            <FiShuffle /> Smart Purpose Routing Matrix
          </div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Flexible Routing Across 7 Fee Categories
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {FEE_PURPOSES.map((fp) => (
              <div key={fp.label} className="py-2.5 space-y-0.5">
                <div className="text-xs font-bold text-slate-900 dark:text-white">{fp.label}</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">{fp.scope}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Frontend Components Section */}
      <section className="w-full bg-slate-100/70 dark:bg-slate-900/40 border-y border-slate-200 dark:border-slate-800 py-16 px-4 sm:px-6 lg:px-12">
        <div className="max-w-7xl mx-auto space-y-8">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-sky-600 dark:text-sky-400">
              <FiLayout /> Frontend Checkout &amp; Admin Studio
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              Payment Gateway Frontend Architecture
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {FRONTEND_SYSTEMS.map((ui) => (
              <div
                key={ui.component}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 shadow-2xs"
              >
                <div className="border-b border-slate-100 dark:border-slate-800 pb-3 flex items-center justify-between gap-2 flex-wrap">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">{ui.component}</h3>
                  <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300">
                    {ui.audience}
                  </span>
                </div>
                <ul className="space-y-2.5">
                  {ui.features.map((feat, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                      <FiCheckCircle className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Architecture Layers & Backend Services */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 py-16 space-y-12">
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-purple-600 dark:text-purple-400">
            <FiLayers /> Financial Data Architecture
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Core Storage Layers Powering Multi-Gateway Billing
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {LEDGER_LAYERS.map((layer) => (
              <div
                key={layer.name}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2 shadow-2xs"
              >
                <h3 className="text-xs font-bold text-purple-600 dark:text-purple-400">{layer.name}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{layer.desc}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-6">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-blue-600 dark:text-blue-400">
            <FiServer /> Payment Handler Services
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            How Backend Payment Handlers &amp; Webhooks Work
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {PAYMENT_BACKEND_SYSTEMS.map((svc) => (
              <div
                key={svc.title}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-3 shadow-2xs"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <FiActivity className="text-emerald-500 shrink-0" />
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">{svc.title}</h3>
                  </div>
                  <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                    {svc.scope}
                  </span>
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{svc.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Integrity & Tamper Checks Summary */}
        <div className="bg-slate-900 dark:bg-slate-950 text-white border border-slate-800 rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
              <FiShield /> Zero-Trust Settlement Validation
            </div>
            <h3 className="text-xl font-bold">Tamper-Proof Payment Verification</h3>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Every callback return and webhook event verifies provider cryptographic signatures, inspects gateway fraud
              risk indicators, confirms settled amounts meet invoice totals, and enforces currency parity before marking
              any tuition, examination, admission, or course enrollment settled.
            </p>
          </div>
          <Link
            href="/academics"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white text-slate-900 font-bold text-xs sm:text-sm hover:bg-slate-100 transition shrink-0"
          >
            <span>Explore Academic System</span>
            <FiArrowRight />
          </Link>
        </div>
      </section>
    </div>
  );
}
