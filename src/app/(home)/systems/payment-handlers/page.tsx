'use client';

import React from 'react';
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
  FiLayers,
} from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';

const GATEWAY_INTEGRATIONS = [
  {
    name: 'bKash Tokenized Checkout',
    category: 'Mobile Banking',
    currencies: ['BDT'],
    setupNeeds: 'App Key, App Secret, Merchant Username & Password',
    desc: 'Supports full tokenized grant negotiation, hosted wallet authorization, immediate payment execution, and live payment status queries across both Sandbox testing and Live production.',
  },
  {
    name: 'Nagad Merchant Checkout',
    category: 'Mobile Banking',
    currencies: ['BDT'],
    setupNeeds: 'Merchant ID, Merchant RSA Public Key, Merchant Private Key & Nagad PGW Public Key',
    desc: 'Direct Nagad MFS checkout integration utilizing RSA-SHA256 encrypted handshakes, UAT/Live base URL configuration, and settlement verification upon merchant onboarding.',
  },
  {
    name: 'Easy Payment System (EPS)',
    category: 'Banking Portal',
    currencies: ['BDT'],
    setupNeeds: 'Merchant ID, Store ID, Username, Password & Hash Key',
    desc: 'Connects institutional portals directly to local Bangladeshi bank accounts and MFS wallets using signed HMAC request headers and instant settlement verification.',
  },
  {
    name: 'PayStation Payment Gateway',
    category: 'Payment Aggregator',
    currencies: ['BDT'],
    setupNeeds: 'Merchant ID & Merchant Password',
    desc: 'Delivers fast, multi-channel hosted checkout supporting bKash, Nagad, Rocket, Upay, and bank cards alongside real-time server transaction verification.',
  },
  {
    name: 'SSLCommerz Payment Gateway',
    category: 'Payment Aggregator',
    currencies: ['BDT', 'USD', 'EUR', 'GBP'],
    setupNeeds: 'Store ID & Store Password',
    desc: 'Delivers multi-channel hosted checkout covering local and international cards alongside mobile banking, paired with server validation and automated risk screening.',
  },
  {
    name: 'shurjoPay Merchant Gateway',
    category: 'Payment Aggregator',
    currencies: ['BDT', 'USD'],
    setupNeeds: 'Merchant Username, Password & Merchant Prefix',
    desc: 'Provides token-based session initialization and multi-channel bank and MFS verification workflows tailored for schools, colleges, and academies.',
  },
  {
    name: 'Sonali Bank e-Payment Gateway',
    category: 'Treasury & Banking Portal',
    currencies: ['BDT'],
    setupNeeds: 'Portal ID, Secret Key, Institution Merchant Code & Optional Service ID',
    desc: 'Official national treasury and public institutional e-payment gateway supporting automated challan handshakes, treasury redirects, and status polling.',
  },
  {
    name: 'Pubali Bank E-Payment & Bangla QR',
    category: 'Banking Portal / Bangla QR',
    currencies: ['BDT'],
    setupNeeds: 'Merchant ID, Store / Terminal ID, API Client ID, Signing Secret Key & Optional Bangla QR Service ID',
    desc: 'Connects institutional collections to Pubali Bank e-Payment, Bangla QR merchant solutions, and PI Internet Banking channels with signed checksum validation.',
  },
  {
    name: 'Stripe Connect & Card Processing',
    category: 'Global Card Processing',
    currencies: ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'SGD', 'BDT'],
    setupNeeds: 'Publishable Key, Secret Key, Optional Webhook Signing Secret & Connected Account',
    desc: 'Enables global debit and credit cards, Apple Pay, and Google Pay through hosted Checkout Sessions protected by cryptographic webhook signature verification.',
  },
  {
    name: 'PayPal Commerce Platform',
    category: 'International Wallet',
    currencies: ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'SGD'],
    setupNeeds: 'Client ID, Client Secret & Optional Webhook Identifier',
    desc: 'Integrates OAuth2 order creation and capture workflows for international tuition collection, cross-border admissions, and online course enrollments.',
  },
  {
    name: 'Paddle Billing',
    category: 'Global Merchant of Record',
    currencies: ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'SGD'],
    setupNeeds: 'Vendor / Account ID, API Key, Optional Client Token & Webhook Secret',
    desc: 'Global tax-compliant international card checkout backed by cryptographic signature verification for cross-border students and learners.',
  },
];

const CORE_HIGHLIGHTS = [
  {
    icon: <FiLock className="w-6 h-6 text-primary" />,
    title: 'Per-Tenant Encrypted Vault',
    desc: 'Every institution connects its own merchant keys encrypted with authenticated AES-256-GCM envelopes using unique initialization vectors and integrity tags.',
  },
  {
    icon: <FiShuffle className="w-6 h-6 text-secondary" />,
    title: 'Purpose & Failover Routing',
    desc: 'Route tuition, exams, admissions, hostel dues, and courses through a single universal account or split each purpose across specialized primary and fallback accounts.',
  },
  {
    icon: <FiShield className="w-6 h-6 text-primary" />,
    title: 'Zero-Trust Settlement Checks',
    desc: 'Every callback and webhook validates cryptographic signatures, gateway fraud risk flags, settled amount totals, and currency parity before clearing invoices.',
  },
];

const FEE_PURPOSES = [
  {
    title: 'All Institutional Fees (Universal Default)',
    desc: 'Catch-all default account automatically used across tuition, exams, admissions, courses, and campus dues when modular overrides are not set.',
  },
  {
    title: 'Education & Monthly Tuition Fees',
    desc: 'Dedicated merchant routing for recurring monthly academic tuition, lab fees, and session charges.',
  },
  {
    title: 'Examination & Admit Card Fees',
    desc: 'Handles term exams, semester finals, practical assessments, and board registration fees cleanly.',
  },
  {
    title: 'Admission Circular & Applicant Fees',
    desc: 'Powers public online admission form purchases and entrance registration fees without requiring login.',
  },
  {
    title: 'Residential Hall & Hostel Fees',
    desc: 'Supports both global residential routing and hall-specific account overrides for separate dormitory banks.',
  },
  {
    title: 'Course & LMS Enrollment Fees',
    desc: 'Processes public and student course checkouts, discount redemptions, and automatic enrollment activation on settlement.',
  },
  {
    title: 'Other & Miscellaneous Dues',
    desc: 'Handles library fines, replacement ID cards, transcripts, certificates, and extracurricular charges.',
  },
];

const FRONTEND_EXPERIENCES = [
  {
    title: 'Unified 3-Category Finance Portal (Staff & Officer)',
    sub: 'Fee Adjustments, Payments & Withdraws',
    points: [
      'Category 1 (Fee Adjustments): Dedicated Fee Adjust workstations for Education, Admission, Exam, Course, Residence, and Other institutional fees',
      'Category 2 (View Payments & Gateways): Unified Paid/Unpaid ledgers, Multi-Gateway Configuration, Purpose Routing Matrix, and Counter Payment Desk',
      'Category 3 (Balance & Withdraws): Real-time per-gateway balance tracking, institutional withdrawal requests, approval workflow, and payout ledger audit',
      'Mirrored seamlessly in both Staff Panel and Officer Panel with per-module RBAC and collector tracking across manual settlements',
    ],
  },
  {
    title: 'Multi-Account Payment Launcher & Counter Fallback',
    sub: 'Purpose-Aware Student & Public Checkout',
    points: [
      'Automatically filters displayed payment choices strictly to the active merchant accounts assigned for that specific fee purpose',
      'When no active gateway is configured or assigned for a fee category, clearly shows "No gateway found. Contact the counter." and halts online submission',
      'Supports direct Counter Payment collection by allowed Staff and Officers with cash, bank deposit, or manual MFS audit logging',
    ],
  },
  {
    title: 'Branded Multi-Step Checkout Modal',
    sub: 'Guided In-Portal Fee Experience',
    points: [
      'Supports guided wallet input, card number and expiry formatting, aggregator channel selection, and treasury flows inside a responsive interface',
      'Dynamically formats balances and currency symbols across all supported domestic and international denominations',
      'Generates immediate confirmation receipts with invoice numbers and gateway transaction references',
    ],
  },
  {
    title: 'Self-Service Dues & Ledger Portals',
    sub: 'Dues Lookup, Tracking & Financial Reconciliation',
    points: [
      'Lets students and parents query outstanding tuition, exam, admission, or hostel bills safely while masking personal contact details',
      'Unified staff payment logs track initiated, pending, settled, failed, cancelled, and refunded attempts alongside custom printable receipt templates',
    ],
  },
];

const BACKEND_HANDLERS = [
  {
    title: 'Gateway Configuration & Credential Engine',
    desc: 'Validates gateway compatibility against institution currency, seals sensitive keys with AES-256-GCM before storage, prevents masked placeholder strings from overwriting real secrets, and merges unsaved edits safely during connection tests.',
  },
  {
    title: 'Route Resolution & Checkout Initiation',
    desc: 'Ranks active merchant accounts by explicit selection, exact fee category or hostel match, universal fallback, and institution default—writing a pre-flight ledger entry before requesting a checkout session from the upstream driver.',
  },
  {
    title: 'Callback Normalization & Live Status Polling',
    desc: 'Normalizes provider GET or POST redirects across JSON and form-encoded payloads, handles explicit user cancellations safely, polls live gateway transaction endpoints on demand, and routes confirmed payments into settlement.',
  },
  {
    title: 'Webhook Ingestion & Anti-Tamper Validation',
    desc: 'Matches asynchronous webhooks from card, wallet, and aggregator networks back to tenant invoices, validates provider cryptographic signatures, screens risk levels, checks settled amount and currency parity, and triggers idempotent invoice clearing.',
  },
];

export default function PaymentHandlersPage() {
  const { t } = useTranslation('common');
  const fadeUp: any = {
    hidden: { opacity: 0, y: 30 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.7, ease: [0.16, 1, 0.3, 1] } },
  };
  const stagger: any = {
    hidden: {},
    visible: { transition: { staggerChildren: 0.12 } },
  };

  return (
    <div className="text-slate-900 dark:text-slate-100 w-full antialiased pt-6">
      {/* Editorial Hero matching (home)/about */}
      <section className="w-full p-4 md:p-10 lg:p-20">
        <motion.div initial="hidden" animate="visible" variants={stagger} className="w-full">
          <motion.span
            variants={fadeUp}
            className="inline-block uppercase tracking-[0.25em] text-xs font-semibold text-slate-400 dark:text-slate-500 mb-8"
          >
            {t("Payment Gateway Architecture")}</motion.span>

          <motion.h1
            variants={fadeUp}
            className="text-4xl sm:text-5xl lg:text-8xl font-semibold leading-[1.05] tracking-tight text-slate-900 dark:text-white mb-10"
          >
            <>
              {t("Multi-Currency")}<br />
              <span className="text-transparent bg-clip-text bg-linear-to-r from-slate-900 via-primary to-secondary dark:from-white dark:via-primary-light dark:to-secondary-light">
                {t("Payment Handlers")}
              </span>
            </>
          </motion.h1>

          <motion.p
            variants={fadeUp}
            className="text-2xl md:text-3xl font-medium leading-snug text-slate-600 dark:text-slate-300 mb-10 max-w-4xl"
          >
            <>
              {t("Connect institutional merchant accounts directly")}—{' '}
              <span className="text-slate-900 dark:text-white font-semibold">
                {t("encrypted at rest, routed by fee purpose, and verified before settlement.")}
              </span>
            </>
          </motion.p>

          <motion.p
            variants={fadeUp}
            className="text-lg text-slate-500 dark:text-slate-400 leading-relaxed mb-14 max-w-4xl"
          >
            {t('Every educational portal configures its own domestic and international payment gateways across sandbox and live environments. From frontend checkout modals to server-side driver dispatchers and webhook integrity validators, every payment step stays isolated, auditable, and resilient.')}
          </motion.p>

          <motion.div variants={fadeUp} className="flex flex-col sm:flex-row gap-4">
            <Link
              href="/systems/academics"
              className="inline-flex items-center justify-center px-8 py-4 bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-semibold rounded-full hover:bg-primary dark:hover:bg-primary dark:hover:text-white transition-all duration-300 shadow-md"
            >
              {t("Explore Academic Architecture")}{" →"}</Link>
            <Link
              href="/packages"
              className="inline-flex items-center justify-center px-8 py-4 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 font-semibold rounded-full hover:border-primary-light hover:text-primary hover:bg-primary/10 transition-all duration-300"
            >
              {t("Explore Packages")}</Link>
          </motion.div>
        </motion.div>
      </section>

      <div className="w-full h-px bg-slate-100 dark:bg-slate-800" />

      {/* 3 Core Architectural Highlights */}
      <section className="w-full py-24 px-6 mx-auto">
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: false, margin: '-40px' }}
          variants={stagger}
          className="grid grid-cols-1 md:grid-cols-3 gap-12"
        >
          {CORE_HIGHLIGHTS.map((item, i) => (
            <motion.div key={i} variants={fadeUp} className="flex flex-col gap-4">
              <div className="p-3 bg-slate-50 dark:bg-slate-800/80 rounded-xl w-fit border border-slate-100 dark:border-slate-700">
                {item.icon}
              </div>
              <h2 className="text-xl font-semibold text-slate-900 dark:text-white tracking-tight">{t(item.title)}</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">{t(item.desc)}</p>
            </motion.div>
          ))}
        </motion.div>
      </section>

      <div className="w-full h-px bg-slate-100 dark:bg-slate-800" />

      {/* All 10 Supported Payment Gateway Integrations Shown Sequentially One After Another */}
      <section className="w-full py-24 px-6 bg-slate-50 dark:bg-slate-900/40">
        <div className="mx-auto grid md:grid-cols-[1fr_2fr] gap-20 items-start">
          <motion.div
            className="md:sticky md:top-28"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: false }}
            variants={fadeUp}
          >
            <span className="text-xs font-semibold tracking-widest text-primary uppercase block mb-3">
              {t("Gateway Adapter Drivers")}</span>
            <h2 className="text-4xl md:text-5xl font-semibold text-slate-900 dark:text-white leading-tight mb-6">
              {t("10 Supported Payment")}<br />
              {t("Gateway Integrations")}</h2>
            <p className="text-lg text-slate-500 dark:text-slate-400 leading-relaxed">
              {t("Each provider runs through a dedicated adapter file supporting connection testing, checkout creation, live status polling, and cryptographic verification—allowing institutions to run multiple gateways in parallel.")}</p>
          </motion.div>

          <motion.div
            className="flex flex-col gap-0"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: false, margin: '-80px' }}
            variants={stagger}
          >
            {GATEWAY_INTEGRATIONS.map((gw, idx) => (
              <motion.div
                key={gw.name}
                variants={fadeUp}
                className="relative pl-10 pb-14 border-l-2 border-slate-200 dark:border-slate-700 last:border-transparent group"
              >
                <div className="absolute -left-2.25 top-1 w-4 h-4 rounded-full bg-white dark:bg-slate-900 border-2 border-slate-300 dark:border-slate-600 group-hover:border-primary group-hover:bg-primary/10 transition-all duration-300" />
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-primary">
                    0{idx + 1} • {t(gw.category)}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {gw.currencies.map((cur) => (
                      <span
                        key={cur}
                        className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                      >
                        {cur}
                      </span>
                    ))}
                  </div>
                </div>
                <h3 className="text-2xl font-semibold text-slate-900 dark:text-white mb-2">{t(gw.name)}</h3>
                <p className="text-base text-slate-500 dark:text-slate-400 leading-relaxed mb-3">{t(gw.desc)}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">{t("Merchant Credentials")}{":"}</span>{' '}
                  {t(gw.setupNeeds)}
                </p>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      <div className="w-full h-px bg-slate-100 dark:bg-slate-800" />

      {/* Purpose Routing Matrix */}
      <section className="w-full py-24 px-6">
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: false }}
          variants={stagger}
          className="text-center mb-16 max-w-3xl mx-auto"
        >
          <motion.span
            variants={fadeUp}
            className="text-xs font-semibold tracking-widest text-primary uppercase block mb-2"
          >
            {t("Intelligent Routing Engine")}</motion.span>
          <motion.h2
            variants={fadeUp}
            className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-white mb-4"
          >
            {t("Fee Purpose Assignment & Failover Matrix")}</motion.h2>
          <motion.p variants={fadeUp} className="text-sm sm:text-base text-slate-500 dark:text-slate-400">
            {t("Assign universal defaults or map dedicated primary and fallback merchant accounts—including per-hostel residential overrides—to all seven institutional fee workflows.")}</motion.p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {FEE_PURPOSES.map((fp) => (
            <div
              key={fp.title}
              className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs hover:shadow-md hover:border-primary/40 transition-all space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <FiCreditCard className="text-primary" />
                <FiGlobe className="text-slate-400" />
              </div>
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">{t(fp.title)}</h3>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">{t(fp.desc)}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Dark Contrast Band: 4-Stage Orchestration & Anti-Tamper Guarantee */}
      <section className="w-full py-28 px-6 bg-slate-900">
        <motion.div
          className="mx-auto text-center flex flex-col items-center max-w-5xl"
          initial="hidden"
          whileInView="visible"
          viewport={{ once: false }}
          variants={fadeUp}
        >
          <span className="text-xs font-semibold tracking-widest text-primary-light uppercase mb-4">
            {t("Four-Stage Orchestration Pipeline")}</span>
          <h2 className="text-4xl sm:text-6xl font-semibold tracking-tight leading-[1.08] text-white mb-10">
            {t("Encrypt. Route.")}<br />
            {t("Initiate. Settle.")}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 w-full text-left">
            {[
              {
                num: '01',
                title: 'Encrypt & Store',
                text: 'Merchant secrets are encrypted with AES-256-GCM prior to storage and masked whenever viewed in the staff console.',
              },
              {
                num: '02',
                title: 'Route Resolution',
                text: 'Dispatcher ranks explicit selection, exact purpose or hostel match, universal default, and active fallback accounts.',
              },
              {
                num: '03',
                title: 'Pre-Flight Session',
                text: 'A ledger entry is logged first so callback and cancel links remain reliably bound before upstream redirection.',
              },
              {
                num: '04',
                title: 'Zero-Trust Verify',
                text: 'HMAC signatures, risk flags, amount totals, and currency parity are verified prior to atomic invoice settlement.',
              },
            ].map((st) => (
              <div key={st.num} className="p-6 rounded-3xl bg-white/5 border border-white/10 space-y-2">
                <span className="text-xs font-mono font-bold text-primary-light">{t("STAGE")}{' '}{st.num}</span>
                <h3 className="text-base font-semibold text-white">{t(st.title)}</h3>
                <p className="text-xs text-slate-300 leading-relaxed">{t(st.text)}</p>
              </div>
            ))}
          </div>
        </motion.div>
      </section>

      {/* Frontend Payment Systems */}
      <section className="w-full py-24 px-6 bg-slate-50 dark:bg-slate-900/40">
        <div className="text-center mb-16 max-w-3xl mx-auto">
          <span className="text-xs font-semibold tracking-widest text-primary uppercase block mb-2">
            {t("Frontend Systems")}</span>
          <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-white mb-4">
            {t("Interactive Checkout & Administration Interfaces")}</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {FRONTEND_EXPERIENCES.map((ui) => (
            <div
              key={ui.title}
              className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4"
            >
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <FiLayout className="text-primary" />
                  <h3 className="text-lg font-semibold text-slate-900 dark:text-white">{t(ui.title)}</h3>
                </div>
                <span className="text-xs text-slate-500 dark:text-slate-400">{t(ui.sub)}</span>
              </div>
              <ul className="space-y-2.5">
                {ui.points.map((pt, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                    <FiCheckCircle className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                    <span>{t(pt)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <div className="w-full h-px bg-slate-100 dark:bg-slate-800" />

      {/* Backend Payment Handler Services */}
      <section className="w-full py-24 px-6">
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: false }}
          variants={stagger}
          className="text-center mb-16 max-w-3xl mx-auto"
        >
          <motion.span
            variants={fadeUp}
            className="text-xs font-semibold tracking-widest text-primary uppercase block mb-2"
          >
            {t("Backend Handler Pipeline")}</motion.span>
          <motion.h2
            variants={fadeUp}
            className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-white mb-4"
          >
            {t("Server-Side Processing, Callbacks & Webhooks")}</motion.h2>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {BACKEND_HANDLERS.map((svc, idx) => (
            <div key={svc.title} className="border-t border-slate-200 dark:border-slate-800 pt-6 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white text-base">
                {idx % 2 === 0 ? (
                  <FiServer className="w-5 h-5 text-primary shrink-0" />
                ) : (
                  <FiActivity className="w-5 h-5 text-secondary shrink-0" />
                )}
                <span>{t(svc.title)}</span>
              </div>
              <p className="text-slate-500 dark:text-slate-400 text-xs sm:text-sm leading-relaxed pl-7">{t(svc.desc)}</p>
            </div>
          ))}
        </div>

        <div className="mt-16 pt-10 border-t border-slate-100 dark:border-slate-800 text-center">
          <div className="inline-flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-4">
            <FiLayers className="text-primary" /> {t("Built with full tenant ledger isolation, currency sync, and receipt automation")}</div>
        </div>
      </section>
    </div>
  );
}
