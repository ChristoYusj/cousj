# 08 — In-app payments: providers, regulation, design and demo

| | |
|---|---|
| Prepared | Sat 26 Sep 2026 (payments track, after the student's decisions in `../APP-CONCEPT.md`) |
| Inputs | `../APP-CONCEPT.md` (**wins over everything**), `../00-brief-verbatim.md`, `07-synthesis.md` (overridden on payments), tracks 02 and 06 (Law 243/2012, BlaBlaCar) |
| Legend | **[V]** verified on a primary or official page read this session (URL given) · **[V-s]** verified only on a secondary source (vendor blog, third-party package, search snippet) · **[I]** inferred · **[U]** unknown, so it becomes a question |
| Method | Read-only web research: WebSearch, WebFetch, and public PDFs downloaded and text-extracted locally. Nothing was signed up for, logged into, submitted or sent. `bdl.gov.lb` HTML pages and `areeba.com` sit behind a Cloudflare browser challenge, which I did not try to get past. The BDL **PDFs** downloaded fine and are the primary sources for §2. |
| Not legal advice | §2 is a reading of public texts to prepare questions for USJ legal. It is not a legal opinion. |

---

## TL;DR: what this track changes

1. **No provider in Lebanon publicly offers the whole package the concept needs**, meaning card hold and capture, plus payouts to individual drivers, plus a sandbox a student can open without a company [V/U, §1].
   - Card gateways (Areeba on Mastercard Gateway/MPGS, BLOM on Cybersource, Amazon Payment Services) **can** hold and capture, but they pay **the merchant**.
   - Wallets (Whish, OMT Pay, BOB Finance) **can** move money to individuals, but they have **no public hold/capture API**.
   - Stripe, PayPal and Tap are out for a Lebanese merchant. PayTabs does not name Lebanon but has an "All Other Markets" entry, so it is probably out but unconfirmed [U]. Checkout.com is out as far as found. *[corrected in verification]*
2. **USJ must not collect the money and pay it on to drivers itself.** Since **9 Jan 2026**, BDL Basic Decision **13790** defines a *Payment Gateway Service* as "collecting electronic payments and disbursing them to beneficiaries". That needs an **EPSP Category E licence**, which requires:
   - a Lebanese joint-stock company that does nothing but payments;
   - capital of LBP 25 bn (at least US$279,330), plus LBP 3 bn a year per category;
   - PCI DSS certification and local data hosting [V, §2.1].

   A university cannot be that entity. The target model is therefore **"the licensed provider holds and moves the funds; USJ only gives instructions"**, as BlaBlaCar does: its terms say it is "never in possession of the Members' funds" [V, §2.2].
3. **No in-app credit balance or "USJ points" top-up.** That would be e-money. Only financial institutions (ID 13791) or already-licensed Category A EPSPs (BD 13790) may offer it, and new approvals are **suspended** under both texts [V, §2.1]. *[corrected in verification]*
4. **The hold is placed when the driver accepts, while the passenger is not present.** For the card networks that makes it a *merchant-initiated* authorization, and Visa keeps those valid for only **about 4 days 18 hours** [V, §5.3]. Holds on bookings made further ahead therefore start at **T−72 h**. The hold is still placed at acceptance whenever the trip is close enough.
5. **The amounts are tiny.** A Kaslik→CST seat is about **US$0.50**; Beirut→Zahlé about US$1.55 [I, §5.1]. Any fixed per-transaction fee eats a large share. A **minimum paid amount** and a **fee policy** (who pays provider fees when there is "no commission") must be decided [U, questions S1/Q-P3].
6. **For the demo: a `MockPay` adapter plus a clearly labelled "MODE TEST" UI**, behind a real `PaymentProvider` interface, with signed webhooks, idempotency and an append-only ledger. It is the only option that is reliable, free, needs no company and works offline.
   - An optional Tier-2 **Cybersource sandbox adapter** is credible: BLOM Bank's gateway runs on Cybersource, and Cybersource's sandbox sign-up is free.
   - The **Stripe CLI sandbox expires after 7 days** unless it is claimed into a Stripe account, and Lebanon is not a Stripe country [V, §6].
7. **Effort:** a **lean ~42 h** (fits the 35–45 h in APP-CONCEPT §5) or a **full ~60 h**, with **+12 h** for the optional Cybersource adapter [I, §7.2].

---

## 1. Provider landscape (Lebanon, September 2026)

### 1.1 Summary table

The columns are: serves Lebanese merchants · currencies · **H/C/P/V** = hold (authorization) / capture / partial capture / void · payouts to **individuals** · hosted page or React Native path · public sandbox without a company · fees · who does payee KYC.

| Provider | LB merchants? | Currencies | H / C / P / V | Payouts / split to individuals (drivers) | Hosted page · RN | Sandbox without company | Fees | Verdict |
|---|---|---|---|---|---|---|---|---|
| **Stripe** | **No.** Lebanon is absent from Stripe's availability list [V] | — | Yes / yes / yes / yes (7 days for online card payments) [V] | Connect cross-border payouts only between US/UK/EEA/CA/CH platforms [V] | PaymentSheet (official RN SDK) [I] | CLI sandbox **without an account, but it expires after 7 days** unless claimed into a Stripe account [V]; Lebanon is not a selectable country for claimable sandboxes [V] | n/a | **Out.** It would only be an unrealistic stand-in |
| **PayPal** | **No.** Lebanon is absent from PayPal's own country list; its Middle East entries are Bahrain, Israel, Jordan, Kuwait, Oman, Qatar, Saudi Arabia, UAE and Yemen [V] *[corrected in verification]*. Secondary sources also say Lebanese accounts **cannot receive** [V-s], and the official Lebanon page redirects to the US site [V] | — | PayPal supports auth/capture elsewhere [I] | No (receiving blocked) [V-s] | — | — | — | **Out** |
| **Whish Money** (Whish Pay; wallet-to-wallet) | **Yes**, licensed by BDL (Resolution 19/21/22 of 10 Aug 2022) [V]. Offers Whish Pay online/QR checkout, a collection service and a payroll service [V] | USD and LBP (plus AED in one SDK) [V-s] | **Not documented.** The API has create payment → redirect → callback → `getStatus` only [V-s] | **Payroll** "salary transfers directly to employee accounts" [V]. Wallet-to-wallet between individuals exists in the app, but no public P2P API was found [U]. Its "Card Top-Up and Payment Link" terms say payments made through the app must be "personal, non-commercial" [V] *[corrected in verification: the clause sits in that section, not in general account terms]* | Redirect to the Whish app or a hosted collect URL [V-s] | A sandbox host exists (`partner.api.sbx.whish.money`), but credentials (channel/secret) are issued to merchants [V-s] → **not self-serve** [I] | Whish Pay 1% (custom sites), 2% (Shopify) [V-s] | **A good payout rail** (driver wallets) and a possible passenger funding method; **no holds** |
| **OMT Pay** | Yes; shows "BDL List of Electronic Payment Service Providers No.1" [V] | USD and LBP [V] | No public API found [U] | Wallet-to-wallet "in both USD and LBP free of charge" [V]; business wallets announced [V-s] | QR / app; online "cash to business" with a reference number [V-s] | None found [U] | W2W free [V]; merchant pricing on request [V-s] | Payout/P2P rail only if OMT gives an API [U] |
| **BOB Finance** (Bank of Beirut group) | Yes; BDL-licensed, Western Union agent, wallet with W2W transfers [V-s] | USD/LBP [I] | No public API [U] | W2W in the app [V-s] | App | None [U] | — | Same as OMT |
| **Areeba** (MPGS, via Lebanese banks) | **Yes.** Lebanese acquirer and processor, merchant portal [V-s] | USD (fresh) likely; LBP possible [U] | **Yes / yes / yes / yes**: "full and partial captures and refunds, execute voids" [V, areeba Iraq page; LB page blocked] | Pays the **merchant** (USJ). No marketplace split to individuals found [U] | MPGS Hosted Checkout (redirect/lightbox) [V]; tokenization, 3-D Secure [V] | **No**: MPGS test merchants are issued by the acquirer [I]; the docs page did not render | 2–3%, negotiable [V-s] | **The likely production card gateway** if USJ is merchant of record |
| **Mastercard Gateway (MPGS)** generic | Through Lebanese acquirers (Areeba; banks) [V-s] | Acquirer-dependent | Authorize/capture/void/refund; the gateway can void authorizations automatically at expiry [V] | Merchant settlement only [I] | Hosted Checkout = SAQ A [V-s] | No [I] | Acquirer-set | Same as Areeba |
| **Cybersource** (Visa) | **Yes, indirectly.** BLOM Bank's gateway is "hosted by CyberSource" [V] | Acquirer-dependent [U] | Auth / capture / partial capture with **automatic partial authorization reversal** / reversal / refund [V, developer docs]. But the docs warn that "not all issuers act on" a partial reversal, so the unused remainder may stay blocked until the hold expires *[corrected in verification]* | Payouts API exists (Visa Direct), availability in Lebanon unknown [U] | Hosted Secure Acceptance / Unified Checkout in a browser [I] | **Yes: free, self-serve sandbox** (form asks company name and organisation ID) [V] | Bank-set | **Best real sandbox for a student**, and it maps to a real Lebanese bank gateway |
| **Network International** (N-Genius) | UAE-centric; no Lebanese acquiring found [V-s] | — | Yes, in general [I] | — | — | No | — | Not relevant |
| **Tap Payments** | **No.** "We currently do not accept any new merchants from Egypt, Jordan, or Lebanon" (28 Apr 2025) [V] | — | — | — | — | — | — | **Out** |
| **Checkout.com** | No evidence that it onboards Lebanese entities; MENA focus is UAE/KSA [V-s] | — | Yes, in general [I] | — | — | Test account via sales [I] | — | **Out** [U] |
| **PayTabs** | Its country selector lists Egypt, Iraq, Jordan, Kuwait, Oman, Qatar, Saudi Arabia, Türkiye, UAE and **"All Other Markets"**. Lebanon is **not named** [V] *[corrected in verification]*. It was listed for Lebanon in 2019 [V] | — | — | "Payouts" product [V] | — | — | — | **Probably out** for a Lebanese entity. Not confirmed, because "All Other Markets" exists [U] *[corrected in verification]* |
| **Amazon Payment Services** (ex-Payfort) | **Lebanon is listed** among its countries [V]; the merchant needs a legal set-up in that country [V-s] | Not listed for Lebanon [U] | Authorization / capture "usually 5-7 days maximum" after authorization. Partial capture is shown in the dashboard; partial capture through the API is not confirmed. Void "within 7 days of the authorization and only before the authorization has been captured"; a "full only" rule is not stated [V/U] *[corrected in verification]* | Not found [U] | Hosted Checkout [V] | A sandbox URL exists (`sbpaymentservices.payfort.com`) [V-s]; the sign-up path is unclear [U] | [U] | A second production candidate to ask about |
| **Lebanese bank gateways** (Bank of Beirut "Paygate", BLOM, Bank Audi, Byblos, Bankmed, Fransabank / Crédit Libanais via NetCommerce) | Yes, for **registered merchants** [V, BoB and BLOM pages; IDAL 2019 list] | USD fresh / LBP [U] | BoB: tokenization, recurring, 3-D Secure [V]; BLOM: Cybersource tokenization, recurring [V] | Merchant settlement only [I] | Hosted or redirect pages [V] | No | Bank-set; the BDL cap (1.25%) covers only "vital sectors" such as fuel stations [V] | **Whichever bank USJ already uses** is the shortest path (Q-P1) |
| **Crypto / stablecoins** | BDL **prohibits** banks, financial institutions and EPSPs from "issuing, and/or dealing, and/or facilitating dealings in virtual assets" unless BDL authorises it [V] | USDT etc. | Not a card model | — | Apple 3.1.5: wallets only from developers "enrolled as an organization" [V] | — | — | **Reject** (regulation, volatility, USJ reputation; the student also works at a crypto company, which could look like a conflict of interest) |

### 1.2 What the table means
- **Card rails** (Areeba/MPGS, a bank on Cybersource, Amazon Payment Services) are the only ones with the **hold → capture / partial capture / void** mechanics the concept needs [V]. They settle to **one merchant account**, so drivers can be paid only if someone disburses to them: USJ (the legal problem in §2) or the provider (a product we could not find publicly, [U]).
- **Wallet rails** (Whish, OMT, BOB) are BDL-licensed, cheap (OMT wallet-to-wallet is free; Category A wallet-to-wallet commission is capped at 0.5% [V]), everyone in Lebanon uses them, and they reach individuals. They have **no documented hold/capture**, so a wallet-only model loses "held at acceptance" and enforceable late-cancel fees [I].
- **A useful bridge:** Whish issues a digital **Visa card** [V]. A passenger without a bank card could still use a card gateway with a hold, if the issuer supports authorizations on it [I].
- **No provider offers a public, self-serve sandbox for a student in Lebanon**, apart from Cybersource's generic one [V] and Stripe's 7-day one [V].

---

## 2. Regulation (reading public texts; not legal advice)

### 2.1 BDL 2026 framework: what was verified

As of 9 Jan 2026, **Basic Decision 7548 (Basic Circular 69)** was **repealed and replaced** by **Intermediate Decision 13791** (Intermediate Circular 750). A new **Basic Decision 13790** (Basic Circular No. 1 *to Electronic Payment Services Providers*) now governs all non-bank payment providers [V: BC 69 consolidated PDF, BD 13790 PDF].

| Rule | Text (short quote or paraphrase) | Why it matters here |
|---|---|---|
| BD 13790 Art. 1(3) | An EPSP is any institution providing an electronic payment service "except for banks, finance companies, and exchange institutions" [V] | Anyone else who moves other people's money electronically needs a licence |
| Art. 1(8) | *Money Collection and Payment*: receiving money "in favor of … universities, schools, and commercial institutions registered … in the Commercial Register" [V] | Providers **may collect for USJ** (a university) |
| **Art. 1(10)** | *Payment Gateway Service*: "collecting electronic payments and disbursing them to beneficiaries" [V] | **This is exactly "USJ collects from passengers and pays drivers."** It is a licensed activity (Category E) |
| Art. 2 | Categories: A e-money, B local transfer, C cross-border, D collection and payment, E payment facilitators [V] | — |
| Art. 3 | The licensee must be a **Lebanese joint-stock company** limited to these services [V] | USJ cannot be one |
| Art. 4 / 17(9) | Capital LBP 50 bn (≥ US$558,660) for A–D and LBP 25 bn (≥ US$279,330) for E; annual fee **LBP 3 bn per category** [V] | This rules out any "USJ gets its own licence" idea |
| Art. 27 | "store in Lebanon all data and information pertaining to customers and executed operations" [V] | Binds the **provider**. If USJ were treated as the gateway, staging on Supabase EU would breach it |
| Art. 35 (Cat. A) | Natural-person wallet ≤ US$3,000 balance and ≤ US$10,000/month inflow; users can **reject incoming funds**; P2P commission ≤ 0.5% [V] | Wallet payout rail limits, all far above carpool amounts |
| **Art. 38(1) (Cat. D)** | An EPSP is prohibited from collecting "in favor of individuals" [V] | A wallet provider **cannot "collect" on behalf of a driver**. Drivers receive only through P2P or payroll-type disbursement |
| Art. 39 (Cat. E) | A payment gateway needs a BDL licence, a Visa/Mastercard letter of intent and **PCI DSS** certification [V] | — |
| Art. 44(3) | New licence requests for categories **A, B, C and D are "suspended until further notice"** [V] | Only existing wallets (Whish, OMT, BOB…) can serve. There will be no new wallet partner |
| Art. 44(2) *[added in verification]* | Non-banks licensed under the old BD 7548 got "a six-month time limit" to comply and "obtain the necessary licenses", on pain of revocation [V] | That window closed around 9 Jul 2026. Whish Money, OMT and BOB Finance appear on BDL's list of 21 EPSPs (PDF created 23 Jan 2026) [V]. The list gives only "type of transfers", not categories A–E, so **which categories each wallet now holds** (for example Category D collection) is [U]. Ask the provider for its current BDL licence |
| ID 13791 Art. 1, 3, 11 | "E-Money Service: A service provided solely by financial institutions"; e-money approval requests suspended [V]. *[added in verification]* On the non-bank side, e-money is BD 13790 Category A, and new Category A requests are also suspended (Art. 44(3)) [V] | **An in-app stored balance, credits or "USJ tokens" is e-money → not allowed** |
| ID 13791 Art. 6(1) | Banks and financial institutions must not deal with anyone "under the age of 18 … unless through his/her legal guardian" [V]. Whish's general terms bar only users "under the age of 7". The "at least 18 years old" clause in Whish's T&C belongs to the Veem cross-border sub-service [V] *[corrected in verification]*. BD 13790 sets no age rule for EPSPs [V] | **Under-18 students** (some first-years) cannot hold a bank card without a guardian. Whether a wallet such as Whish onboards 16–17-year-olds is [U] → free rides only, or a guardian's card, until the provider confirms (Q-P5) *[corrected in verification]* |
| ID 13791 Art. 10; BD 13790 Art. 17(3) | Virtual assets prohibited unless BDL authorises them [V] | Crypto is out |
| BD 13810 (MDR cap) Art. 1 / Art. 3 | 1.25% cap applies only to fuel stations, supermarkets, hospitals, pharmacies and bakeries. Banks must stop merchants "imposing additional fees of any kind on consumers paying by bank card" [V] | Our fees are not capped. Art. 3 is not limited to the five vital sectors: banks must prohibit "any business owner that accepts POS payments or any other electronic payment means" from surcharging card payers. In force since 15 Jun 2026 (Art. 4) [V]. So **adding the card fee on top of the passenger's share is prohibited** if USJ is the merchant (the text is [V]; applying it to USJ is [I]) → a fee policy is needed (Q-P3) *[corrected in verification: was "probably prohibited"]* |
| Amendment pending | The BD 13790 PDF notes that it "does not include the amendments of Intermediate Circular No. 777 of September 21, 2026" [V] | **[U]** Re-read the consolidated text before the pitch (week of 11 Jan 2027) |

Law **81/2018**, Chapter III, applies too [V]:
- Art. 41: electronic payments are performed by a bank, a financial institution or "any institution legally authorized or licensed by Banque du Liban".
- Art. 57–58: the cardholder is not liable for fraudulent remote card transactions reported in time, and the issuer refunds within one month.
- Art. 61: BDL defines e-money.

→ Chargebacks and fraud refunds are real and flow back to the merchant through the acquirer [I].

### 2.2 The three money-flow models

| Model | How the money moves | Regulatory reading | Supports the decisions (hold at accept, capture after, partial on late cancel, payouts)? |
|---|---|---|---|
| **A. USJ as intermediary** ("marketplace merchant") | Passenger card → USJ's merchant account (MPGS/Cybersource/APS through its bank) → USJ pays drivers (bank transfer or Whish payroll) | Looks like "collecting … and disbursing them to beneficiaries" (Art. 1(10)) → **licence territory** [I]. USJ would hold third-party funds, owe driver KYC and AML, and be merchant of record for a *transport* service, which also worsens the Law 243 reading | Fully, technically |
| **A′. USJ programme variant** | The passenger pays USJ a "contribution to the USJ carpool programme"; USJ reimburses drivers' fuel as a **programme expense** (like staff mileage reimbursement, or Klaxit's employer-funded model in 06) | Might fall outside "payment service" if USJ is genuinely buying a service for its community [U]. **Needs USJ legal and finance.** Tax and accounting consequences are open [U] | Fully |
| **B. Provider-held funds** (the BlaBlaCar model) | A licensed bank or EPSP holds the captured funds in its own regulated account and pays drivers' wallets or accounts; USJ sends capture/release/payout **instructions** | Closest to the BlaBlaCar precedent: BlaBlaCar "does not provide any payment processing service" and funds sit "in a blocked account" managed by the PayPal/Hyperwallet provider [V]. USJ never holds funds. Whether *instructing* makes USJ a "payment facilitator" (Cat. E: "services related to e-technologies that facilitate electronic payments") is [U] | Fully, **if a Lebanese provider offers it** [U] (ask Areeba, Whish, USJ's bank) |
| **C. Direct wallet-to-wallet** | The passenger pays the driver through Whish/OMT P2P, started by a deep link or a partner API | Cleanest: two licensed wallet users transfer between themselves. USJ is only an app. Whish's "personal, non-commercial" rule fits a no-profit cost share [I] | **No hold.** Pay after the trip or on a request; late-cancel fees can't be enforced. Contradicts APP-CONCEPT §2 row 2 |

**Recommendation:** build the software so it can run **B** (the target) and **A′** (the likely first go-live), with **C** as a documented fallback. The adapter's `fundsFlow` capability flag (§5.8) makes this a configuration choice for USJ, not a rewrite. The demo simulates B.

### 2.3 Traffic Law 243/2012: the "tariff" risk and how the design mitigates it
- **The risk [V, tracks 02/06]:**
  - Art. 2(62) makes any vehicle carrying passengers "بالاجرة أو لقاء تعرفة" (for hire or against a tariff) a public-transport vehicle;
  - Art. 123 requires a prior Ministry licence;
  - Art. 203 reserves driving "لقاء أجر" (for a fee) to public-category licences;
  - there is no carve-out for cost-sharing.
- **Making payment compulsory and in-app is riskier** than an optional cash contribution: an automatic, charged amount looks more like a "tariff" [I]. Say so honestly in the pitch.
- **Mitigations built into the design** [I]:
  1. The amount is **computed, not priced**: km × consumption × official fuel price ÷ people in the car. It covers **fuel only** (no wear, insurance or tolls), so it is *below* the real cost.
  2. The **server enforces the ceiling**: the driver can lower it or make the ride free, never raise it.
  3. **Zero commission.** USJ earns nothing.
  4. **Closed community** (USJ SSO), and a trip the driver **makes for their own account**, declared in the charter. France's L3132-1 wording, "à titre non onéreux, excepté le partage des frais" [V, 06], is the model to cite.
  5. **Paid rides only to or from a USJ campus or event**, and a **per-driver cap** (default: 2 paid trips a day, as in the Waze Carpool precedent in 06 [V-s]; monthly cap configurable). The caps also serve anti-fraud (§4.4).
  6. **Words:** "participation aux frais" / "مساهمة في كلفة البنزين". Never "prix / tarif / course / أجرة".
  7. An **admin kill switch** (paid rides OFF → free-only mode) for the day USJ legal says no.
  8. A **legal opinion** from USJ before go-live (Q-P2).
- **Insurance** of passengers when costs are shared is still [U] (06 open point #6).

### 2.4 Tax and receipts
- Whether a strictly cost-covering reimbursement is taxable income for the driver: **[U]**. It is probably not income if there is no profit [I]. Ask USJ finance (Q-P7).
- If USJ is merchant of record (model A/A′), it may owe invoices or VAT treatment [U].
- **Design:** every trip produces an in-app **"Justificatif de participation aux frais"**. It shows km, consumption, the fuel price with its date and source, the number of occupants, the amount and the provider reference. It is not a tax invoice [I].
- Providers must also notify the payer of each operation [V, BD 13790 Art. 26(3), 35(8)(b)].

---

## 3. App store rules
- **Apple 3.1.3(e):** "If your app enables people to purchase physical goods or services that will be consumed outside of the app, you **must** use purchase methods other than in-app purchase … such as Apple Pay or traditional credit card entry" [V]. A carpool seat is a physical service → **Apple IAP is not allowed; card or wallet is the right choice**.
- **Apple 3.1.5** is the *cryptocurrency* rule: wallets only for developers "enrolled as an organization"; exchanges only where licensed [V]. It is one more reason to reject crypto.
- **Google Play Payments policy:** Play Billing is not required for "purchase of physical services (such as transportation services…)" nor for "peer-to-peer payments" [V].
- **Google Play Financial features declaration** is mandatory for **every** app, even ones with no financial features [V]. Our app pays for a service through a licensed provider and is not itself a wallet → most likely "My app doesn't provide any financial features" [I]. Re-check at the first Play upload (USJ's account). *[added in verification]* The form's "Payments and transfers" group includes "Mobile payments and digital wallets". An app that stores a card token and moves money between members could be read as falling under it, and Google gives no example for ride-sharing, so this choice is [U]. USJ decides it at upload.
- **Apple 5.1.1 / privacy labels:** declare "Payment info" as collected **by the provider**; we store only the brand, last 4 digits and expiry [I].

---

## 4. Security and compliance

### 4.1 PCI DSS scope
- **Goal: SAQ A.** The app and servers **never see, log or store a card number** (PAN).
  - Card entry happens only on the **provider-hosted page**, opened in the **system browser** (`expo-web-browser` → ASWebAuthenticationSession / Chrome Custom Tabs), and returns to the app by deep link.
  - PCI SSC FAQ 1588 (28 Feb 2025) says merchants using an "HTTP 30x redirect, a meta redirect tag, or a JavaScript redirect" are **not subject** to the new SAQ A anti-script criterion. Iframe merchants must implement 6.4.3/11.6.1 or get confirmation from their provider [V].
  - An embedded WebView lets the app inject scripts into the payment page, so it could pull the app into scope → avoid it [I].
- **We store** only the provider's token or reference, brand, last 4, expiry month/year and a **fingerprint hash** (to detect one card reused across accounts).
- **CI guard rails:**
  - a Semgrep rule that flags any variable named `pan|cardNumber|cvv` and any 13–19-digit literal in logs;
  - gitleaks rules for provider secrets;
  - provider keys only in Edge Function secrets, never in `EXPO_PUBLIC_*` (extends 07 §B.2 SDLC).
- **Gateway certification** (PCI DSS, BD 13790 Art. 39) is the **provider's** obligation, not USJ's, as long as USJ is not the gateway [V/I].

### 4.2 3-D Secure and stored credentials
- **At card-add time**, the passenger is present (a customer-initiated transaction, CIT). Run 3-D Secure (MPGS, Areeba and BoB all support it [V]) and record **stored-credential consent**: "USJ Covoiturage may place holds and charge this card for the rides you book".
- **Holds at driver acceptance** are **merchant-initiated (MIT)**, referencing that consent [I].
- **Instant-booking trips** are accepted while the passenger is in the app → CIT, which allows a 7-day window and inline 3DS [V, Stripe table §5.3].
- **If the issuer demands authentication** (soft decline): state `requires_action` → push "Confirme ta carte pour garder ta place". If this is not done by T−12 h, the seat is released (§5.3).

### 4.3 Webhooks and idempotency
- **Verify every webhook signature:**
  - compute HMAC-SHA256 over the **raw body** (`await req.text()`) and compare in constant time;
  - reject timestamps older than **5 minutes** (Stripe's default tolerance, "don't use a tolerance value of 0") [V];
  - ignore any signature scheme other than the current one (anti-downgrade) [V].
- **The Edge Function is deployed with `--no-verify-jwt`**, because providers can't send a Supabase JWT (the Supabase Stripe example does the same) [V]. Its only authentication is therefore the signature, plus an optional IP allow-list.
- **Never trust ordering or uniqueness.** Stripe states that it "doesn't guarantee the delivery of events in the order that they're generated" and that endpoints "might occasionally receive the same event more than once" [V]. So:
  - de-duplicate on `(provider, event_id)`;
  - make state transitions monotonic (never backwards);
  - on doubt, re-fetch the provider object (`getTransaction`), which is the source of truth.
- **Return 2xx fast and process asynchronously** [V]. Use `webhook_inbox` → a **pgmq** queue (ships in the Supabase Postgres image, pgmq 1.5.1 [V]) → worker.
- **Outgoing idempotency:** every mutating provider call carries a deterministic key, `sha256(booking_payment_id ‖ operation ‖ sequence)`. A cron retry or a double tap then cannot double-capture. Stripe's model saves the first result for a key and "errors if [parameters are] not the same" [V]. For providers without native keys (MPGS uses `order.id` + `transaction.id` [I]), use a unique transaction ID per operation.
- **Incoming idempotency:** `accept_booking(booking_id, client_request_id)` stores `client_request_id` in `idempotency_keys` (unique, kept ≥ 24 h), so a double tap on "Accepter" places **one** hold.

### 4.4 Fraud and abuse
| Threat | Mitigation (defaults are admin-configurable) |
|---|---|
| Stolen card used to book | 3DS at card-add; **one card fingerprint per account**; at most 2 new cards per 30 days; USJ SSO identity, so the fraudster is a **named member** [I] |
| **Collusive fake trips to cash out** (stolen card → "passenger" → colluding "driver" → payout) | Both parties are identified USJ members (a strong deterrent). The amount is **server-computed from the OSRM route and capped** (at most a few dollars). A paid trip must touch a USJ campus or event. Driver caps: 2 paid trips/day, a monthly received cap (e.g. US$60 [I]). **Pair-frequency flag** (the same pair more than N times a week without other passengers). Capture only after the driver taps "Terminé" **and** the 1-hour complaint window passes (or the passenger confirms). **Payout delay T+2 days** (admin). Chargeback → the driver's payee account is frozen pending review. AML reporting (SIC) is the licensed provider's duty [V, BD 13790 Art. 35 Third(2)] |
| Driver inflates the price | Impossible: the ceiling is a DB constraint from `fuel_prices`, `vehicle_consumption` (admin default 8 L/100 km; the driver may declare *lower* only) and the route km |
| Passenger denies the trip (chargeback) | Evidence pack from minimal data: trip record, acceptance time, "Terminé" time, rating, report history. No chat content unless a report exists (privacy) |
| Replay or forged webhook | Signature + timestamp + event-ID dedupe (§4.3). Shown live in the demo |
| Insider refund abuse | Refunds only through an audited console RPC with a mandatory reason; audit_log row; daily refund total on the dashboard |

### 4.5 Refunds, disputes and audit
- **In-app report** → console dispute → **refund (full/partial)** through the provider → ledger reversal entries (never edits).
- **Chargebacks** arrive by webhook → `disputed` → `dispute_won` / `dispute_lost`.
- The provider handles consumer claims within 15 days (BD 13790 Art. 29(3)(c)) [V]. USJ's internal service level: 5 working days [I].
- **Audit trail:** `payment_events` + `ledger_entries` + `audit_log` are **append-only** (UPDATE/DELETE revoked, with a trigger that raises). Every admin action is logged with the actor, reason and before/after values.

---

## 5. Design

### 5.1 Price, rounding and currency
- **Ceiling per passenger:** `cost = km_segment × (L/100km ÷ 100) × fuel_price_LBP_per_L`. The per-passenger share is `cost ÷ occupants`, where **occupants = the driver + booked passengers**.
- **Dynamic but monotonic:**
  - the hold at acceptance uses the occupants known at that moment;
  - the **capture uses the final occupants**, so `capture ≤ hold` always. Later bookings only lower earlier passengers' shares.
  - This matches "fuel share" literally, and it works with single, partial captures. *[corrected in verification]*
    - Stripe: "A partial capture automatically releases the remaining amount" [V].
    - Cybersource: it sends an automatic partial reversal, but "not all issuers act on" it [V].
    - MPGS: the gateway voids the outstanding amount only if the acquirer supports voiding after partial capture [V-s, Mastercard developer docs via search snippet].
    - So the passenger's bank may keep showing the full hold until it expires. The "montant réservé" copy (risk P5) must say so.
  - Alternative (question S9): fix the share at `cost ÷ (1 + seats offered)`. That is simpler, but the driver is under-compensated when the car is not full.
- **Rounding:** always **down** (never above the ceiling):
  - USD to US$0.05, stored as integer cents;
  - LBP to 1,000 LBP, stored as integer pounds [I].
  - Amounts are stored as `bigint` minor units with an explicit `currency` column. Never floats.
- **Currency:** compute in **LBP** from the official fuel table, convert at an **admin-set rate** (89,500 LBP/US$ in 07, with date and source), and **charge in USD (fresh)** by default. Lebanese cards and wallets mostly carry fresh USD [I]. LBP charging is possible on wallets [V] (Q-P4). Show both currencies.
- **Worked examples** (fuel 141,700 LBP/L on 21 Sep 2026 [V, 02]; 8 L/100 km; 4 occupants; distances [I]). *[corrected in verification]* 95-octane then rose to LBP 2,845,000 per 20 L, i.e. **142,250 LBP/L, on 25 Sep 2026** [V-s, Al Jadeed]. At that price, Beirut → Tripoli becomes **US$2.70** (4 in car) and **US$5.40** (2 in car); the other rows are unchanged after rounding. The price is a weekly snapshot; take it from the admin `fuel_prices` table, never hard-code it.

| Trip | km | Fuel cost | Per passenger (4 in car) | With 2 in car |
|---|---|---|---|---|
| Kaslik → CST Mar Roukoz | ~17 | 192,712 LBP ≈ US$2.15 | **US$0.50** | US$1.05 |
| Beirut → Zahlé | ~50 | 566,800 LBP ≈ US$6.33 | **US$1.55** | US$3.15 |
| Beirut → Tripoli | ~85 | 963,560 LBP ≈ US$10.77 | **US$2.65** | US$5.35 |

  **Micro-payment consequence.** With a hypothetical "2.5% + US$0.25" card fee (the real Lebanese fee schedule is [U]), a US$0.50 seat loses about 52% to fees. Hence:
  - a **minimum paid amount** (default **US$1.00**; below it, the app suggests "Gratuit");
  - a fee policy: **USJ absorbs fees as a sustainability subsidy** (recommended, and it keeps "no commission, no fees" true), or fees are deducted from the driver's reimbursement. Passenger card surcharges are barred by BD 13810 Art. 3 [V] (its application to USJ is [I]) *[corrected in verification]*.

### 5.2 Payment state machine (one `booking_payment` per booking occurrence)

```
 payment method (per user):   none ──add via hosted page──▶ method_added ──(expired|removed)──▶ none

 booking_payment:
   (booking requested; payment method required if ride is paid)
        │ driver accepts
        ▼
   ┌─ auth_scheduled ── T−72h job ──┐          (acceptance > window, §5.3)
   │                                ▼
   └──────────────▶ authorizing ──ok──▶ AUTHORIZED (hold) ──trip done + 1h──▶ capture_pending ──▶ CAPTURED
                        │   │                 │  │  │                                           │
                        │   └─soft decline──▶ requires_action ──passenger 3DS ok──▶ AUTHORIZED    ├─refund─▶ REFUNDED / PARTIALLY_REFUNDED
                        │                     └─not done by T−12h──▶ FAILED (seat released)      └─chargeback─▶ DISPUTED ─▶ dispute_won | dispute_lost
                        └─hard decline──▶ FAILED (seat released, both notified)
                                              │  │
                 early passenger cancel / driver cancel / request withdrawn ─▶ VOIDED
                 late cancel (< 2h) or confirmed no-show ─▶ PARTIALLY_CAPTURED / CAPTURED (100% no-show)
                 hold lapses before capture (should never happen; sweeper alarms at expiry−12h) ─▶ EXPIRED
   free ride or amount below minimum ─▶ NOT_REQUIRED (terminal)

 payout (per payee batch):  payout_pending ──▶ paid_out | payout_failed(→ retry / manual)
```

**Rules:**
1. Only these transitions are legal. They are listed in a `payment_transitions(from, to, trigger)` table and checked inside one `SECURITY DEFINER` function under `SELECT … FOR UPDATE`.
2. Every transition writes a `payment_events` row, and every money-moving one writes a balanced ledger journal.
3. **Captured amounts never exceed the hold.** Checked in the DB, and also by the provider [V].

### 5.3 Hold expiry and when to authorize
- **Validity windows** (Stripe's table, which reflects network rules for online card payments) [V]:
  - Visa: **7 days for customer-initiated, 5 days (exactly 4 d 18 h) for merchant-initiated**;
  - Mastercard, Amex, Discover: 7 days.
  - MPGS: after `authorizationResponse.autoExpiry` "the gateway will reject your attempts to capture funds" and voids the uncaptured amount. This capability "must be enabled by your payment provider" [V] *[corrected in verification: field name and enablement condition]*. Amazon Payment Services: capture within "usually 5-7 days maximum" [V].
- **Rule** (let `T_cap` = planned arrival + 1 h complaint window, and `W` = 4 d 6 h, the 4 d 18 h MIT window minus a 12 h margin):
  - if `T_cap − now ≤ W` at acceptance → **authorize at acceptance**, as APP-CONCEPT decides;
  - otherwise → `auth_scheduled` at **T−72 h**, with retries at T−48 h and T−24 h. Still failing at **T−12 h** → the booking is cancelled for non-payment and both sides are notified (no reliability penalty for a payment failure [I]).
- **Recurring trips:** each occurrence is its own trip row (07 A.4 #11) with its own `booking_payment`. The first occurrence follows the rule above; later ones are always `auth_scheduled` at T−72 h. One consent at card-add covers them all.
- **Instant booking** = CIT → a 7-day window, so a **T−5 d** threshold applies [I].
- **Mark holds as estimated/pre-authorizations** where the provider exposes the flag, since captures may be lower. Mastercard final authorizations expect capture of the exact amount [I]. Confirm with the acquirer (Q-P1).
- **Sweeper** (pg_cron, every 15 min): any `AUTHORIZED` hold with `auth_expires_at < now() + 12 h`:
  - trip completed → capture now;
  - trip not started → alarm;
  - disputed → apply `dispute_policy_on_expiry` (default: capture the rule amount, refund if the passenger wins, because an expired hold cannot be recovered but a capture can be refunded [I]).

### 5.4 Cancellation fees compared with BlaBlaCar

BlaBlaCar's rules from its Terms, Art. 7.1 [V]:

| Case | BlaBlaCar | **Proposed USJ default** (console-configurable; commute-oriented) |
|---|---|---|
| Passenger cancels within 30 min of booking | Full refund (service fee kept) | **Void** (full release), a "regret" window of 30 min after acceptance |
| Passenger cancels ≥ 24 h before | Full refund minus fees | Void if **≥ 2 h** before departure (daily commutes are planned the evening before) |
| Passenger cancels late | < 24 h: 50% to the driver | **< 2 h: capture 50%** of the current share; remainder released |
| Passenger no-show (15 min) | Driver gets "up to the totality" | Driver marks no-show at ≥ T+15 min → passenger notified, **24 h to contest** → then **capture 100%**; contested → console |
| Driver cancels | Full automatic refund | **Always void** + reliability penalty (APP-CONCEPT) |
| Driver no-show | Full refund after a report (the driver has 7 days to respond) | Passenger reports → void; driver reliability hit; repeat → suspension |
| Trip completed | Driver credited after a **1 h** complaint window | Capture at "Trajet terminé" + **1 h** (or auto-close at arrival + 2 h) unless a report is open |
| Security closure / admin bulk-cancel | — | **Admin bulk-void**, no penalties (07 R9) |

Repeated late cancellations lower the reliability score (APP-CONCEPT §3). Fees go **100% to the driver** (no commission), minus the provider fee under the fee policy.

### 5.5 Tables (append-only where it matters)

```sql
-- all amounts: bigint minor units (USD cents, LBP pounds); currency char(3)
payment_customers (user_id pk, provider text, customer_ref text)
payment_methods   (id, user_id, provider, method_ref, brand, last4, exp_month, exp_year,
                   fingerprint_hash, status, consent_version, created_at)          -- no PAN, ever
payee_accounts    (user_id pk, provider, payee_ref, kyc_status, channel, created_at) -- KYC done by provider
booking_payments  (id, booking_id unique, payer_id, payee_id, provider, currency,
                   ceiling_minor, held_minor, captured_minor, refunded_minor,
                   status, initiator /*CIT|MIT*/, auth_ref, auth_expires_at, scheduled_auth_at,
                   version int, created_at, updated_at)                            -- mutable "head" row
payment_events    (id bigserial, booking_payment_id, from_status, to_status, op, amount_minor,
                   provider_ref, idempotency_key, actor, occurred_at, payload jsonb) -- APPEND-ONLY
ledger_journals   (id, booking_payment_id, kind, created_at)                        -- APPEND-ONLY
ledger_entries    (id, journal_id, account text, dr_minor bigint, cr_minor bigint, currency)
                   -- APPEND-ONLY; deferred constraint trigger: per journal sum(dr) = sum(cr)
payouts           (id, payee_id, provider, currency, amount_minor, status, provider_ref,
                   idempotency_key, created_at);  payout_items(payout_id, booking_payment_id, amount_minor)
disputes          (id, booking_payment_id, kind /*report|chargeback*/, status, opened_at,
                   resolved_at, resolution, admin_id, reason)
webhook_inbox     (id, provider, event_id, received_at, signature_ok, payload jsonb,
                   processed_at, error, unique(provider, event_id))
idempotency_keys  (key pk, user_id, scope, response jsonb, created_at)              -- purge after 7 d
recon_runs / recon_exceptions (run_id, provider_ref, kind, expected, actual, status)
payment_settings  (versioned admin config: min_paid_minor, late_cancel_pct, windows, caps, fee_policy, kill_switch)
```

- **Ledger accounts** (a hold is *not* money, so it is recorded only in `payment_events`):
  - capture: `Dr provider_clearing` / `Cr driver_payable:{id}`;
  - provider fee: `Dr fees_expense` / `Cr provider_clearing`, with `Dr usj_subsidy` / `Cr fees_expense` if USJ absorbs fees;
  - payout: `Dr driver_payable` / `Cr payout_clearing`, then `Dr payout_clearing` / `Cr provider_clearing` on the provider's confirmation;
  - refund: mirror entries.
- **RLS:**
  - clients have **no INSERT/UPDATE** on any payment table;
  - they read their own summaries through views (`my_payments`, `my_reimbursements`);
  - every change goes through RPCs or Edge Functions;
  - pgTAP proves that a passenger cannot read another passenger's payments and a driver sees only amounts, not payers' card data (07 R3 matrix extended).

### 5.6 Webhook handler (Supabase Edge Function `payments-webhook`)
1. Read `rawBody = await req.text()` and pick the adapter from the path (`/payments-webhook/mockpay`).
2. Call `adapter.verifyWebhook(rawBody, headers)`. On failure: **400**, a counter, and an `audit_log` security event.
3. `INSERT … INTO webhook_inbox ON CONFLICT (provider, event_id) DO NOTHING`, then `pgmq.send('payment_events', {inbox_id})`.
4. Return **200** within about 100 ms.
5. The worker (pg_cron every 30 s, or a pgmq consumer Edge Function) reads the message:
   - calls `payments.apply_provider_event(inbox_id)`, which maps the event to a transition and checks it is legal;
   - if the event is stale (older than the current state), marks it processed without change;
   - if it is ambiguous, calls `adapter.getTransaction()`.
6. Poison messages are retried up to 5 times, then sent to a dead-letter queue and shown in the console.

### 5.7 Reconciliation job
- **Nightly (pg_cron):** `adapter.listSettlements(since)` → match each provider record to `booking_payments` / `payouts` on `provider_ref`, amount and currency → write `recon_exceptions` for:
  - money at the provider missing in our ledger;
  - ledger entries missing at the provider;
  - amount mismatches;
  - stuck states (`authorizing` > 10 min, `capture_pending` > 3 h, `payout_pending` > 3 days).
- **Checks:** a daily invariant that the ledger sums to zero, and `captured_minor ≤ held_minor` for every row.
- **Console:** "Rapprochement" page (green or red). An exception has to be acknowledged, and the acknowledgement is audited.

### 5.8 Provider abstraction (TypeScript, used by Edge Functions)

```ts
type Money = { minor: bigint; currency: 'USD' | 'LBP' };
interface ProviderCapabilities {
  hold: boolean; partialCapture: boolean; autoReleaseRemainder: boolean; void: boolean; refund: boolean;
  payouts: 'provider' | 'external' | 'none';
  fundsFlow: 'provider_escrow' | 'platform_merchant' | 'p2p_direct';   // models B / A-A′ / C (§2.2)
  maxAuthHours: { cit: number; mit: number }; currencies: Money['currency'][];
}
interface PaymentProvider {
  readonly id: 'mockpay' | 'cybersource' | 'mpgs' | 'whish';
  readonly caps: ProviderCapabilities;
  createCustomer(u: { userId: string }): Promise<{ customerRef: string }>;
  attachMethod(c: { customerRef: string; returnUrl: string }): Promise<{ hostedUrl: string; sessionRef: string }>;
  finalizeAttachMethod(sessionRef: string): Promise<{ methodRef: string; brand: string; last4: string;
                                                      expMonth: number; expYear: number; fingerprint: string }>;
  authorize(r: { bookingPaymentId: string; customerRef: string; methodRef: string; amount: Money;
                 initiator: 'CIT' | 'MIT'; idempotencyKey: string }):
    Promise<{ status: 'authorized' | 'requires_action' | 'declined'; authRef?: string; expiresAt?: Date; actionUrl?: string; declineCode?: string }>;
  capture(r: { authRef: string; amount: Money; idempotencyKey: string }): Promise<{ captureRef: string; captured: Money }>;
  void(r: { authRef: string; idempotencyKey: string }): Promise<void>;
  refund(r: { captureRef: string; amount: Money; reason: string; idempotencyKey: string }): Promise<{ refundRef: string }>;
  onboardPayee(r: { userId: string; returnUrl: string }): Promise<{ hostedUrl: string; payeeRef: string }>;
  payout(r: { payeeRef: string; amount: Money; reference: string; idempotencyKey: string }): Promise<{ payoutRef: string; status: 'pending' | 'paid' }>;
  getTransaction(ref: string): Promise<ProviderTxn>;            // source of truth (out-of-order events, recon)
  verifyWebhook(rawBody: string, headers: Headers): Promise<ProviderEvent>;   // throws on bad signature/timestamp
  listSettlements(since: Date): AsyncIterable<ProviderTxn>;
}
```

The business logic reads `caps`, never the provider name. For example:
- `hold=false` → skip holds and use post-trip requests (model C);
- `payouts='external'` → the console exports a payout file for USJ finance (model A′).

### 5.9 Scheduler jobs (pg_cron)
| Job | Frequency | Purpose |
|---|---|---|
| `auth-scheduler` | 5 min | Deferred authorizations at T−72/−48/−24 h; release the seat at T−12 h |
| `auto-close` | 10 min | Trips past arrival + 2 h → "terminé" unless a report is open |
| `capture-after-window` | 5 min | `capture_pending` older than 1 h without a dispute → capture |
| `hold-sweeper` | 15 min | Expiry-margin rule (§5.3) |
| `payout-batch` | daily 06:00 | Captures ≥ T+2 days → one payout per payee |
| `reconcile` | nightly | §5.7 |
| `webhook-worker` | 30 s | §5.6 |

---

## 6. Demo strategy

### 6.1 What a student with no company can actually use
| Option | Usable? | Why |
|---|---|---|
| **MockPay adapter** (our own) | **Yes. Primary.** | Free, offline-capable, deterministic, no personal data. Implements the same interface and **real semantics**: hold expiry, partial capture with auto-release, void, refund, payout, signed webhooks, out-of-order and duplicate event injection |
| **Cybersource sandbox** | **Yes. Optional Tier 2.** | Free self-serve sandbox (asks company name, org ID, country; the terms require truthful information) [V]. *[added in verification]* The form also asks for address, phone and "Payment Technology Provider" status. Visa may "approve, decline, suspend or terminate" a developer account at its discretion. Lebanon is not on its restricted-country list [V]. Real auth/capture/partial reversal/refund [V-s]. **Credible for Lebanon because BLOM Bank's gateway is hosted by Cybersource** [V]. The student signs up **himself** if he wants it. Payouts stay mocked [U] |
| Stripe sandbox | Not for the jury demo | The CLI sandbox needs no account but **expires after 7 days** unless claimed [V]. Claiming needs a Stripe account, and Lebanon is not a supported country [V]. It would also suggest a provider USJ can't use |
| Whish / MPGS (Areeba) / APS sandboxes | No | Credentials are issued to contracted merchants only [V-s/I] |

### 6.2 MockPay design (Tier 1)
- **The hosted page is a static page on the student's own ~$5–10/month server** (Caddy), not an Edge Function: Supabase rewrites `text/html` from Edge Functions to `text/plain` unless you have a custom domain [V, Supabase Edge Function limits page] *[corrected in verification: upgraded from V-s]*.
- **It has no card-number field at all.** The tester picks a scenario:

  | Scenario | Behaviour |
  |---|---|
  | Carte test valide | succeeds |
  | Fonds insuffisants | declines |
  | 3-D Secure requis | goes to `requires_action` |
  | Carte volée | fraud decline |
  | Expire dans 10 min | hold expiry, to demo the sweeper |

  This keeps the brief's "données fictives" rule and makes the PCI story obvious [I].
- MockPay signs its webhooks with HMAC-SHA256 plus a timestamp, exactly like a real provider. A "chaos" toggle in the console injects **duplicate, late and out-of-order events**.
- **"MODE TEST — aucune somme réelle"** banner:
  - a persistent header in the app and the console whenever `provider=mockpay`;
  - a watermark on receipts;
  - amounts marked "(fictif)";
  - the same wording in FR, EN and AR.

### 6.3 What to show the jury (3 minutes inside the 5-minute demo)
1. **The driver publishes Kaslik → CST:** the fuel-share ceiling is shown with a "Comment c'est calculé ?" breakdown. Try to raise the price → the server refuses.
2. **The passenger adds a card on the hosted page** (system browser). The app shows only "Visa •••• 4242 (test)".
3. **The driver accepts → "Montant réservé : 0,50 $"** appears. Show that a double tap on "Accepter" still produces one hold (idempotency).
4. **A second passenger joins → the first passenger's share drops.** The capture will be lower (dynamic share).
5. **Late cancellation** by another passenger → 50% partial capture, with the rest released visibly.
6. **"Trajet terminé" → capture → payout ledger** in the console, then the reconciliation page, all green.
7. **Security moment:** send a **forged webhook** and a **replayed** one from a terminal → both rejected, and the audit log shows them. This speaks to the organiser's security interest (07 B.1 #12).
8. **The kill switch** turns the app to free-only mode (the legal fallback).

### 6.4 What USJ must do to go live (the checklist handed over with the docs)
1. **Legal opinion:** BD 13790 (models A/A′/B/C), Law 243/2012, Law 81/2018 (payment data processed by the provider), minors, tax (Q-P2, Q-P5, Q-P7).
2. **Choose the money flow and provider**, starting from **USJ's existing bank or acquirer** (Q-P1): Areeba/MPGS, a bank on Cybersource, or Amazon Payment Services; plus Whish or bank transfer for payouts.
3. **Merchant or marketplace agreement:**
   - KYB of USJ (legal form and registration: [U]);
   - PCI **SAQ A** attestation confirmed with the acquirer [V, FAQ 1588].
4. **Payee KYC** is done by the provider (e-KYC with an ID and face match, BD 13790 Art. 26) [V]. The app only stores `kyc_status`.
5. **Write and certify the production adapter.** For MPGS this means going through the acquirer's go-live tests [I]. Estimate 16–24 h during the handover [I].
6. **Operations:**
   - public HTTPS webhook URL;
   - secrets in STI's vault with a rotation runbook;
   - a finance owner for daily reconciliation;
   - a dispute service level;
   - an updated privacy notice (the provider as processor, with explicit consent per BD 13790 Annex 3 (4)(a)) [V].
7. **Stores:** Apple 3.1.3(e) note in the review notes; Google Play Financial features declaration [V].
8. **STI security validation** (brief) including a pentest of the payment functions.

---

## 7. Recommendation, effort, risks, questions

### 7.1 Recommendation
1. **Build the full payment domain now** (state machine, ledger, webhooks, reconciliation, rules, console) against the **`PaymentProvider` interface**, and ship **MockPay** as the only adapter in Tier 1.
2. **Target funds flow B** (the provider holds the funds, USJ only instructs). Keep **A′** (USJ programme merchant) and **C** (wallet P2P) as configuration options, and present all three to USJ with the §2.2 table.
3. **Hard rules** that come from regulation and not from taste:
   - no in-app balance or credits;
   - no crypto;
   - no PAN in the app;
   - an under-18 gate (required for bank cards by ID 13791 Art. 6(1); for wallets it depends on the provider [U]) *[corrected in verification]*;
   - no passenger surcharge.
4. **Default policies** (all admin-configurable):
   - minimum paid amount US$1.00;
   - fees absorbed by USJ;
   - charge in USD, show LBP too;
   - late-cancel < 2 h = 50%, no-show = 100% after a 24 h contest window;
   - capture at "Terminé" + 1 h;
   - payout at T+2 days;
   - paid-ride caps of 2/day and US$60/month per driver.
5. **Tier 2 (go/no-go at the week-10 checkpoint, Sat 5 Dec):** a Cybersource sandbox adapter, only if Tier 0/1 is on time and the student chooses to sign up himself.

### 7.2 Effort estimate (hours, solo with Claude Code) [I]
| Area | Lean (Tier 1, recommended) | Full | What "full" adds |
|---|---|---|---|
| Backend: schema, RLS, pricing function, state machine, ledger, MockPay server and page, webhook function and worker, schedulers, cancellation rules, caps | **20** | 28 | Payout batches (lean: payout at capture), reconciliation job with exceptions (lean: invariant checks only), dispute states, chaos injection |
| Mobile UI: add-card flow (browser + deep link), price breakdown, hold/cancel-fee states, receipts, driver reimbursements screen, "MODE TEST" banner, FR/EN/AR strings | **9** | 12 | Payee onboarding screen, statements, 3DS `requires_action` flow |
| Console: payments explorer, refund with reason, rules and kill switch | **5** | 8 | Disputes queue, reconciliation page, payouts list |
| Tests: pgTAP transitions, ledger balance and RLS; Deno tests for signature, replay and idempotency; one Maestro payment flow | **6** | 8 | Maestro late-cancel and no-show flows, chaos tests |
| Docs: payments architecture, security section (PCI SAQ A reasoning), USJ go-live checklist, legal-framing annex | **2** | 4 | Provider-selection memo, runbooks |
| **Total** | **≈ 42 h** | **≈ 60 h** | |
| Optional: Cybersource sandbox adapter + hosted page + webhook signature | — | +12 | Tier 2 only |

The lean total fits APP-CONCEPT §5's 35–45 h. Together with live location (12–16 h) it still exceeds PLAN.md's 22 h of slack, so **PLAN.md must be rebalanced** as APP-CONCEPT already says.

### 7.3 Risks
| # | Risk | L / I | Mitigation |
|---|---|---|---|
| P1 | **USJ legal says USJ can't touch the money, and no provider offers escrow (model B)** | M / H | Model C (wallet P2P, no hold) or A′; the kill switch to free-only; the demo still shows the full domain |
| P2 | **The jury reads compulsory in-app payment as a "tariff"** (Law 243) | M / H | §2.3 mitigations and wording; lead with "participation aux frais plafonnée, zéro commission, USJ ne touche pas l'argent"; the kill switch |
| P3 | **Fixed card fees exceed small shares** | H / M | Minimum paid amount, USJ fee subsidy, free-by-default below the threshold |
| P4 | **Holds expire** before capture (MIT 4 d 18 h) | M / M | T−72 h deferred auth, sweeper at expiry −12 h, capture-then-refund policy |
| P5 | **Holds on low-balance debit cards frustrate students** ("my money is blocked") | M / M | Clear "montant réservé" copy, immediate void on cancel, shares under a dollar |
| P6 | **Under-18 users** can't pay by bank card without a guardian (a wallet's rules are [U]) *[corrected in verification]* | M / L | Age flag from the profile or self-declaration → free rides only (Q-P5) |
| P7 | **Scope overrun** eats Tier 1 polish | H / H | Lean cut first; Cybersource strictly Tier 2 |
| P8 | **BDL rules change again** (Intermediate Circular 777 of 21 Sep 2026 not yet read) | M / M | Re-check in the week of 11 Jan 2027; config-driven rules |
| P9 | **The provider's API differs from our interface** (e.g. MPGS partial-release semantics) | M / M | Capability flags; handover estimate of 16–24 h per real adapter |
| P10 | **Demo failure** (network) | L / H | MockPay runs against the local stack; recorded video backup (07 R9) |

### 7.4 Questions for USJ (to add to `../email-el-bitar.md` item 4 or a follow-up)
- **Q-P1:** Does USJ already have an **online payment merchant account**? For example tuition by card through a bank gateway (Areeba/MPGS, a Cybersource-based bank, Amazon Payment Services), or collection through Whish/OMT? With which bank?
- **Q-P2:** Would USJ legal accept (a) USJ as merchant of a "programme de covoiturage" that reimburses drivers' fuel, or does it require (b) a licensed provider holding the funds, or (c) direct wallet-to-wallet payments? Can the legal service give a short opinion on BDL Basic Decision 13790 and Traffic Law 243/2012?
- **Q-P3:** Would USJ **pay the provider fees** as a sustainability subsidy, so that members pay exactly the fuel share?
- **Q-P4:** Charge currency: **USD (fresh)** only, or LBP too? Whose exchange rate and fuel price source should be the official reference?
- **Q-P5:** How should **under-18 students** be handled: free rides only, or a guardian's payment method?
- **Q-P6:** How should drivers be paid: bank account, Whish wallet, OMT? Does USJ already pay anyone through Whish payroll?
- **Q-P7:** Are there **tax or receipt obligations** for USJ or drivers if amounts never exceed fuel cost?
- **Q-P8:** Is a **test-mode demo (MockPay, fictitious money)** acceptable for judging, given that live payments need a provider contract that only USJ can sign?

### 7.5 Questions for the student (decisions I did not want to invent)
- **S1:** What should the **minimum paid amount** be (proposed US$1.00; below it the app suggests "Gratuit")? Or should short commutes be free by default?
- **S2:** Who pays provider fees in the pitch story: USJ (proposed), or deducted from the driver?
- **S3:** Late-cancel window and share: **< 2 h = 50%** (proposed) or BlaBlaCar-style < 24 h = 50%? And no-show = 100% after a 24 h contest window?
- **S4:** Capture trigger: driver "Terminé" + a **1 h** complaint window (BlaBlaCar-like, proposed), or **both must confirm**?
- **S5:** Payout timing: T+2 days batch (proposed, anti-fraud) or right after capture?
- **S6:** Accept **deferred holds at T−72 h** for bookings made more than about 4 days ahead (needed by the card rules), with "hold at acceptance" for everything nearer?
- **S7:** Do you want the **Tier-2 Cybersource sandbox adapter**? You would have to sign up for it yourself.
- **S8:** If USJ says no to in-app money, should the fallback be **free-only**, or **display-only fuel share** (the old 06 option B)? APP-CONCEPT removed the cash option, so a fallback must be chosen.
- **S9:** **Dynamic share** (it drops as the car fills; capture ≤ hold, proposed) or a **fixed share** of cost ÷ (1 + seats offered)?

### 7.6 Suggestions (optional, cheap, jury-visible)
- **The "money saved" figure in the impact dashboard comes from the ledger** (real captured amounts, versus the solo-driving cost), not an estimate.
- **A monthly "relevé de remboursements" for drivers**, with the formula shown. It supports the no-profit argument.
- **A USJ sponsorship switch** ("USJ offre les frais de service" / "first 5 rides free"). It links to the sustainability report and parking-perk proposals.
- **A security appendix slide:** "PCI SAQ A: no card number ever touches our servers" + a forged-webhook rejection clip.
- **Payment-free by default for the CST pilot**, with payments enabled per campus. This lowers go-live risk while the legal opinion is pending.

---

## Sources (all read 2026-09-26)

**BDL and Lebanese law (primary PDFs)**
- BDL Basic Circular 69 (Decision 7548, repealed and replaced by ID 13791 of 9 Jan 2026): https://www.bdl.gov.lb/CB%20Com/Laws%20And%20Regulations/Basic%20Circulars/Decision_7548_EN%C2%A782_3.pdf
- BDL Basic Decision 13790, Electronic Payment Services Providers (Basic Circular No. 1 to EPSPs): https://www.bdl.gov.lb/CB%20Com/Laws%20And%20Regulations/Basic%20Circulars/Decision_13790_EN%C2%A711334_3.pdf
- BDL Basic Decision 13810 (MDR cap, surcharge ban): https://www.bdl.gov.lb/CB%20Com/Laws%20And%20Regulations/Basic%20Circulars/Decision_13810_EN%C2%A711670_3.pdf
- Law 81/2018 (English, Official Gazette translation), Chapter III, Art. 41–61: https://smex.org/wp-content/uploads/2018/10/E-transaction-law-Lebanon-Official-Gazette-English.pdf
- Traffic Law 243/2012 (Arabic, via tracks 02/06): https://alliedlegals.com/assets/files/media/law-drive-new.pdf
- IDAL, Payment gateway providers in Lebanon (2019): https://investinlebanon.gov.lb/Content/uploads/SideBlock/200129024215368~Payment%20Gateway%20Providers%20in%20Lebanon.pdf
- Secondary: https://www.licentium.io/hub/lebanon · https://exeo.net/en/bdl-13790-it-compliance-stack-blueprint/

**Providers**
- Stripe availability: https://stripe.com/global · cross-border payouts: https://docs.stripe.com/connect/cross-border-payouts · holds and validity windows: https://docs.stripe.com/payments/place-a-hold-on-a-payment-method · sandboxes: https://docs.stripe.com/sandboxes · CLI sandbox (7-day expiry): https://docs.stripe.com/cli/sandbox · claimable sandboxes (60 days, country list): https://docs.stripe.com/sandboxes/claimable-sandboxes
- Whish: https://www.whish.money/ · https://www.whish.money/corporate-solutions · https://www.whish.money/faq · https://www.whish.money/terms-conditions · API (secondary): https://packagist.org/packages/ahmad-chebbo/laravel-whish-pay · https://github.com/gebranemark-debug/lartisan/pull/62 · https://github.com/samish-dev/whish-module · https://pay.codnloc.com/api_documentation.html · fees (secondary): https://leb.business/en/article/whish-money-vs-omt-which-pays-better-for-lebanese-merchants
- OMT Pay: https://www.omt.com.lb/en/omt-pay · https://www.omt.com.lb/en/services/payment/businesses/online-shopping · https://mambu.com/en/customer/online-money-transfer
- BOB Finance: https://www.bob-finance.com/ · Bank of Beirut gateway: https://www.bankofbeirut.com/en/Digital/payment-gateway
- BLOM Bank e-commerce (Cybersource): https://www.blomretail.com/ecommerce
- Areeba: https://www.areeba.iq/english/iraq/merchants/online-payment-gateway · (Lebanon pages behind a challenge) https://www.areeba.com/english/accepting-payements/accepting-payments/acquiring-services · MPGS package: https://github.com/thejano/areeba-payment-laravel
- Mastercard Gateway API (authorization expiry, statuses): https://ap.gateway.mastercard.com/api/documentation/apiDocumentation/rest-json/version/latest/operation/Transaction:%20%20Retrieve%20Transaction.html?locale=en_US · Hosted Checkout: https://www.mastercard.com/gateway/payment-solutions/accept-payments/hosted-payments.html
- Cybersource sandbox sign-up: https://developer.cybersource.com/hello-world/sandbox.html · REST getting started: https://developer.cybersource.com/docs/cybs/en-us/platform/developer/all/rest/rest-getting-started.html · automatic partial reversal: https://developer.cybersource.com/docs/cybs/en-us/payments/developer/ctv/rest/payments/payments-intro/payments-services-intro/payments-auth-reversal-automatic-partial-overview.html
- Tap (no new Lebanese merchants): https://support.tap.company/en/support/solutions/articles/153000140298-what-countries-are-supported-by-tap-payments-
- PayTabs: https://paytabs.com/en/
- Amazon Payment Services: https://paymentservices.amazon.com/where-we-are · https://paymentservices.amazon.com/docs/managing-payments/capturing-payment · https://paymentservices.amazon.com/docs/api/managing-payments/void-auth
- Network International: https://www.network.ae/en/merchant-solutions/ecommerce-payments/n-genius-online
- Landscape (secondary, low weight): https://voxire.com/blog/payment-gateways-lebanon-ecommerce-2026/ · https://payatlas.com/countries/lebanon-lb · PayPal in Lebanon: https://techmgzn.com/paypal-in-lebanon-everything-you-need-to-know/

**Stores, security, platform**
- Apple App Review Guidelines 3.1.1, 3.1.3(e), 3.1.5: https://developer.apple.com/app-store/review/guidelines/
- Google Play Payments policy: https://support.google.com/googleplay/android-developer/answer/9858738 · Financial features declaration: https://support.google.com/googleplay/android-developer/answer/13849271
- PCI SSC FAQ 1588 (SAQ A eligibility): https://blog.pcisecuritystandards.org/faq-clarifies-new-saq-a-eligibility-criteria-for-e-commerce-merchants
- Stripe webhooks (signature, 5-min tolerance, ordering, duplicates, retries): https://docs.stripe.com/webhooks · idempotency: https://docs.stripe.com/api/idempotent_requests
- Supabase Stripe-webhook Edge Function example: https://supabase.com/docs/guides/functions/examples/stripe-webhooks · Queues (pgmq): https://supabase.com/docs/guides/queues · pgmq in the image: https://raw.githubusercontent.com/supabase/postgres/develop/nix/ext/versions.json · HTML from Edge Functions: https://supabase.com/docs/guides/functions/limits
- BlaBlaCar Terms (Art. 5.4 funds never held by BlaBlaCar; Art. 7.1 cancellation): https://legal.blablacar.com/en-gb/terms-and-conditions/

**Not reachable in usable form:** `bdl.gov.lb` HTML circular lists (Cloudflare challenge, so Intermediate Circular 777 was not read) · `areeba.com` docs (403 challenge) · the Checkout.com payouts country list (403) · PayPal's Lebanon page (redirects to the US site) · Whish's official merchant documentation (not public; the Scribd copy was not read).

---

## Verification (adversarial fact-check)

*Checked on Sat 26 Sep 2026 by re-reading primary sources, read-only. BDL PDFs were downloaded again and text-extracted, and each quoted article was re-read. Default verdict when no primary source could be read: **unverifiable**. Inline fixes above are marked* [corrected in verification] *or* [added in verification].

**Scope note.** 08 makes no claims about OS permission rules or emergency numbers; those are in `09-live-location-safety.md` and `APP-CONCEPT.md`, so they were not checked here.

| # | Claim in 08 | Verdict | Correction / nuance | Primary source |
|---|---|---|---|---|
| 1 | Stripe does not serve Lebanese merchants. Connect cross-border payouts work only between US/UK/EEA/CA/CH platforms. The CLI sandbox needs no account but expires after 7 days unless claimed | **Confirmed** | Lebanon is on neither the available nor the preview list. The claimable-sandbox country list (60-day expiry) also omits LB, but that API is for coding platforms and does not apply to the student | https://stripe.com/global · https://docs.stripe.com/connect/cross-border-payouts · https://docs.stripe.com/cli/sandbox · https://docs.stripe.com/sandboxes/claimable-sandboxes |
| 2 | Hold windows: Visa 7 days CIT and 5 days (exactly 4 d 18 h) MIT; Mastercard, Amex and Discover 7 days; a partial capture releases the rest | **Confirmed** | Stripe classifies MIT or CIT "based on signals of cardholder participation, not solely on API parameters". A hold placed while a CVC is present can count as CIT. The T−72 h rule stays safe either way | https://docs.stripe.com/payments/place-a-hold-on-a-payment-method |
| 3 | PayPal and Tap are out for Lebanon | **Confirmed, strengthened** | PayPal's own country list omits Lebanon; this was upgraded from V-s to V. Tap: "We currently do not accept any new merchants from Egypt, Jordan, or Lebanon" (page modified 28 Apr 2025) | https://www.paypal.com/us/webapps/mpp/country-worldwide · https://support.tap.company/en/support/solutions/articles/153000140298-what-countries-are-supported-by-tap-payments- |
| 4 | PayTabs' selector lists KSA, UAE, Egypt, Iraq, Jordan, Kuwait, Oman and Türkiye, not Lebanon → out | **Partly wrong** | The selector is Egypt, Iraq, Jordan, Kuwait, Oman, **Qatar**, Saudi Arabia, Türkiye, UAE and **"All Other Markets"**. Leaving Lebanon unnamed does not exclude it, so the verdict drops from out [I] to probably out [U] | https://paytabs.com/en/ |
| 5 | Amazon Payment Services lists Lebanon; partial capture via dashboard; void full only, within 7 days | **Overstated** | Lebanon is listed. Capture: "usually 5-7 days maximum". Void: "within 7 days … only before the authorization has been captured". Neither "full only" nor "partial capture only in the dashboard" is stated in the docs, so both are [U] | https://paymentservices.amazon.com/where-we-are · https://paymentservices.amazon.com/docs/managing-payments/capturing-payment · https://paymentservices.amazon.com/docs/api/managing-payments/void-auth |
| 6 | Cybersource has a free, self-serve sandbox (company name and org ID) and is the best real sandbox for a student | **Confirmed** | The form also asks for country, address, phone and PTP status. Visa may "approve, decline, suspend or terminate" accounts at its discretion. The restricted countries are Crimea, DNR, LNR, Cuba, Iran, North Korea and Syria, **not Lebanon** | https://developer.cybersource.com/hello-world/sandbox.html |
| 7 | Stripe **and Cybersource** release the remainder automatically after a partial capture; MPGS [U] | **Overstated** | Stripe: yes. Cybersource sends an automatic partial reversal, but "not all issuers act on" it. MPGS voids the outstanding amount only if the acquirer supports it, and its auto-expiry void "must be enabled by your payment provider". A passenger may keep seeing the full hold, so the UI copy must say so | https://developer.cybersource.com/docs/cybs/en-us/payments/developer/ctv/rest/payments/payments-intro/payments-services-intro/payments-auth-reversal-automatic-partial-overview.html · https://ap-gateway.mastercard.com/api/documentation/apiDocumentation/rest-json/version/latest/operation/Transaction:%20%20Retrieve%20Transaction.html?locale=en_US · https://developer.mastercard.com/mastercard-gateway/documentation/concepts/order-trans-concepts/authorize/ (search snippet only) |
| 8 | BLOM Bank's gateway is "hosted by CyberSource" | **Not re-verified** | Both BLOM URLs timed out (60 s, twice). Secondary search results agree that BLOM offers CyberSource. The claim is kept, but it has not been independently re-read | https://www.blomretail.com/ecommerce (unreachable in this pass) |
| 9 | Whish: BDL-licensed (Res. 19/21/22 of 10 Aug 2022); "personal, non-commercial" app payments; **terms require 18+** | **Wrong on age** | The licence text and the EPSP listing are confirmed. The 18+ clause belongs to the **Veem** cross-border sub-service; Whish's general terms prohibit only users "under the age of 7". The non-commercial clause sits in the Card Top-Up and Payment Link terms. Whether Whish onboards 16–17-year-olds is [U] | https://www.whish.money/terms-conditions · https://www.whish.money/ · https://www.bdl.gov.lb/CB%20Com/Laws%20And%20Regulations/Institutions%20supervised%20by%20BDL/Electronic%20Payment%20Services%20Providers_en%C2%A73_39.pdf |
| 10 | BD 13790: Art. 1(3), 1(8), 1(10) gateway definition; Art. 3 joint-stock company; Art. 4 capital (E = LBP 25 bn / US$279,330); Art. 17(9) LBP 3 bn a year per category; Art. 27 local data; Art. 35 wallet caps and 0.5% P2P; Art. 38(1) no collection "in favor of individuals"; Art. 39 PCI DSS and Visa/MC letter; Art. 44(3) A–D suspended; the IC 777 note | **Confirmed** (all quotes match the PDF) | *Added:* Art. 44(2) gave existing non-bank licensees six months (until about 9 Jul 2026) to "obtain the necessary licenses". Which categories Whish, OMT and BOB now hold is [U]. IC 777 (21 Sep 2026) is still unread: the BDL HTML returns 403 and search found no text. Law 81/2018 Art. 41, 57–58 and 61 also match | https://www.bdl.gov.lb/CB%20Com/Laws%20And%20Regulations/Basic%20Circulars/Decision_13790_EN%C2%A711334_3.pdf · https://smex.org/wp-content/uploads/2018/10/E-transaction-law-Lebanon-Official-Gazette-English.pdf |
| 11 | "E-money: only licensed financial institutions may offer it; approvals suspended" (TL;DR 3) | **Imprecise** | ID 13791 does say e-money is "provided solely by financial institutions" and suspends FI requests. But BD 13790 Category A lets *already-licensed EPSPs* issue e-money, and new Category A requests are suspended too. The conclusion (no in-app balance) stands | https://www.bdl.gov.lb/CB%20Com/Laws%20And%20Regulations/Basic%20Circulars/Decision_7548_EN%C2%A782_3.pdf · BD 13790 PDF above |
| 12 | BD 13810: the 1.25% cap covers only 5 vital sectors; adding the card fee is "**probably** prohibited" [I] | **Understated** | Art. 3 makes banks prohibit "any business owner that accepts POS payments or any other electronic payment means" from surcharging card payers. It is not limited to the vital sectors and has applied since 15 Jun 2026. The text is [V]; applying it to USJ is [I] | https://www.bdl.gov.lb/CB%20Com/Laws%20And%20Regulations/Basic%20Circulars/Decision_13810_EN%C2%A711670_3.pdf |
| 13 | Store rules: Apple 3.1.3(e) requires non-IAP payment for physical services; 3.1.5(i) crypto wallets only from organisations; Google Play Billing is not required for transportation or P2P; the Financial features declaration is mandatory for all apps | **Confirmed** | *Nuance:* "My app doesn't provide any financial features" is a judgement call. The form has a "Mobile payments and digital wallets" option, and Google gives no ride-sharing example, so this is [U]. USJ decides at upload | https://developer.apple.com/app-store/review/guidelines/ · https://support.google.com/googleplay/android-developer/answer/9858738 · https://support.google.com/googleplay/android-developer/answer/13849271 |
| 14 | Security and engineering facts: PCI FAQ 1588 (28 Feb 2025) exempts redirects from the SAQ A script criterion; Stripe's 5-min tolerance ("don't use 0"), no ordering guarantee, duplicates, return 2xx fast; the Supabase Stripe example uses `--no-verify-jwt`; Edge Functions rewrite HTML to `text/plain` without a custom domain; pgmq 1.5.1 in the image | **Confirmed** | The HTML rewrite is on Supabase's official limits page, so it was upgraded from V-s to V. Stripe generates a new signature and timestamp for each retry, so MockPay should do the same. Live-mode retries last up to 3 days | https://blog.pcisecuritystandards.org/faq-clarifies-new-saq-a-eligibility-criteria-for-e-commerce-merchants · https://docs.stripe.com/webhooks · https://github.com/supabase/supabase/tree/master/examples/edge-functions/supabase/functions/stripe-webhooks · https://supabase.com/docs/guides/functions/limits · https://raw.githubusercontent.com/supabase/postgres/develop/nix/ext/versions.json |
| 15 | Worked examples at 141,700 LBP/L and 89,500 LBP/US$; effort lean ≈42 h / full ≈60 h | **Slightly outdated / effort unverifiable** | 95-octane was LBP 2,845,000 per 20 L (142,250/L) on 25 Sep 2026 (secondary: Al Jadeed). Beirut→Tripoli becomes US$2.70 / US$5.40, and the other rows are unchanged; the arithmetic at 141,700 is correct. The effort figures add up (20+9+5+6+2 = 42; 28+12+8+8+4 = 60) but have no primary source. They cover a double-entry ledger, a queue worker, a self-hosted MockPay page, 3 languages and pgTAP, so treat 42 h as optimistic | https://www.aljadeed.tv/news/localnews/590141/lebanons-latest-fuel-price-update/en · (effort: none, [I]) |

**Also re-read with no change needed:**
- BlaBlaCar: it "is never in possession of the Members' funds"; Art. 7.1 gives 50% under 24 h, no-show after 15 min, 1 h complaint window.
- OMT Pay: wallet-to-wallet "in both USD and LBP free of charge"; "BDL List of Electronic Payment Service Providers No.1".
- BDL's EPSP list (21 providers) also names other wallets that 08 does not assess: Suyool, Purpl, Matensa, Blue Wallet, Yalla Pay and others. They are candidates for Q-P6 if Whish or OMT decline.

**Decision impact:**
1. The architecture recommendation (MockPay now; target model B; A′/C as configuration options) stands.
2. The under-18 rule is a **bank-card rule**, not a blanket one. Ask the wallet provider before hard-gating minors.
3. The fee policy is now forced: surcharging passengers is barred on the face of BD 13810 Art. 3.
4. Partial-capture UX must say that the unused part of the hold can stay visible until it expires.
5. Before the pitch, re-check Intermediate Circular 777 and each wallet's post-July 2026 licence category.
