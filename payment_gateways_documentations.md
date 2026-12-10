# 💳 Official Payment Gateways — Documentation & Integration Hub

> A curated reference guide containing verified official documentation, developer portals, and merchant onboarding resources for international and Bangladeshi payment gateways.

---

## 📊 Quick Overview & API Availability

| Gateway | Region | Integration Type | Public API Docs | Official Portal / Docs |
| :--- | :---: | :--- | :---: | :--- |
| **Stripe** | 🌍 Global | Direct Card / Wallet / Bank | ✅ Public | [Stripe API Reference](https://docs.stripe.com/api) |
| **Paddle** | 🌍 Global | Merchant of Record (MoR) | ✅ Public | [Paddle Developer Docs](https://developer.paddle.com/) |
| **SSLCommerz** | 🇧🇩 Bangladesh | Payment Aggregator | ✅ Public | [SSLCommerz Docs](https://developer.sslcommerz.com/docs.html) |
| **shurjoPay** | 🇧🇩 Bangladesh | Payment Aggregator | ✅ Public | [shurjoPay Developer Portal](https://shurjopay.com.bd/frontend-developers/frontend-developers-page) |
| **bKash** | 🇧🇩 Bangladesh | Mobile Financial Service (MFS) | ✅ Public | [bKash Developer Docs](https://developer.bka.sh/docs/checkout-url-process-overview) |
| **Nagad** | 🇧🇩 Bangladesh | Mobile Financial Service (MFS) | 🔒 Onboarding Required | [Nagad Merchant Portal](https://nagad.com.bd/en/forms/?form=be-a-merchant) |
| **Sonali Gateway** | 🇧🇩 Bangladesh | Bank Payment Gateway | 🔒 Onboarding Required | [Sonali e-Payment Info](https://www.sonalibank.com.bd/SonaliePaymentGateway.php) |
| **Pubali Bank** | 🇧🇩 Bangladesh | Bank Payment Gateway / QR | 🔒 Onboarding Required | [Pubali E-Payment](https://www.pubalibangla.com/EPAYMENT) |

---

## 🌍 International Payment Gateways

### 1. Stripe
* **Status:** `🟢 Open Developer Access`
* **Key Features:** RESTful APIs, Webhooks, Stripe Checkout, Billing/Subscriptions, and official server/client SDKs.
* **Official Resources:**
  * 📘 [Stripe API Reference](https://docs.stripe.com/api)

### 2. Paddle
* **Status:** `🟢 Open Developer Access`
* **Key Features:** Merchant of Record (handles global sales tax/VAT automatically), `Paddle.js` overlay/inline checkout, and webhook event notifications.
* **Official Resources:**
  * 📘 [Paddle Developer Documentation](https://developer.paddle.com/)
  * 🛠️ [Ways to Integrate Paddle](https://www.paddle.com/billing/integration)

---

## 🇧🇩 Bangladeshi Payment Aggregators

### 3. SSLCommerz
* **Status:** `🟢 Open Developer Access`
* **Key Features:** Unified gateway supporting local/international cards, MFS wallets, and internet banking with sandbox testing environments.
* **Official Resources:**
  * 📘 [SSLCommerz Developer Documentation](https://sslcommerz.com/integration-document)

### 4. shurjoPay
* **Status:** `🟢 Open Developer Access`
* **Key Features:** Direct REST API integration, IPN (Instant Payment Notification) callbacks, sandbox credentials, and e-commerce plugins/SDKs.
* **Official Resources:**
  * 📘 [shurjoPay Developer Platform](https://shurjopay.com.bd/frontend-developers/frontend-developers-page)
  * ⚡ [shurjoPay Direct REST API Guide](https://www.shurjopay.com.bd/frontend-developers/direct-integration-with-api)

---

## 📱 Mobile Financial Services (MFS)

### 5. bKash
* **Status:** `🟢 Public Docs + Merchant Credentials`
* **Key Features:** Tokenized Checkout URL flow, Agreement/Subscription APIs, Refund APIs, and sandbox test suite.
* **Official Resources:**
  * 📘 [bKash Tokenized Checkout Overview](https://developer.bka.sh/docs/checkout-url-process-overview)
  * 🏢 [bKash Online Business Information](https://www.bkash.com/en/business/online-business)
  * 🔐 [bKash Merchant Portal](https://merchantportal.bkash.com/)

### 6. Nagad
* **Status:** `🟡 Merchant Onboarding Required`
* **Key Features:** Direct MFS checkout integration. Technical API manuals and RSA encryption keys are shared directly with approved merchants.
* **Official Resources:**
  * 📝 [Nagad Merchant Registration Form](https://nagad.com.bd/en/forms/?form=be-a-merchant)
  * 📞 [Nagad Official Contact & Support](https://nagad.com.bd/en/contact/)

---

## 🏦 Bank Payment Gateways (Bangladesh)

### 7. Sonali Payment Gateway (Sonali Bank)
* **Status:** `🟡 Bank Onboarding Required`
* **Key Features:** Supports Sonali Bank accounts, cards, and partner channels (commonly used by government, academic, and enterprise portals). API specifications are provided upon merchant/institutional approval via Business IT / GASD.
* **Official Resources:**
  * 🏛️ [Sonali Bank e-Payment Gateway Overview](https://www.sonalibank.com.bd/SonaliePaymentGateway.php)

### 8. Pubali Bank Gateway
* **Status:** `🟡 Bank Onboarding Required`
* **Key Features:** Bank e-Payment services, Bangla QR merchant solutions, and PI Internet Banking channels. Technical integration kits are distributed directly through the bank's merchant onboarding team.
* **Official Resources:**
  * 🏛️ [Pubali Bank E-Payment Portal](https://www.pubalibangla.com/EPAYMENT)
  * 📲 [Pubali Bank Bangla QR](https://www.pubalibangla.com/BanglaQR)
  * 💻 [Pubali Bank PI Banking](https://www.pubalibankbd.com/PI)

---

## 💡 Integration Architecture Notes

1. **Aggregators vs. Direct Integrations:**
   * **Aggregators** (`SSLCommerz`, `shurjoPay`) let you accept Visa/Mastercard/Amex, bKash, Nagad, and bank transfers through **one single API integration**.
   * **Direct Gateways** (`bKash`, `Nagad`, `Sonali`, `Pubali`) require individual merchant agreements, separate callback/IPN handlers, and per-provider credential management.
2. **Closed-Docs Bank & MFS Workflow:**
   * For providers marked `🟡 Onboarding Required`, initiate onboarding via their official merchant/bank links above. Once KYC and agreements are verified, their technical teams supply the **UAT/Sandbox URLs, API PDFs, and cryptographic keys**.