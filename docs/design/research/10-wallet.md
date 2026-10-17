# 10: The in-app wallet in Lebanon (law, partners, top-up rails, design, pitch, effort)

| | |
|---|---|
| Prepared | Sat 26 Sep 2026, wallet track, after the student's 26 Sep update to `../APP-CONCEPT.md` |
| Binding inputs | `../APP-CONCEPT.md` (**wins over everything**): the in-app wallet is the only way to pay, balances are capped by the legal limits, funds are held when the driver accepts and released on arrival ("Arrivé" or live-location detection) after a contest window, fuel-cost price with a US$1.00 minimum, 50% for cancellations under 2 h, 100% for a no-show. Also `../00-brief-verbatim.md`, `08-payments.md` (card-hold design, BDL reading), `09-live-location-safety.md` (arrival detection), `../PLAN.md` / `../plan/backlog.md` (PAY-1…PAY-15 = 41.0 h) |
| Legend | **[V]** verified on a primary or official page or PDF read this session (URL in §9) · **[V-s]** verified only on a secondary source (press, vendor blog, search snippet) · **[I]** inferred · **[U]** unknown, so it becomes a question |
| Method | Read-only. BDL PDFs (BD 13790, the consolidated Basic Circular 69 that carries ID 13791, the EPSP list) and Law 81/2018 were downloaded and text-extracted locally; provider pages were read with WebFetch. Nothing was signed up for, logged into, submitted or sent. `bdl.gov.lb` HTML pages return 403 (Cloudflare), so the BDL circular *listings* could not be read; the PDFs could. |
| **Not legal advice** | §1 reads public texts to prepare questions for USJ's legal service and for a payment partner. It is not a legal opinion. |

---

## 0. Short answer

1. **Stored value is e-money under Lebanese law, and no closed-loop exemption was found.**
   - BD 13790 defines the e-money service as "storing funds that represent a specific financial balance in electronic wallets" [V].
   - Law 81/2018 defines electronic money as "Electronic monetary units stored in electronic form" and leaves the rest to BDL (Art. 61) [V].
   - None of BD 13790, ID 13791 or Law 81/2018 contains a limited-network, gift-card or campus-card carve-out. I searched the texts for *prepaid, voucher, gift, loyalty, closed, limited network*, and the only hit was co-branded *bank* cards (BD 13790 Art. 17(6)) [V].
   - So **neither USJ nor the app may hold a pooled balance** [I, strong].
2. **Who may issue e-money:** non-bank EPSPs licensed for **Category A** (BD 13790), and **financial institutions (not banks)** under ID 13791 Art. 3 [V]. **New requests are suspended** in both texts (BD 13790 Art. 44(3); ID 13791 Art. 11 Third) [V]. Only wallets that are already licensed can be partners.
3. **Legal wallet ceilings for a natural person** (BD 13790 Art. 35 First) [V]:
   - balance **≤ US$3,000** at any time, LBP and foreign currency combined;
   - inflows **≤ US$10,000 per month**, "non-revolving";
   - companies: US$30,000 balance and US$50,000 a month.
   - **There is no "unverified" tier.** Due diligence applies "regardless of the operation's value" (Annex 6) [V], and e-KYC onboarding covers accounts up to US$10,000 (Art. 26) [V].
   - Whish publishes **US$3,000** for an individual account; MyMonty publishes **US$3,000 balance / US$9,999 a month** [V].
   - Our own product caps should sit far below these (proposed: US$150 top-up ceiling).
4. **Minors:**
   - Banks and financial institutions may deal with under-18s **only through a legal guardian** (ID 13791 Art. 6(1)) [V].
   - BD 13790 sets no age rule for EPSPs [V].
   - Suyool requires **18+ and Lebanese citizenship** (T&C: individuals "aged 18 years old or over and are Lebanese citizens") [V] *[corrected in verification]*. Whish offers **guardian-linked accounts for under-18s** (FAQ) [V].
   - Our rule: a minor gets free rides only, unless the partner reports a guardian-linked wallet.
5. **The best partner lead is Suyool:**
   - **USJ and Suyool S.A.L. signed a collaboration agreement on 1 Oct 2025** so that USJ students can open a BDL-licensed Suyool e-wallet with a card [V].
   - Suyool also markets payroll accounts to **USJ employees** [V]; its USJ page says USJ "moved our payroll to Suyool" [V-s, Suyool's own page].
   - Many potential passengers and drivers may therefore already have a wallet that USJ has a relationship with. *[corrected in verification]* Staff paid through Suyool payroll very likely do. Students only *can* open one under the agreement; how many did is [U]. **Suyool opens wallets only for Lebanese citizens**, so with Suyool as the single partner, non-Lebanese students and staff could book free rides only; Whish's terms show no nationality clause [I, searched].
   - *[added in verification]* The USJ news item also offers students "a bank account with a personal IBAN", and suyool.com/usj still advertises salary advances (up to 50% of salary) and personal loans [V]. Since 9 Jan 2026, BD 13790 Art. 35 Third 7 bars an e-money issuer from letting customers open bank accounts or take loans from banks or finance companies, and it repeals earlier approvals [V]. In the pitch, cite only the e-wallet and card part of the agreement; whether the rest still applies is [U].
   - Next come **Whish** (largest; publishes caps and fees; has collection, payroll and checkout products; guardian accounts) and **OMT** (free wallet-to-wallet transfers, a large agent network) [V].
   - **No Lebanese provider publicly offers holds, escrow or "wallet-as-a-service"** [U]. This is the one custom capability USJ must negotiate.
6. **Architecture:** the "wallet" in the app is either the user's **own licensed wallet, linked** (W1), or a **dedicated carpool wallet issued by the partner** (W2). The app is only a front-end that sends instructions: hold, release, refund. The **pooled USJ balance** (W3) and a **USJ campus credit** (W4) are rejected. The international reference points are BlaBlaCar's provider-managed "blocked account" and Mangopay's per-user wallets with payer/owner KYC tiers [V].
7. **Why the wallet beats per-seat card holds here:**
   - A seat moves as a wallet-to-wallet transfer, which is **free** at Whish, OMT and Suyool (between Suyool users). The legal maximum is **0.5%** (Art. 35 Third 4) [V].
   - A US$1.55 seat therefore costs about US$0.00 in fees, against about 19% with a hypothetical "2.5% + $0.25" card fee (08 §5.1).
   - *[corrected in verification]* A hold in our own (Mock) ledger does not expire. At a real partner the expiry is **[U]**, because no Lebanese provider publishes a hold product (§2.3 #4 asks for "no expiry, or an expiry we set"). If the partner's hold does not expire, the **T−72 h deferred authorisation, MIT/CIT windows and the hold sweeper all disappear**.
   - Only the top-up pays a fee: 0% (local card or cash over the counter/ATM at Whish, cash at OMT, cash at BOB Finance for Suyool) up to 3.5% with a US$1 minimum (Suyool card) [V] *[corrected in verification: Whish cash-in is published as free]*.
8. **Legal traps that shape the design:**
   - Category D collection "in favor of individuals" is **prohibited**, and collected funds must be paid on within 3 business days (Art. 38) [V]. A "collection" API cannot hold money for a driver.
   - Wallet users must be able to **reject incoming funds** and **block other users** (Art. 35 Third 8(c)) [V], so a release to a driver can fail.
   - Wallet-to-wallet top-up across providers needs BDL approval (Art. 35 First 1(d)) [V], so use **one partner at a time**.
   - The partner may not share personal data with third parties except BDL and the authorities (Annex 3(3)) [V], so the app receives **opaque references and status flags only**.
   - Direct Whish-style P2P by phone number would **expose phone numbers**, which contradicts APP-CONCEPT [I].
9. **Intermediate Circular 777 (21 Sep 2026) could not be found.** The BD 13790 PDF itself says it "does not include the amendments" of IC 777 [V]. Search in English and Arabic found no text, and the BDL HTML is blocked. Its content is **[U]**; re-check it in the week of 11 Jan 2027. *[added in verification]* The BD 13790 PDF now on the BDL site was generated on 23 Sep 2026 (PDF metadata), two days after IC 777, which fits a re-issue after the amendment [V: metadata / I: meaning]. The ceilings above also appear in IC 735 of 23 May 2025 (US$3,000 / US$10,000 / US$30,000 / US$50,000) [V-s], so they have been stable for 16 months.
10. **Effort:** a lean wallet is about **52 h** against 08's 42 h lean card-hold design (PLAN's PAY-1…15 = 41.0 h). About **9 h of card-hold work is removed** and about **19 h of wallet work is added** (balance, top-up, withdrawal, limits, ledger views, KYC/minors, reconciliation). A minimum cut is about **48.5 h**; the full version is about **63 h** (§6).

---

## 1. Law: what BDL Basic Decision 13790 and Intermediate Decision 13791 say about wallets

### 1.1 The texts and their status
| Text | What it is | Status read |
|---|---|---|
| **BD 13790** of 9 Jan 2026 (Basic Circular No. 1 to EPSPs) | The regime for all non-bank Electronic Payment Services Providers, categories A–E | PDF read in full [V]. Its first line says: "This version does not include the amendments of Intermediate Circular No. 777 of September 21, 2026" [V] |
| **ID 13791** of 9 Jan 2026 (Intermediate Circular 750) | Repealed and replaced every article of BD 7548 (Basic Circular 69, electronic banking and financial operations) for banks and financial institutions | Read in the consolidated BC 69 PDF, whose footnote says the articles "were repealed pursuant to Intermediate Decision No. 13791" [V] |
| **IC 777** of 21 Sep 2026 | Amends BD 13790 (content unknown) | **Not found.** Searched in English and Arabic; `bdl.gov.lb` circular pages return 403 [U] |
| **IC 735** (Decision 13718) of 23 May 2025 | The pre-2026 amendment of BD 7548 for wallet providers | Secondary only (BLOMINVEST): the same US$3,000 / US$10,000 / US$30,000 / US$50,000 ceilings, 100% coverage, a 3-day transfer period [V-s] |
| **Law 81/2018** (e-transactions), Ch. III | Electronic payments only through a bank, a financial institution or a BDL-licensed institution (Art. 41); BDL defines e-money (Art. 61) | PDF read [V] |
| **BDL list of EPSPs** (PDF created 23 Jan 2026) | 21 names with "type of transfers", **no categories A–E** | Read [V]. BD 13790 Art. 2(3) says the list should include categories; this one does not |

### 1.2 Who may issue e-money (stored value / wallets)
| Issuer type | Rule | Source |
|---|---|---|
| **Non-bank EPSP, Category A (E-Money)** | Must be a **Lebanese joint-stock company** limited to payment services (Art. 3). Capital LBP 50 bn, at least US$558,660 (Art. 4). Annual fee LBP 3 bn per category (Art. 17(9)) | BD 13790 [V] |
| **Financial institution** (not a bank) | "Financial institutions registered with the Banque du Liban, and not banks, may provide the E-money service", with a BDL licence and the Category A conditions | ID 13791 Art. 3 [V] |
| **Banks** | **Not** e-money issuers: ID 13791 Art. 1 says e-money is "provided solely by financial institutions". Banks offer accounts and cards, so a bank would be a card-hold partner (the 08 model), not a wallet issuer | ID 13791 Art. 1, 3 [V] |
| Categories B (local transfer), C (cross-border), D (collection and payment), E (payment facilitators and gateways) | B–E do **not** include stored balances. **D:** collecting "in favor of individuals" is prohibited, and collected funds must be paid within three business days (Art. 38). **E:** the payment gateway is "collecting electronic payments and disbursing them to beneficiaries" (Art. 1(10)), with PCI DSS and a Visa/Mastercard letter (Art. 39) | BD 13790 [V] |
| **New licences** | "Submission to the BdL of licensing requests to provide any of the services in aforementioned categories A, B, C, and D, shall be suspended until further notice" (Art. 44(3)). For financial institutions, e-money approval requests are "suspended until further notice" (ID 13791 Art. 11 Third) | [V] |
| **Transition** | Providers licensed under old BD 7548 had six months (until about 9 Jul 2026) to "obtain the necessary licenses" (Art. 44(2)). **Which categories each wallet now holds is not public** | [V] rule / [U] per provider |

**Consequence:** USJ is a university, not a joint-stock payment company or a financial institution, and new licences are suspended. **USJ cannot issue a wallet, and neither can the student.** Only an already-licensed Category A EPSP or financial institution can hold the balances [I, strong].

### 1.3 Ceilings and limits (natural persons unless stated)
| Limit | Value | Article |
|---|---|---|
| **Maximum wallet balance** | **US$3,000** "or its equivalent in Lebanese pound", "at any time"; LBP and foreign currencies counted together | BD 13790 Art. 35 First 2(a) [V] |
| Maximum balance, commercial company / syndicated professional | US$30,000 | Art. 35 First 2(b)(c) [V] |
| **Maximum monthly inflow** (all means of funding) | **US$10,000 a month**; companies and professionals US$50,000 (BDL may approve more for them) | Art. 35 First 3, 6 [V] |
| Non-revolving | "The total amount transferred to the E-Wallet is non-revolving within a single month": money that flows back out does not free up room | Art. 35 First 4 [V] |
| System controls | The issuer must have IT "System Controls" that prevent any override of the ceilings, "under penalty of having its license revoked" | Art. 35 First 5 [V] |
| **Accounts opened by e-KYC** | Payment accounts "whose value do not exceed USD 10,000" (prior BDL approval for the e-KYC form) | Art. 26(1) [V]; the same for banks and FIs in ID 13791 Art. 4 [V] |
| **P2P commission** | ≤ **0.5%** "of the value of each operation" | Art. 35 Third 4 [V] |
| Co-branded prepaid bank card sold by an EPSP | Card limit ≤ US$10,000 (issued by a bank) | Art. 17(6)(e) [V] |
| Local transfers, Category B | ≤ US$10,000 sent per month (natural persons) | Art. 36(1) [V] |
| Records | Special records for each operation above US$10,000; records kept ≥ 5 years | Annex 6 Second 5, 7 [V] |

**There are no per-transaction or daily caps in BD 13790 for Category A.** Those come from each provider's own risk policy (§1.7) [V: absent from the text].

### 1.4 KYC: there is no legal "unverified" tier
- **Due diligence is applied "regardless of the operation's value"** to e-money, local and cross-border transfer customers (Annex 6 Second 1) [V].
- Category A issuers "must conduct enhanced due diligence toward its customers (onboarding customers)" and classify users by risk (Art. 35 Third 1–2) [V].
- The **e-KYC form** (Annex 7) requires, among other fields, full name, mother's name, date of birth, place and register number, nationality, marital status and spouse's name, full address, occupation, employer, annual income, other income, beneficial owner, a declaration of no convictions, and no links to FATF call-for-action countries [V]. That is heavy for a student, and it is **the partner's job**, not ours. *[added in verification]* "Register Place and Number" is a field of the Lebanese civil register, so the e-KYC form as written suits Lebanese nationals. Foreign members may need in-branch KYC at any partner, which fits Suyool's citizens-only rule (§1.5) [I].
- e-KYC needs "facial recognition systems that are linked to the photo on the user's identification document" and FATF Digital-ID guidance (Art. 26(2)) [V].
- **OTP = e-signature** (Art. 25(7)) [V]. So a debit from a user's wallet is normally confirmed with an OTP [I]. A **standing mandate** ("USJ Covoiturage may reserve and transfer my carpool contributions") is not addressed in the text [U]. Ask the partner. *[added in verification]* A licence file must describe the issuer's "operation verification mechanisms (OTP, Face ID, or other secure dynamic codes)" (BD 13790 Annex 2 III(1); the same wording in BC 69 Annex 1(1)) [V]. Checking each operation is therefore the norm a partner is licensed on, which makes a standing mandate less likely. The check could still be a Face ID tap in the partner app rather than an SMS code [I].
- **What providers do in practice:** Whish says its limits depend on "risk assessment and the amount of verification" (terms) [V]; Suyool has "level 1; level 2; level 3 and level 4 (for Merchants)" with the amounts shown only in the app [V]; OMT describes a "light KYC" cleared within 24 h [V-s, app-store snippet]. **Tiered limits exist, but the numbers are not public** [U].
- **Architecture reference:** Mangopay separates **PAYER** users (light data; can pay in and transfer to verified owners, cannot receive transfers or payouts) from **OWNER** users (full KYC; can receive transfers and payouts). All users start at `LIGHT` and owners must reach `REGULAR` [V]. Lebanese law requires due diligence for everyone, so this split cannot become a *no-KYC* tier. It can still map to the partner's own levels: passengers on a lower level, drivers (receivers) on a higher one [I].

### 1.5 Minors
| Rule | Source |
|---|---|
| Banks and financial institutions must "not deal with any customer that is under the age of 18 or lacks full contractual capacity, unless through his/her legal guardian" | ID 13791 Art. 6(1) [V] |
| BD 13790 (EPSPs) has **no age clause** | [V, searched] |
| Suyool: users must be "aged 18 years old or over" **and Lebanese citizens**, residing in areas under the state's effective control *[corrected in verification]* | Suyool T&C [V] |
| Whish: "Users under 18 can use a Whish account linked to a guardian, who can monitor their activity" (FAQ). The general terms bar only users "under the age of 7"; the 18+ clause sits in the Veem cross-border section | Whish FAQ, T&C [V] (confirms 08's verification) |
| OMT Pay, BOB Finance, MyMonty (a financial institution, so ID 13791 Art. 6(1) applies) | OMT and BOB [U]; MyMonty = guardian rule by law [I] |
| Driving: a minor cannot be a driver, because Lebanon issues private-car licences from age 18 | [I] (not re-verified here) |

**Rule for the app:** the app never asks for a date of birth, because the partner's KYC already knows it (data minimisation). The partner returns an eligibility flag (`adult` / `guardian_linked` / `not_eligible`). A minor without a guardian-linked wallet can book **free rides only**. Paid seats show "Paiement réservé aux comptes 18+ ou liés à un tuteur" [I].

### 1.6 AML and other obligations that touch the app (all bind the partner; the app must not undermine them)
| Obligation | Article | What it means for the app |
|---|---|---|
| Classify users by risk, monitor all transfers, investigate periodic transactions, **freeze** the wallet on suspicion and **report to the SIC** | Art. 35 Third 2 [V] | The partner can freeze a user at any time. The app needs a `frozen` state and must not tip off (Annex 6 Second 8) [V]: show "Portefeuille indisponible, contactez le partenaire" |
| Notify the user immediately after every operation | Art. 35 Third 8(b); Art. 26(3) [V] | The partner sends its own SMS/app notices. Our pushes must use the same amount and wording to avoid "double charge" confusion [I] |
| Users must be able to **reject incoming funds** (they go back to the source) and **block any other user** | Art. 35 Third 8(c) [V] | A **release can fail** (`payee_rejected`). The ledger returns the funds to the passenger, and an admin reviews. At link time, drivers are asked to accept carpool releases |
| Wallet linked to a phone number registered in the user's name | Art. 35 Third 8(a) [V] | The partner knows phone numbers; **our app never shows them**. Transfers use opaque partner references, never phone numbers [I] |
| Contacts: don't reveal a user's name to their phone contacts without consent | Art. 35 Third 9 [V] | Nothing to do (we don't read contacts) |
| **Dormancy:** freeze after one year without any operation; after closure the owner has three years to recover the funds | Art. 35 Third 10 [V] | `frozen_dormant` status; an e-mail reminder at 11 months of inactivity (optional) |
| No deposits and no marketing "to attract deposits"; T&C must say the accounts are **payment accounts** | Art. 29(1)(2) [V] | **Copy rule:** never "épargne / intérêts / gagner". The balance "is a payment account at [partner], not a bank deposit" |
| Payment accounts are not deposits and are **not covered by the deposit guarantee** | Art. 1(11) [V] | Say so in the wallet FAQ |
| **Safeguarding:** 90% of wallet funds in special bank accounts (50% of that at BDL, non-interest), ≤ 10% cash; ≥ **100%** coverage at all times; funds used for nothing else | Art. 35 Second [V] | A pitch point: the money is ring-fenced by law at the partner |
| Customer complaints answered within **15 days**; fees posted | Art. 29(3) [V] | The in-app dispute flow hands wallet complaints to the partner; our SLA for trip disputes is 5 working days (08) |
| **Local data hosting** of customer and operation data | Art. 27 [V] | Binds the partner. Our amounts ledger is USJ data; self-hosting at USJ in Lebanon (07/PLAN G6) keeps it local anyway [I] |
| **Personal data:** "refrain from sharing personal data with any third party or entity, except with the BdL, the BCCL, the SIC, and judicial and legal authorities"; a processor needs the customer's explicit written consent | Annex 3(3)(4) [V]; ID 13791 Art. 8 [V] | **The partner may not give USJ names, phones or KYC data.** The integration must work with an opaque `link_ref`, a KYC status enum, an eligibility flag, limits and a live balance, with explicit consent at link time. Whether even balance display is allowed is [U]: ask the partner |
| Virtual assets prohibited | Art. 17(3) [V] | No tokens, no crypto (08 already rejects them) |
| Fines up to LBP 1.5 bn per violation; revocation; Penal Code Art. 770 | Art. 40–42 [V] | The reason a partner will be careful and slow to sign [I] |

### 1.7 What comparable Lebanese wallets publish
| Provider | Published limits | Published fees relevant here | Source |
|---|---|---|---|
| **Whish Money** | Individual account **US$3,000**; individual Visa card account US$10,000; corporate account US$30,000. "There may be daily and monthly limits" on top-up and receiving, "subject to change" | Add money from a local card **free**, from an international card **3%**, via a payment link 3%; cash in over the counter / ATM **free** *[corrected in verification]*; Whish-to-Whish **free**; cash-out over the counter up to LBP 100 M free, USD over the counter or ATM **1%** | [whish.money/fees-commissions](https://www.whish.money/fees-commissions), [terms](https://www.whish.money/terms-conditions) [V] |
| **MyMonty** (Monty Finance SAL, a financial institution) | Balance **US$3,000** "at any time"; monthly credits **US$9,999**; agent top-up ≤ LBP 15,000,000 per transaction; FX US$3,000 a day, US$9,999 a month | P2P free up to limits (per KFS) [V-s] | [mymonty.com.lb/limits](https://www.mymonty.com.lb/limits) [V] |
| **Suyool** | Levels 1–4 with limits shown in the app only; card US$10,000 a month and US$3,000 per transaction; ATM US$400 per transaction | Cash top-up at BOB Finance **free**; card top-up **3.5% (minimum US$1 / LBP 100,000)**; Suyool-to-Suyool **free**, 1.5% to non-Suyool users; wallet withdrawal **1.5%**. *[added in verification]* 1.5% is above the 0.5% P2P cap (Art. 35 Third 4). Either the page predates the July 2026 compliance deadline, or Suyool books it as a transfer rather than a P2P wallet operation [I]. In both cases a seat paid across issuers could cost 1.5%, one more reason for a single partner | [suyool.com/personal-fees](https://www.suyool.com/personal-fees), [T&C](https://suyool.com/terms_and_conditions) [V] |
| **OMT Pay** | "The transfer limit per transaction is USD 3,000"; balance cap not published [U] | Top-up at any OMT location **free**; wallet-to-wallet in USD and LBP **free**; zero-fee cash-out campaign ran "until end of March 2025" (current fee [U]) | [omt.com.lb/en/omt-pay](https://www.omt.com.lb/en/omt-pay), [OMT news](https://www.omt.com.lb/en/news/zero-fees-on-cash-outs-from-omt-pay-continues) [V] |
| **BOB Finance** | Not published [U]; Western Union maximum US$5,000 [V-s] | — | [bob-finance.com FAQ](https://www.bob-finance.com/Inside/FAQ) [V: licence only] |

**Takeaway:** every provider that publishes a balance cap publishes **US$3,000**, which is the legal ceiling. **No provider publishes an "unverified" tier with lower caps** [V/U].

### 1.8 Is a closed-loop balance (usable only inside the app) exempt? Could USJ run a campus credit?
**Lebanon: no exemption found.**
- The definition in BD 13790 Art. 1(5) is function-based ("storing funds that represent a specific financial balance in electronic wallets"), and it names no minimum network size, no merchant count and no exclusion [V].
- Law 81/2018's definition is even broader ("Electronic monetary units stored in electronic form") and leaves details to BDL (Art. 61) [V].
- A search of the three texts for *prepaid, voucher, gift, loyalty, closed, limited* found no carve-out; the only hit was co-branded prepaid **bank** cards (Art. 17(6)) [V].
- **Reading [I]:** until BDL or IC 777 says otherwise, a balance that users top up and spend on other members is e-money, however "closed" the app.

**Even the EU's exemption would not cover a carpool balance** [I, from the EU texts]:
- PSD2 Art. 3(k) excludes instruments used "only in the premises of the issuer or within a limited network of service providers under direct commercial agreement with a professional issuer" [V, EBA GL].
- The EBA Guidelines require "a direct contractual agreement for acceptance of payment transactions … between the issuer … and each provider of goods and services" (GL 2.1(a)), the envisaged maximum number of providers, and a common brand. Authorities must apply them "in a restrictive way" so a specific-purpose instrument does not become general-purpose (GL 2.7) [V].
- "Premises of the issuer" means **physical** premises only (GL 3.1) [V].
- Our "acceptors" would be **thousands of individual drivers who then cash out**. That is peer-to-peer money transmission, not a store card.

**Could USJ run a campus credit like a cafeteria card?**
| Variant | Reading | Tag |
|---|---|---|
| USJ-issued prepaid credit that passengers top up and that pays **drivers** (members), who can withdraw | Unlicensed e-money plus P2P transfer. USJ is neither an FI nor an EPSP, and new licences are suspended. **No** | [I, strong] |
| A USJ-issued prepaid card spendable **only on USJ's own services** (cafeteria run by USJ, parking, printing) | No Lebanese text confirms it is outside "e-money". It is arguably a prepayment to USJ for USJ's own services, which is the EU "premises of the issuer" case. **It does not solve carpooling anyway**, because drivers are not USJ | [U] (ask USJ legal) |
| **A′ from 08:** the passenger pays a contribution *to USJ*, and USJ reimburses drivers' fuel as a programme expense | Not a wallet: no balance and no stored value, just two ordinary payment flows through licensed rails. Legal and tax questions are still open (08 §2.2). *[added in verification]* BD 13790 Art. 1(8) names **universities** among the parties a Category D collector may collect for, so the first leg (member → USJ) fits an existing licence category [V: text / I: the article speaks of "bills and taxes (including university and school fees)", and whether a carpool contribution counts is a reading] *[retagged in verification]*; the second leg (USJ → drivers) is the open question [U] | [U] |
| **Non-monetary eco-points** (earned by driving, not purchasable, not transferable, no cash value; e.g. for parking priority) | Does not "represent a financial balance", so it is probably outside e-money. It is **not a payment method**, and gamification was not chosen | [I] |

### 1.9 What the law means for the concept (summary)
1. "The balance capped by the legal limits" = **US$3,000 per natural person at the issuer, plus US$10,000/month of inflow** [V]. The partner must enforce these by law (Art. 35 First 5). The app mirrors them as a hard ceiling and adds **much lower product caps** (§4.7).
2. Every paying user needs a **KYC'd account at the licensed partner**. USJ SSO proves USJ membership, which is not KYC [I].
3. Minors: free rides only, unless there is a guardian-linked wallet (§1.5).
4. Seat payments must be **wallet-to-wallet operations inside one licensed issuer**. They cannot go through "collection" (Category D forbids collecting for individuals) or through a USJ pooled account [V/I].
5. The design must handle `frozen`, `payee_rejected`, `payee_blocked_payer`, `over_limit` and `dormant` as normal states, not errors [I].

---

## 2. Partner model: who can hold the balances

### 2.1 Candidates
| Entity | Licence (as the entity publishes it) | On BDL EPSP list (Jan 2026) | Published business products | API evidence | Minors | Link to USJ | Fit |
|---|---|---|---|---|---|---|---|
| **Suyool S.A.L.** | "regulated, supervised and authorised as an Electronic Money institution" by BDL [V]; decision **13/16/23 of 17 May 2023** [V-s] | Yes [V] | Merchant QR payments; "Suyool Omnichannel Payment Solution" WordPress plugin (v1.1, 29 Apr 2025); payroll; cash in/out at BOB Finance cashpoints [V] | Checkout plugin exists [V]; no public P2P/hold API [U] | **18+ Lebanese citizens only** [V] *[corrected in verification]* | **Collaboration agreement with USJ signed 1 Oct 2025** (students open a Suyool e-wallet and card) [V]; a payroll offer page for **USJ employees** (free Visa Platinum year 1, then US$12/yr; free salary cash-out at 700+ BOB Finance locations) [V] | **#1 to approach.** Existing USJ contract. *[corrected in verification]* Staff on Suyool payroll already hold wallets [V-s]; students *can* open one, uptake [U]; **non-Lebanese members are excluded** by the T&C. Since seats should stay inside one issuer (Art. 35 First 1(d)), the choice is Suyool with free rides only for non-Lebanese members, or Whish as the single partner |
| **Whish Money SAL** | "Licensed by Banque du Liban under Resolution No. 19/21/22, dated August 10, 2022" [V] | Yes [V] | **Collection** (clients pay from their Whish balance to the business), **Payroll**, **Checkout (Whish Pay)** [V] | API shape (create payment → redirect → callback → status) and a sandbox host on secondary sources; credentials only for merchants [V-s, 08] | **Guardian-linked under-18 accounts** [V] | None found | **#2.** Largest wallet; publishes caps and fees; guardian accounts |
| **OMT SAL (OMT Pay)** | "BDL List of Electronic Payment Service Providers No.1" [V] | Yes [V] | Wallet; "cash to business"; business wallets for SMEs; "API-first" core (Mambu case study) [V-s] | Not public [U] | [U] | None found | **#3.** Densest agent network; free wallet-to-wallet |
| **BOB Finance SAL** | "Central Bank of Lebanon Decision #19/16/17 date 23/6/2017" [V] | Yes [V] | Wallet; Western Union agent; the cash network Suyool uses [V] | [U] | [U] | Indirect (Suyool's cash rail) | Cash rail, or a partner in its own right |
| **Monty Finance SAL (MyMonty)** | Financial institution (BDL decision 23/6/98 of 2 Feb 1998) and "eWallet service provider", BDL decision 30/23/23 of 21 Jul 2023 [V, mymonty.com.lb footer] *[upgraded in verification]* | Not on the EPSP list, since it is an FI, not an EPSP [I] | Wallet, prepaid and credit cards; published limits [V] | [U] | Guardian rule by law (ID 13791 Art. 6(1)) [I] | None found | Alternative |
| **Cash United SAL (WeePay)** | Wallet green-lit by BDL in 2022/23 [V-s] | Yes [V] | Wallet, bills, transfers [V-s] | [U] | [U] | None | Alternative |
| Others on the list: Purpl, Matensa, Blue Wallet, Yalla Pay, Katsh, Oliv Finhub, Pinpay, NeoNism, MTM… | — | Yes [V] | Not assessed | — | — | — | Only if the top three decline |
| **Banks** (Bank of Beirut, BLOM…) | Banks may not issue e-money (ID 13791 Art. 1, 3) [V] | n/a | Card acquiring, accounts | Hosted card pages (08) | Guardian rule [V] | USJ's own bank [U] | Card top-up acquiring or 08's model A′, **not a wallet** |

**What no one publishes** [U]: holds or earmarks inside a wallet, escrow wallets, sub-wallets under a platform, "wallet-as-a-service", a P2P transfer API addressed by opaque IDs, a public sandbox. **These are the items USJ must negotiate** (checklist in §2.3).

### 2.2 Four ways to put "a wallet" in the app
```
W1 LINKED OWN WALLET (target)         W2 PARTNER-ISSUED CARPOOL WALLET        W3 USJ POOLED BALANCE      W4 USJ CAMPUS CREDIT
 passenger's own Suyool/Whish wallet   partner opens a dedicated "USJ          one USJ corporate wallet    USJ issues credits,
 linked to the app by consent          Covoiturage" e-wallet per user          + app ledger of sub-        drivers redeem
   │ hold (earmark) at accept            │ top-up from own wallet/card/cash    balances                   │
   │ P2P release at arrival              │ hold = move to partner escrow       │                           │
   ▼                                     ▼ release = move to driver wallet     ▼                           ▼
 driver's own wallet (already          driver's carpool wallet → withdraw     USJ holds 3rd-party funds  unlicensed e-money
 "withdrawn")                          to main wallet                         = e-money / gateway        (§1.8)
 LEGAL [I]; needs hold API [U]         LEGAL [I]; needs WaaS product [U]      REJECT [I, strong]         REJECT [I, strong]
```
| | **W1 Linked own wallet** | **W2 Partner-issued carpool wallet** | W3 Pooled USJ balance | W4 Campus credit |
|---|---|---|---|---|
| Who issues the e-money | Partner (the user's existing wallet) | Partner (a new wallet per user under its licence) | USJ, de facto | USJ |
| "Balance" in the app | A live read of the user's partner wallet (consent), plus carpool holds | The dedicated wallet's balance | USJ's ledger | USJ's ledger |
| Top-up | Nothing new: the user tops up their own wallet (cash at an agent, card, salary) | From the user's main wallet (same issuer), card page or cash code | Card/wallet → USJ | Card/wallet → USJ |
| Hold at acceptance | **Partner earmark** on the passenger wallet (native hold) or a move to a **partner-run escrow** [U] | A move to a partner escrow wallet, or an earmark [U] | Ledger entry | Ledger entry |
| Release to driver | P2P transfer (≤ 0.5% by law; free today) [V] | Wallet-to-wallet transfer | Payout from USJ = "collecting and disbursing" (Art. 1(10)) | Redemption = e-money |
| Driver withdrawal | **Not needed**: the money is already in the driver's own wallet | To the main wallet (free, same issuer) or cash at an agent | Needed | Needed |
| Legal cap handling | The partner enforces US$3,000 on the whole wallet; the app caps only what it holds | The cap applies per wallet; whether it aggregates with the user's other wallet at the same issuer is [U] | USJ corporate cap US$30,000, and still unlicensed | — |
| Data the app receives | Opaque `link_ref`, eligibility, live balance (Annex 3 question) [U] | Same, plus the dedicated wallet's movements (the partner is our processor?) [U] | Everything | Everything |
| Fit with APP-CONCEPT ("in-app wallet… top up… held… released") | **Good** (the wallet screen shows the balance, holds and history) | **Best, literally** | — | — |
| Verdict | **Target** (the least new product at the partner) | **Preferred if the partner has or builds WaaS** | **Reject** | **Reject** |

**Degraded modes** (capability flags, §4.2):
- If the partner offers **no hold and no escrow**, the app checks the balance at acceptance and **transfers on arrival** ("pay on arrival"). Late-cancel and no-show fees become debts, enforced by reliability penalties and booking blocks [I]. That breaks APP-CONCEPT's "held when the driver accepts", so present it only as a fallback.
- **The worst fallback, a deep-link P2P by phone number** (Whish/OMT app), exposes the driver's phone number to the passenger. That violates APP-CONCEPT ("phone numbers never shown") and the brief ("numéros … ne doivent pas être exposés") [I]. **Don't use it.**

### 2.3 The capability checklist USJ sends the partner (it becomes `WalletCaps`)
1. **Account linking with consent** (an OAuth-like redirect or OTP) that returns an opaque `link_ref`. No names or phones reach USJ (Annex 3(3)).
2. **Eligibility and KYC status** (verified / pending / restricted / frozen) and an **adult or guardian-linked** flag.
3. **Balance read** for the linked wallet (or the dedicated wallet in W2), and **remaining limits** (balance headroom, monthly inflow headroom).
4. **Hold / earmark** of an amount with a reference, **partial release to a payee**, **release of the remainder**; or a **regulated escrow wallet** run by the partner. A hold should have **no expiry**, or an expiry we set.
5. **Standing mandate**: can the user pre-authorise carpool holds and transfers up to US$X a month without an OTP each time (Art. 25(7) OTP = e-signature)? [U]
6. **P2P transfer by opaque ID**, with the **payee-accept** behaviour (Art. 35 Third 8(c)): can a driver consent once to auto-accept carpool releases?
7. **Signed webhooks** (or polling) and a **daily statement** API for reconciliation.
8. **Sandbox credentials for USJ's STI** during the handover.
9. Fees: P2P (≤ 0.5% by law), top-up per channel, withdrawal; can USJ sponsor top-up fees?
10. Their **current BDL category under BD 13790** (post-July 2026) and the effect of **IC 777**.

### 2.4 International architecture references
| Model | How it works | What we copy |
|---|---|---|
| **BlaBlaCar** (FR/UK) | "the entire sum paid by the Passenger … is held in a blocked account managed by the Hyperwallet Payment Solution Provider"; BlaBlaCar "does not provide any payment processing service … and is never in possession of the Members' funds"; the driver gets "an exigible credit" after confirmation [V, via 08 and search] | The **provider-held blocked amount** between acceptance and confirmation; the 1 h complaint window (08 §5.4) |
| **Mangopay** (EU e-money institution) | Every user gets an e-wallet; funds can be "placed in escrow", divided, and kept for deferred payouts; "unlimited escrow" [V-s]. **PAYER vs OWNER** user categories with LIGHT/REGULAR KYC [V] | **Per-user wallets at the licensed issuer**, platform-instructed transfers, **KYC tiering by role** (passengers pay; drivers receive) |
| **Lemonway** (FR payment institution, ACPR no. 16568 since 2012) | "a pan-European payment institution" for marketplaces and crowdfunding; third-party payment accounts per user [V] | The same pattern: the platform is only a technical front-end |

**The pattern in one line:** *each user's money sits in their own account at the licensed issuer; the platform keeps a mirror ledger and sends instructions (hold, release, refund); the issuer does KYC, AML and safeguarding.* That is W1/W2.

---

## 3. Top-up rails and withdrawal

### 3.1 Top-up channels (in W1/W2 they are the partner's own; the app only links to them)
| Channel | Operator | Fee today | Currency | Speed | App UX | Notes |
|---|---|---|---|---|---|---|
| **Cash at an agent** | OMT locations; BOB Finance cashpoints (Suyool, 700–900+ points); Whish locations | OMT: **free** [V]; Suyool at BOB Finance: **free** [V]; Whish: cash in over the counter / ATM **free** [V] *[corrected in verification]* | USD or LBP | Real time (Art. 35 Third 8(d)) [V] | W1: the user deposits into their own wallet → the app sees the new balance. W2: the app shows a **deposit reference / QR** for the agent (if the partner supports it) [U] | Best for students without a card; agents are regulated (Art. 33: ≤ 1,200 per EPSP; cameras, Art. 17(8)) [V] |
| **Local debit/credit card** on the partner's hosted page | Whish "From a Local Card"; Suyool USD/LBP card; OMT "any local or international debit or credit cards" | Whish: **free**; Suyool: **3.5% (min US$1)**; OMT: [U] [V] | USD (fresh) mostly | Instant | The partner's page opens in the **system browser**; **no card data in our app** (PCI out of scope) | Suyool's US$1 minimum makes a US$20 top-up cost **5%** → suggest ≥ US$30 on Suyool cards [I] |
| **International card** | Whish | **3%** [V] | USD | Instant | Same | For foreign students and staff |
| **Own main wallet → carpool wallet** (W2 only) | Same issuer | Free (Whish-to-Whish, Suyool-to-Suyool) [V] | USD/LBP | Instant | "Alimenter depuis mon portefeuille Suyool" | Cross-issuer wallet funding needs BDL approval (Art. 35 First 1(d)) [V] → **one partner at a time** |
| **Salary** | Suyool/Whish payroll | Free for payroll users (Suyool) [V] | USD/LBP | Monthly | Nothing to build | Staff drivers paid through Suyool payroll already hold a funded wallet [I] |
| **US/CA bank** | Whish | Free [V] | USD | [U] | — | Niche |
| Payment link | Whish, OMT | Whish **3%** [V] | USD | Instant | A family member abroad pays a link | Optional |

### 3.2 USD fresh vs LBP
- Wallets hold **USD and LBP**, and the legal ceilings count both together [V].
- **FX inside a wallet** needs a contract with a bank or a Category A exchange institution **plus BDL approval** (Art. 35 Third 5) [V]. **The app never converts currency.**
- **MVP rule** [I]:
  - compute the ceiling in LBP from the official fuel table;
  - convert at the **admin-set reference rate** (08: 89,500 LBP/US$, with date and source);
  - **hold and release in USD** only, rounding down to US$0.05;
  - show LBP as an indicative second line.
- An **LBP-only wallet** can't pay a USD seat without FX. Show "Solde LBP non utilisable pour les trajets (v1)" [I]. An LBP ledger is a "full" item (§6).
- Worked amounts (08 §5.1, fuel 142,250 LBP/L on 25 Sep 2026 [V-s], 8 L/100 km, 4 in the car):
  - Kaslik → CST ≈ US$0.50 → **free** (under the US$1.00 minimum);
  - Beirut → Zahlé ≈ **US$1.55**;
  - Beirut → Tripoli ≈ **US$2.70** [I].
  - The per-car consumption rule in APP-CONCEPT changes these per vehicle.

### 3.3 Withdrawal for drivers
| Model | What "withdraw" means | Fee |
|---|---|---|
| **W1** | Nothing to build. Released funds are already in the driver's own licensed wallet; the driver spends them (partner's Visa card, QR) or cashes out at an agent | Whish USD cash-out **1%**; Suyool wallet withdrawal **1.5%**; Suyool local ATM 1.5% (min US$2); Suyool card use in Lebanon free [V] |
| **W2** | "Retirer vers mon portefeuille principal" (same issuer, free) or a cash-out code at an agent | As above, plus the in-issuer transfer (free [V]) |
| **Mock (demo)** | Request → re-authentication → `pending` → `completed` / `failed` (simulated) | Shown as "(fictif)" |

**Fee policy (update of 08 §5.1):**
- The seat itself moves free.
- The top-up fee is the user's own cost at their own wallet. It is not a USJ surcharge, so BD 13810 Art. 3 (08) does not arise, because USJ is not the merchant [I].
- **Optional "USJ sponsors top-up fees"** (reimburse the Suyool card fee) would reintroduce money flows from USJ. Leave it for USJ to decide (Q-W4).
- **Comparison for a US$1.55 seat:**
  - card per seat (hypothetical 2.5% + US$0.25): **≈ US$0.29 (19%)**;
  - wallet: **US$0.00** per seat, plus the top-up fee spread across rides: 0% via cash, a local card at Whish or salary, up to 3.5% via a Suyool card [V fees / I arithmetic].

---

## 4. Design

### 4.1 Principles
1. **The partner is the source of truth for money; our ledger is a mirror** that holds trip-level detail (who owes what for which booking). In Mock mode our ledger *is* the fictitious money.
2. **USJ never holds funds** and never receives partner personal data beyond an opaque reference and flags.
3. **Every movement is a balanced, append-only journal**, keyed by an idempotency key.
4. **Business logic reads capabilities, never provider names** (the same idea as 08 §5.8).
5. **The limits have three layers**: legal (read-only, sourced) ≥ provider (read from the API) ≥ product (admin, versioned). The effective limit is the minimum.
6. **The kill switch** (paid rides OFF) leaves a complete free app (08, D55).

### 4.2 `WalletProvider` interface (TypeScript, Edge Functions)
```ts
type Currency = 'USD' | 'LBP';
type Money = { minor: bigint; currency: Currency };          // integer minor units, never floats

interface WalletCaps {
  model: 'mock' | 'linked_wallet' | 'dedicated_wallet';      // W1 / W2 (§2.2)
  nativeHold: boolean;        // partner earmarks funds in the payer's wallet
  escrowWallet: boolean;      // partner runs a regulated escrow wallet under its own licence
  partialRelease: boolean;
  payeeMayReject: boolean;    // BD 13790 Art. 35 Third 8(c)
  standingMandate: boolean;   // holds/transfers without an OTP each time (§2.3 #5)
  balanceRead: 'api' | 'none';
  topUp: Array<'card_hosted' | 'own_wallet' | 'cash_agent' | 'payroll'>;
  withdraw: 'none_needed' | 'to_main_wallet' | 'cash_code';
  events: 'webhook' | 'poll';
  currencies: Currency[];
}
type KycStatus = 'not_linked' | 'pending' | 'verified' | 'restricted' | 'frozen' | 'dormant' | 'rejected';
type Eligibility = { kyc: KycStatus; age: 'adult' | 'guardian_linked' | 'minor' | 'unknown' };
type Limits = { maxBalance: Money; monthlyInflowRemaining: Money; perTxMax?: Money; asOf: Date };

interface WalletProvider {
  readonly id: 'mock' | 'suyool' | 'whish' | 'omt';
  readonly caps: WalletCaps;

  link(r: { userId: string; returnUrl: string; consentVersion: string; idem: string })
    : Promise<{ hostedUrl: string; linkRef: string }>;                  // consent at the partner, system browser
  unlink(linkRef: string): Promise<void>;
  kycStatus(linkRef: string): Promise<Eligibility>;
  balance(linkRef: string, c: Currency): Promise<{ available: Money; asOf: Date }>;   // not persisted in W1
  limits(linkRef: string): Promise<Limits>;

  topUp(r: { linkRef: string; amount: Money; channel: WalletCaps['topUp'][number]; returnUrl: string; idem: string })
    : Promise<{ topUpRef: string; status: 'pending' | 'completed' | 'failed'; hostedUrl?: string; cashReference?: string }>;

  hold(r: { payerRef: string; amount: Money; bookingRef: string; idem: string })
    : Promise<{ holdRef: string; status: 'held' | 'insufficient_funds' | 'over_limit' | 'not_eligible' | 'frozen' }>;
  release(r: { holdRef: string; payeeRef: string; amount: Money; idem: string })     // amount ≤ remaining hold
    : Promise<{ transferRef: string; status: 'completed' | 'awaiting_payee' | 'payee_rejected' | 'payee_over_limit' | 'payee_blocked_payer' }>;
  refund(r: { holdRef: string; amount?: Money; reason: string; idem: string })      // returns (part of) a hold to the payer
    : Promise<{ status: 'returned' }>;
  withdraw(r: { linkRef: string; amount: Money; idem: string })
    : Promise<{ withdrawRef: string; status: 'pending' | 'completed' | 'failed'; cashReference?: string }>;

  getOperation(ref: string): Promise<ProviderOp>;                         // source of truth when events are ambiguous
  verifyWebhook(rawBody: string, headers: Headers): Promise<ProviderEvent>;  // HMAC + timestamp (08 §4.3)
  statement(since: Date): AsyncIterable<ProviderOp>;                      // reconciliation (§4.6)
}
```
- `limits()` in the app layer = `min(LEGAL, provider.limits(), product settings)` (§4.7).
- **Adapters:** `MockWallet` (Tier 1, the only one built); `SuyoolWallet` / `WhishWallet` are written at go-live against the real API (16–24 h each during the handover, as 08 §6.4 estimated for card adapters) [I].

### 4.3 Double-entry, append-only ledger
**Accounts** (per currency; user accounts are liabilities of the issuer to the user, so they must stay ≥ 0):

| Account | Meaning |
|---|---|
| `user:{id}:available` | Spendable carpool money (Mock / W2), or the mirror of what the app knows is free (W1) |
| `user:{id}:held` | Sum of active holds where the user is the payer |
| `user:{id}:withdraw_pending` | Withdrawal requested, not yet confirmed |
| `user:{id}:receivable` | A driver's debt after a post-release admin reversal (nets against future releases) |
| `ext:{provider}:topup_clearing` | Money arriving from card, cash or wallet channels |
| `ext:{provider}:withdraw_clearing` | Money leaving to cash, card or the main wallet |
| `platform:suspense` | Partner statement items we cannot match yet |
| `platform:writeoff` | Admin-approved losses (e.g. an unrecoverable receivable), always with a reason |

**Journals** (signed amounts, each journal sums to 0; examples use a US$1.55 hold):

| Event | Entries |
|---|---|
| Top-up credited US$20 | `ext:topup_clearing −20` / `user:P:available +20` |
| **Hold at acceptance** | `user:P:available −1.55` / `user:P:held +1.55` |
| **Release on arrival** (final share US$1.25 after one more passenger joined: 5 in the car instead of 4) | `user:P:held −1.25` / `user:D:available +1.25`, then `user:P:held −0.30` / `user:P:available +0.30` |
| **Late cancel < 2 h (50%)** | `user:P:held −0.75` / `user:D:available +0.75` (50% rounded **down** to US$0.05), then `user:P:held −0.80` / `user:P:available +0.80` |
| **No-show, 100% after 24 h with no contest** | `user:P:held −1.55` / `user:D:available +1.55` |
| Driver cancels / early cancel / request withdrawn | `user:P:held −1.55` / `user:P:available +1.55` |
| Release rejected by payee (Art. 35 Third 8(c)) | No movement; the hold stays → `RELEASE_BLOCKED` → admin decides (refund or retry) |
| Withdrawal requested / confirmed / failed | `D:available −30` / `D:withdraw_pending +30` → `D:withdraw_pending −30` / `ext:withdraw_clearing +30`, or reversed |
| Admin reversal after release (a dispute won by the passenger) | `D:available −x` / `P:available +x`; if D is short: `D:receivable +x` (future releases net against it) |

**Tables (Supabase, schema `wallet`)** (the 08 §5.5 pattern, minus card tables):
```sql
wallet.accounts        (id bigserial pk, owner uuid null, kind text, currency char(3), unique(owner, kind, currency))
wallet.balances        (account_id pk references wallet.accounts, balance_minor bigint not null, version bigint not null,
                        check (kind_is_liability(account_id) = false or balance_minor >= 0))     -- no overdraft, ever
wallet.journals        (id bigserial pk, kind text, ref_type text, ref_id uuid, idem_key text unique not null,
                        actor uuid, reason text, created_at timestamptz default now())         -- APPEND-ONLY
wallet.entries         (id bigserial pk, journal_id bigint, account_id bigint, amount_minor bigint, currency char(3))
                        -- APPEND-ONLY; deferred constraint trigger: sum(amount_minor) per journal = 0
wallet.holds           (id uuid pk, booking_occurrence_id uuid, payer uuid, payee uuid, currency char(3),
                        held_minor bigint, released_minor bigint default 0, returned_minor bigint default 0,
                        status text, arrived_at timestamptz, contest_until timestamptz, provider text, provider_hold_ref text,
                        check (released_minor + returned_minor <= held_minor))
                        -- unique (booking_occurrence_id) where status not in ('RELEASED','RETURNED','SPLIT')
wallet.operations      (id uuid pk, user_id uuid, kind text /*topup|withdraw*/, channel text, amount_minor bigint, currency char(3),
                        status text, provider_ref text, idem_key text unique, created_at, updated_at)
wallet.links           (user_id pk, provider text, link_ref text, kyc_status text, age_flag text, consent_version text,
                        linked_at timestamptz, checked_at timestamptz)        -- no name, no phone, no DOB
wallet.settings        (version int pk, effective_from timestamptz, body jsonb, created_by uuid, reason text) -- APPEND-ONLY
wallet.provider_inbox  (id bigserial, provider text, event_id text, signature_ok bool, payload jsonb,
                        processed_at timestamptz, unique(provider, event_id))
wallet.recon_runs / wallet.recon_exceptions
```
- **Enforcement:** `REVOKE UPDATE, DELETE` on `journals`, `entries`, `settings` and `provider_inbox`, plus a trigger that raises on any attempt.
- Clients have **no DML** on `wallet.*`. They read `my_wallet` / `my_wallet_history` views; every change goes through `SECURITY DEFINER` RPCs.
- Admin actions go through audited RPCs with a mandatory reason (08 §4.5).

### 4.4 Hold lifecycle (one hold per booking occurrence)
```
 request (paid seat ≥ US$1.00)
   │ precheck: linked + eligible + available ≥ share + limits OK   ── fail ──▶ "Recharger mon portefeuille" (seat not requested)
   ▼
 driver accepts ──hold (idempotent)──▶ HELD ─────────────── arrival signal ──────────────▶ ARRIVED ──contest window──▶ RELEASED
   │ insufficient/limit/frozen                │  │  │                                     (default 60 min)          (final share → driver,
   ▼                                          │  │  │                                       │ passenger confirms        remainder → passenger)
 acceptance refused, both notified            │  │  │                                       │ = immediate release          │ payee rejects / over limit
                                              │  │  │                                       └ contest ──▶ DISPUTED         ▼
                                              │  │  │                                                     │ admin ──▶ RELEASE_BLOCKED ─ admin ─▶ RETURNED | retry
                                              │  │  │                                                     ▼
                                              │  │  │                                         RELEASED | RETURNED | SPLIT
                                              │  │  ├─ passenger cancels ≥ 2 h / driver cancels / request withdrawn / admin bulk ─▶ RETURNED
                                              │  │  ├─ passenger cancels < 2 h ─▶ SPLIT (50% → driver now; rest → passenger)
                                              │  └─ driver marks no-show at ≥ T+15 min ─▶ NO_SHOW_PENDING (24 h) ── no contest ─▶ RELEASED (100%)
                                              │                                                           └ contest ─▶ DISPUTED
                                              └─ no signal by scheduled arrival + 2 h, no report ─▶ ARRIVED (auto)
```
**Arrival signals** (APP-CONCEPT §3 step 7):
1. The driver taps **"Arrivé"**.
2. **Live location** (only when sharing is on, opt-in) sees the driver **within 150 m of the drop-off at < 5 km/h for 60 s** (the stop rule in 09 §3.4) [I]. *[corrected in verification]* Use the rule in 12 §1.3 instead: 60 s inside 150 m **and** at most 40 m net movement **and** speed ≤ 5 km/h when the platform reports a valid speed, with fix accuracy ≤ 50 m. 12 also found that with 09's Android `distanceInterval: 25` a stopped car gets no fixes, so the 60 s dwell could never complete; 12 sets it to 0 [V, 12 §1.3].
3. The passenger taps **"Bien arrivé ✓"**, which releases at once.
4. **Auto-arrival** at scheduled arrival + 2 h if nothing else happened and no report is open (08 §5.4). *[corrected in verification]* 12 §2.1 gives an auto-closed trip, and any arrival with a red flag, a **24 h** contest window (T2), not the 60 min of a normal arrival. Follow 12, because a trip nobody confirmed is the weakest evidence.

Only the server decides. The GPS rule is evidence, not proof (09 T10: spoofing is possible), which is why the contest window exists.

**Rules:**
- **Dynamic share** (08 §5.1): hold at the occupants known at acceptance; **release ≤ hold** at the final occupants; the remainder goes back automatically. A final share below US$1.00 → `RETURNED`.
- **Recurring trips:** each occurrence has its own hold. Occurrences more than **7 days** ahead are held by a **rolling job at T−7 d**. If the balance is insufficient then, push "Recharge avant jeudi pour garder ta place". Still unfunded at **T−12 h** → the seat is released with no reliability penalty. This is the only scheduler left, much simpler than 08's (no expiry, no decline codes, no 3DS) [I].
- **Instant booking:** the hold happens at booking (the same RPC).
- **Admin bulk cancel** (security closure, 07 R9) → `RETURNED`, no penalties.
- **Transitions:** only those in `wallet.hold_transitions(from, to, trigger)`, applied under `SELECT … FOR UPDATE` in one `SECURITY DEFINER` function (the same pattern as 08 §5.2).

### 4.5 Idempotency and concurrency
- **Incoming:** `accept_booking(booking_id, client_request_id)`, `request_topup(…, client_request_id)` and `request_withdrawal(…, client_request_id)` store the key in `idempotency_keys` (≥ 24 h). A double tap gives **one** hold (08 §4.3).
- **Natural uniqueness:** one active hold per `booking_occurrence_id`; one release journal per `(hold_id, 'release')`; one split per `(hold_id, 'late_cancel')`.
- **Outgoing:** every provider call carries `sha256(op ‖ entity_id ‖ seq)`. On a timeout, **retry with the same key**, then `getOperation()`.
- **Double-spend:** `hold()` locks the payer's `available` and `held` balance rows (`FOR UPDATE`, in account-id order to avoid deadlocks), checks `available ≥ amount`, posts the journal, and commits. A pgTAP test runs two concurrent holds against a US$2 balance for two US$1.55 seats and expects exactly one to succeed.
- **Webhooks:** HMAC over the raw body plus a 5-minute timestamp tolerance, dedupe on `(provider, event_id)`, monotonic state, 2xx fast, pgmq worker (08 §4.3/§5.6 unchanged).

### 4.6 Reconciliation with the partner
- **Nightly** `statement(since)` → match on `provider_ref`, amount and currency → `recon_exceptions`:
  - `missing_in_ledger`, `missing_at_provider`, `amount_mismatch`;
  - `stuck`: top-up pending > 30 min, withdrawal pending > 2 business days, release `awaiting_payee` > 24 h, hold with no provider ref > 10 min.
- **Balance drift** (W2): for each user, our `available + held` vs the partner's balance of the dedicated wallet. **W1:** our `held` vs the partner's list of active holds (our `available` is not authoritative).
- **Daily invariants:** Σ entries = 0; no liability account < 0; for each hold, `released + returned ≤ held`; Σ active holds per payer = `user:P:held`.
- **Console "Rapprochement"** page (green or red). Acknowledging an exception is audited. **Lean:** invariants plus the statement diff for the Mock partner; the exceptions UI is "full".

### 4.7 Limits enforcement (admin-configurable, versioned)
| Layer | Limit | Default | Checked at |
|---|---|---|---|
| **Legal** (read-only, each with its article and URL) | Balance ≤ US$3,000; inflow ≤ US$10,000/month, non-revolving | Art. 35 First [V] | Mock: top-up, release (payee side). W1/W2: enforced by the partner and mirrored |
| **Provider** | `limits()` result | from the API | Before every top-up, hold and release |
| **Product** (proposal; the student and USJ confirm, Q-S) | Max top-up balance (top-ups refused above it; received funds may exceed it) | **US$150** (about a month of daily Tripoli ↔ campus shares at US$2.70 × 2 × 22 ≈ US$119) [I] | Top-up |
| | Top-up min / max per operation; per month | US$5 / US$100; US$300 a month | Top-up |
| | Driver received per month (review flag; hard cap) | Flag at US$150, hard cap US$400 | Release |
| | Paid trips per driver per day | 2 (08) | Accept |
| | Same pair, paid, with no other passenger | > 8 a month → flag | Release |
| | New-driver release delay | First 3 paid trips: release at contest end + 24 h | Release |
| | Withdrawal min; per day | US$5; US$150 a day | Withdraw |
| | Contest windows | Arrival: 60 min (demo: 2 min); no-show: 24 h. *[corrected in verification]* 12 §2.1 adds 24 h for auto-closed or red-flag arrivals and uses a 1 min demo window; align the two files before building | State machine |
- **Settings are a versioned `wallet.settings` row** (the console editor writes a new version with a reason; old versions are kept). Rules read the version in force at the time of the booking.
- **Over-limit paths:** a top-up that would exceed a cap is capped or refused with "Plafond atteint" plus the reason. A release that would push the driver over the *legal* balance (Mock) goes to `RELEASE_BLOCKED` and the driver is asked to withdraw. In partner mode, `payee_over_limit` does the same.

### 4.8 Minors (design)
- **Eligibility comes from the partner** (`kycStatus().age`); USJ never collects a date of birth for the wallet.
- `minor` → the wallet cannot be linked. Paid seats are hidden behind "Réservé aux 18+ ou comptes liés à un tuteur"; **free rides work normally**.
- `guardian_linked` → allowed. Holds and releases are as normal; the guardian monitors at the partner (Whish FAQ) [V].
- **Drivers must be adults** (a driving licence is required) → a `minor` flag blocks publishing *paid* trips [I].
- Mock scenarios: `adult`, `guardian_linked`, `minor`.

### 4.9 Fraud and abuse
| Threat | Mitigation |
|---|---|
| **Collusive fake trips to move money** (A tops up, "rides" with B, B cashes out) | Both are **named, SSO-verified USJ members**. The amount is **server-computed** from the OSRM route and the car model (no free pricing). A paid trip must touch a USJ campus or event. Caps: 2 paid trips/day/driver, US$400/month hard cap. **Pair-frequency flag.** **New-driver release delay.** Contest window. The maximum throughput of a colluding pair is about US$10/day, which is useless for laundering compared with a plain wallet P2P that is free and capped only at US$10,000/month [I]. **AML monitoring and SIC reporting are the partner's legal duty** (Art. 35 Third 2) [V] |
| Stolen card used to top up | The card is entered on the **partner's** page; chargeback risk sits with the partner. Mock: a "top-up clearing" scenario where funds are usable only after `completed` |
| Self-dealing with two accounts | One SSO identity = one wallet link; one partner wallet per phone and ID (the partner's KYC) [V: Art. 35 Third 8(a)] *[corrected in verification: Art. 35 Third 8(a) only links each wallet to a phone number registered in the user's name [V]; "one wallet per person" is the partner's KYC policy, not a rule in the text [I]. Enforce one link per SSO identity on our side]* |
| Driver fakes "Arrivé" | The passenger's contest window, the GPS evidence when shared, the report → `DISPUTED`; repeat → reliability hit and suspension |
| Passenger contests every ride | Contest rate per user on the console; above a threshold → admin review; frivolous contests lower reliability |
| Insider (admin) abuse | Manual adjustments only through an RPC with a reason and an audit row; the daily total of adjustments on the dashboard; **full:** 4-eyes above US$20 |
| Race / double-spend | Row locks plus the no-overdraft CHECK (§4.5), proven by a test |
| Replayed or forged partner events | Signature, timestamp, event-ID dedupe (08) |
| Account takeover → withdrawal | SSO session plus **step-up** (re-authentication) for withdrawals; the partner's own OTP where its flow asks for one. *[corrected in verification]* Art. 25(7) says an OTP *serves as* the e-signature; it does not require an OTP for every debit [V text / I reading] |

### 4.10 What the STI security review will ask (and our answers)
| Question | Answer |
|---|---|
| Where is the money, and who is licensed? | At [partner], a BDL-licensed e-money issuer. USJ never holds funds (BD 13790 Art. 35; Art. 1(10), 44(3)) |
| What personal data does the partner send us? | An opaque `link_ref`, KYC and age flags, limits and a live balance. No name, phone, DOB or ID (Annex 3(3)) |
| Card data? | None in the app or on USJ servers; the partner's page opens in the system browser |
| Can a client move money? | No. There is no DML on `wallet.*` and every movement is a `SECURITY DEFINER` RPC with state checks; RLS and BFLA tests (08 §5.5 pattern) |
| Can the ledger be edited? | No. Append-only: REVOKE plus triggers; reversals are new journals |
| Double taps, retries, duplicate webhooks? | Idempotency keys, unique constraints, event dedupe, monotonic states (§4.5) |
| Negative balances or overspending? | A CHECK constraint plus row locks; a concurrent-hold test |
| Webhook authenticity? | HMAC over the raw body, a 5-minute tolerance, secrets in the vault, `--no-verify-jwt` justified (08 §4.3) |
| Secrets? | Only in Edge Function secrets or STI's vault, never `EXPO_PUBLIC_*`; gitleaks in CI |
| Reconciliation and incidents? | A nightly statement diff plus invariants. Kill switch (paid rides off; active holds returned by an admin bulk action). Runbook |
| Logs? | No balances, `link_ref` or tokens in logs; a redaction rule; no coordinates (09 §3.5) |
| Data location and retention? | Self-hosted at USJ in Lebanon (G6). Ledger retention [U]: ask USJ finance (the partner keeps AML records ≥ 5 years, Annex 6) |
| Minors? | Partner eligibility flag → free rides only (§4.8) |
| Pentest scope? | Wallet RPCs, webhook endpoint, console admin actions, IDOR on `my_wallet_history` |

### 4.11 MockWallet and "MODE TEST" (demo)
- **The Mock partner runs as a separate service on the student's ~US$5–10 server** (Caddy), with its own hosted pages, as 08 did for MockPay. Supabase Edge Functions can't serve HTML without a custom domain (08 §6.2) [V].
- **Hosted pages have no card field at all.** They show scenario buttons:

  | Page | Scenarios |
  |---|---|
  | Link / KYC | `adult verified` · `guardian-linked` · `minor` · `pending → verified in 30 s` · `rejected` |
  | Top-up (card) | `success` · `declined` · `pending then completed` · `limit exceeded` |
  | Top-up (cash) | Shows a fictitious reference "MOCK-4821"; the console's "Simuler dépôt agent" marks it paid |
  | Release | `completed` · `payee rejects` · `payee over limit` |
  | Withdrawal | `completed` · `failed` |
  | Chaos (console, full) | Duplicate, late and out-of-order events; timeout then late success |
- **Seed:** each fictitious user starts with "Crédit test : 20,00 $ (fictif)".
- **Banner** "MODE TEST — argent fictif / TEST MODE — fictitious money / وضع تجريبي — أموال وهمية":
  - persistent on every wallet screen and in the console;
  - watermark on justificatifs;
  - every amount suffixed "(fictif)".
- **Guard:** a production build refuses `provider=mock` unless `WALLET_ALLOW_MOCK=true`, and the mock refuses any non-test user.
- **Jury demo (about 3 min, replacing 08 §6.3 scenes S3/S8/S11/S13):**
  1. The driver publishes Beirut → Zahlé; "Comment c'est calculé ?" shows km × the car's L/100 km × the fuel price ÷ occupants.
  2. The passenger's balance is US$0 → "Recharger" → the Mock page (no card field) → +US$20 appears through the webhook.
  3. The request is sent and the driver accepts → "Réservé : 1,55 $" (available 18.45 / held 1.55). A double tap on "Accepter" still gives one hold.
  4. A 2nd passenger joins → the first passenger's share drops.
  5. A simulated route (Android emulator route playback or `adb emu geo fix`; *[corrected in verification]* `xcrun simctl location` needs a Mac with Xcode, so it only applies to the cloud-simulator iOS videos, not the live Windows demo) → arrival is detected → a 2-minute contest countdown → **released to the driver**. The console ledger balances.
  6. Another passenger's late cancel → 50/50 split visible.
  7. A forged partner webhook from the terminal is rejected and audited.
  8. Kill switch → free-only mode.

---

## 5. Pitch: presenting the legal dependency honestly and positively

**One-line message (FR):** « Le portefeuille est prêt et testé. L'argent, lui, restera chez un établissement agréé par la BDL, jamais chez l'USJ. »
(EN: "The wallet is built and tested. The money itself will stay with a BDL-licensed institution, never with USJ.")

**Slide structure (one slide plus one backup):**
1. **Three columns: who does what.**
   - **App** (instructions, rules, ledger, disputes);
   - **Licensed partner** (holds the money, KYC, AML, 100% safeguarding by law, BD 13790 Art. 35);
   - **USJ** (chooses the partner, gives the legal opinion, never touches the money).
2. **Why a wallet:** a US$1.55 seat → **0 $ de frais par trajet** (wallet-to-wallet transfers are free, and the law caps them at 0.5%). No card hold that expires. Cash top-up at OMT locations or 700+ BOB Finance cashpoints for students without a card.
3. **Built for BDL 13790:** balance ≤ US$3,000, KYC by the partner, minors via a guardian only, local hosting, no USJ pooled account. Cite the articles in small type.
4. **Go-live in three gates, each with an owner:**
   - (1) USJ legal opinion (BD 13790, Law 243 "participation aux frais");
   - (2) a partner contract with the capability list (§2.3). **Suggest Suyool, USJ's partner since 1 Oct 2025**;
   - (3) STI security validation.
   - **Until then, "mode gratuit" is a complete app** (kill switch).
5. **Live demo** in "MODE TEST" (§4.11).

**Words to use:**
- "participation aux frais", "portefeuille chez [partenaire agréé]", "montant réservé", "versé au conducteur à l'arrivée".
- **Avoid** "portefeuille USJ", "crédits USJ", "jetons / tokens", "gagner", "tarif / prix / course / أجرة" (08 §2.3; Art. 29(1) no deposit marketing).

**Q&A bank:**
| Question | Answer |
|---|---|
| "Why not cash?" | APP-CONCEPT removed cash. Cash can't be held or refunded fairly, and it makes late-cancel fees unenforceable |
| "Why not just Whish transfers between members?" | There is no hold, so a no-show costs the driver, and a transfer by phone number **exposes phone numbers**, which the brief forbids |
| "Is this legal today?" | Holding money is legal only for a licensed issuer, which is why the partner holds it. What we need from USJ is a legal opinion and a contract, not a new licence |
| "What if the partner says no?" | The interface already fits Whish, OMT or MyMonty; one adapter is 16–24 h. Meanwhile the app runs free |
| "What if BDL changes the rules (IC 777)?" | The limits are data (versioned settings) and the rules are capability flags, so there is nothing to rewrite |
| "Minors?" | Free rides always; paid seats with a guardian-linked wallet (Whish offers these) |
| "Who is liable if money goes missing?" | The partner, which is licensed, insured (Art. 28) and safeguarded (Art. 35 Second). Our ledger proves every movement |

**Framing rule:** present the dependency as **a design choice that protects USJ**, not as a gap. An STI jury reads "we deliberately don't hold money" as maturity (APP-CONCEPT §5).

---

## 6. Effort estimate vs the card-hold design

**Baseline:** 08 §7.2 lean = **42 h**; PLAN re-based it as PAY-1…PAY-15 = **41.0 h** (backlog). 08's verification already called 42 h optimistic; these figures inherit that [I].

### 6.1 What is removed and what is added (gross)
| Removed (card-hold only) | h | Added (wallet) | h |
|---|---|---|---|
| Card-hold timing: CIT/MIT windows, **T−72 h deferred auth** with T−48/−24 h retries, T−12 h release, **hold sweeper**, "expire dans 10 min" scenario | −4.0 | **Wallet core:** accounts, balances, available/held, row locks, no-overdraft checks | +3.0 |
| Authorize/capture/void event mapping and provider **webhooks for holds** (replaced by internal hold/release) | −1.5 | **Top-up flow:** Mock hosted page scenarios, cash-agent reference, pending → credited, webhook mapping, mobile sheet (reuses the MockPay page shell) | +3.5 |
| Card specifics: fingerprint, stored-credential consent, decline codes | −1.0 | **Withdrawal:** request, step-up, pending → paid/failed, mobile sheet | +2.5 |
| **Add-card flow** (system browser, deep link, "Visa •••• 4242") | −2.0 | **Limits engine:** 3 layers, versioned settings, 4 checkpoints, over-limit and payee-reject paths | +3.0 |
| PCI SAQ A write-up shrinks | −0.5 | **Link/KYC status + minors gate** | +1.5 |
| | | **Wallet screens and ledger views:** balance/held card, history, low-balance prompt at booking, limits screen | +2.0 |
| | | **Console:** per-user ledger explorer, limits editor, manual adjustment with reason | +1.5 |
| | | Reconciliation against the Mock partner statement (was cut N11) | +1.0 |
| | | Tests delta: concurrent-hold race, top-up webhooks, Maestro top-up → book → arrive → release | +0.5 (the rest sits inside each task) |
| | | Docs: wallet legal annex, partner checklist, STI Q&A | +0.5 |
| **Total removed** | **−9.0** | **Total added** | **+19.0** |

**42 − 9 + 19 = 52 h lean wallet** (+10 h, +24% vs 08 lean; +11 h vs PLAN's 41.0 h). *[clarified in verification]* From PLAN's 41.0 h the gross method gives 51 h; the per-task table (§6.2) gives 52.0 h. Plan with the per-task figure (52 h), which is the one the backlog uses.

### 6.2 Per PLAN task (for rebalancing `plan/backlog.md`)
| Task | Card-hold (PLAN) | Wallet | Δ | Change |
|---|---|---|---|---|
| PAY-1 Provider interface + mock | 1.5 | 2.5 | +1.0 | `WalletProvider` (link, kycStatus, balance, limits, topUp, hold, release, refund, withdraw, statement) |
| PAY-2 State-machine rail (G-Pay) | 3.5 | 4.5 | +1.0 | The ledger core moves into the rail (the balance needs it from day 1); G-Pay = hold → partial release → return |
| PAY-3 Fuel-share ceiling | 1.5 | 1.5 | 0 | Unchanged by the wallet |
| PAY-4 Mock hosted page | 2.0 | 2.5 | +0.5 | Link/KYC page + top-up page (card and cash); no payment-method records |
| PAY-5 Methods screen + MODE TEST | 2.5 | 4.0 | +1.5 | Wallet screen (balance, held, history), top-up sheet, link status |
| PAY-6 Hold on acceptance | 5.0 | 3.0 | −2.0 | No deferred auth or expiry; insufficient-balance path; rolling T−7 d holds for recurring trips |
| PAY-7 Webhooks, queue, idempotency | 4.0 | 4.0 | 0 | Same machinery, new event types |
| PAY-8 Capture after trip + ledger | 4.5 | 3.5 | −1.0 | Release on arrival signals + contest window + dynamic share |
| PAY-9 Cancellation / no-show | 3.0 | 2.5 | −0.5 | Internal moves, no partial captures |
| PAY-10 Payouts | 0.5 | 2.5 | +2.0 | Driver withdrawal + payee-reject / over-limit paths |
| PAY-11 Payment states in the app | 4.5 | 5.0 | +0.5 | Low-balance at booking, withdrawal sheet, limits screen |
| PAY-12 Invariants, caps, kill switch | 1.0 | 3.5 | +2.5 | Limits engine (3 layers), pair-frequency flag, new-driver delay |
| PAY-13 Console | 4.0 | 5.5 | +1.5 | Ledger explorer, limits editor, manual adjustment |
| PAY-14 Integration tests | 1.5 | 2.5 | +1.0 | Race test; Maestro top-up → release |
| PAY-15 Docs | 2.0 | 2.5 | +0.5 | Legal annex (this file), partner checklist, STI Q&A; smaller PCI section |
| **PAY-16 (new)** Reconciliation vs the Mock statement | — | 1.0 | +1.0 | §4.6 lean |
| **PAY-17 (new)** Link/KYC + minors gate | — | 1.5 | +1.5 | §4.8 |
| **Total** | **41.0** | **52.0** | **+11.0** | |

**Minimum cut (≈ 48.5 h):** drop PAY-16 (−1.0); make withdrawal mock-instant (−1.0); edit limits as one JSON form (−0.5); hold every occurrence at acceptance and skip rolling holds (−0.5); keep the pair-frequency flag as a SQL view only (−0.5).
**Full (≈ 63 h):** add the chaos toggle (1.5), reconciliation-exceptions page (1.0), monthly relevé (0.5), 4-eyes adjustments (1.0), driver "accept incoming releases" UX (1.0), a second LBP ledger (2.0), Maestro late-cancel/no-show flows (1.0), and a partner-shaped adapter stub (3.0).

**PLAN impact:**
- D48 changes: "no in-app balance" becomes "no *USJ-held* balance; balances only via `WalletProvider`".
- The `CLAUDE.md` payment rules change accordingly.
- The G-Pay and G9 definitions change: hold from the balance, no deferred auth.
- Demo scenes S3/S8/S11/S13 are renamed (hold, release, return, split).
- The **+11 h** must come from the PLAN slack or the N-cut list. APP-CONCEPT §5 already says scope grows.

---

## 7. Risks
| # | Risk | L / I | Mitigation |
|---|---|---|---|
| W-R1 | **No partner offers holds/escrow** (checklist items 4–6) | M / H | Capability flags → "pay on arrival" fallback; kill switch; the demo still shows the full domain |
| W-R2 | **The partner can't share balances with USJ** (Annex 3(3)) | M / M | W2 (the partner is USJ's processor with explicit consent) or a client-side balance read; the app works from holds alone |
| W-R3 | **IC 777 changes ceilings, KYC or categories** | M / M | Limits are versioned data; re-read in the week of 11 Jan 2027 |
| W-R4 | **Students without a partner wallet won't onboard** (heavy KYC form, Annex 7) | M / H | Target Suyool (USJ agreement; staff on Suyool payroll). *[corrected in verification]* Student uptake is [U], and Suyool is Lebanese citizens only, so non-Lebanese members get free rides unless Whish is the partner; cash top-up; free rides need nothing |
| W-R5 | **Traffic Law 243: compulsory in-app payment looks like a "tariff"** | M / H | 08 §2.3 mitigations (computed ceiling, zero commission, campus-only paid trips, wording, kill switch, legal opinion) |
| W-R6 | **Standing mandate not allowed** → an OTP for every hold | M / M *[corrected in verification: H / M]* | The OTP happens at acceptance *notification* time; or hold only on instant booking and ask the passenger to confirm within 12 h. *[corrected in verification]* Likelihood raised because licensees must document per-operation verification (BD 13790 Annex 2 III(1)) [V]. The same clause lists Face ID, so the confirmation can be one biometric tap in the partner app [I] |
| W-R7 | Scope +11 h overruns Tier 1 | H / H | Minimum cut (48.5 h); strict gating at G-Pay |
| W-R8 | Jury confuses "wallet" with USJ holding money | M / M | The three-column slide; "argent fictif" banner; the word "partenaire agréé" on every wallet screen |
| W-R9 | A partner freezes a user (AML) mid-trip | L / M | `frozen` state → hold kept or returned per the partner's answer; neutral copy (no tipping-off) |

---

## 8. Questions

### For USJ (merge into `../questions-for-el-bitar.md`; the short e-mail's item 4 already covers the principle)
- **Q-W1:** Would USJ ask **Suyool** (its partner under the 1 Oct 2025 agreement) or another licensed wallet whether it can host the carpool balances with the capability list in §2.3? *[added in verification]* Ask as well whether Suyool can open wallets for non-Lebanese members, since its T&C limit wallets to Lebanese citizens; if it cannot, Whish is the better single partner.
- **Q-W2 (legal):** Can the legal service confirm that the app operator only *instructs* a licensed issuer (W1/W2) and never holds funds? And that no closed-loop exemption applies in Lebanon (§1.8)?
- **Q-W3:** Minors: free rides only, or paid seats through guardian-linked wallets?
- **Q-W4 (finance):** Should USJ sponsor top-up fees (e.g. Suyool's 3.5% card fee), or leave them to members?
- **Q-W5:** How long must USJ keep the carpool ledger (tax, audit)?

### For the partner (USJ sends it; the student contacts no provider)
- The §2.3 checklist (items 1–10), especially **holds/escrow, standing mandate, payee auto-accept, what data may be shared under Annex 3, the BD 13790 category and IC 777**.

### For the student (proposed defaults in brackets)
- **S-W1:** Product caps: top-up ceiling [US$150], top-up min/max [US$5 / US$100], monthly [US$300], driver received [flag US$150 / cap US$400].
- **S-W2:** Arrival contest window [60 min; 2 min in the demo]. *[added in verification]* 12 §2.1 proposes 60 min for a normal arrival and 24 h for an auto-closed or red-flag one (demo 1 min / 3 min); decide once for both files.
- **S-W3:** New-driver release delay [first 3 paid trips +24 h].
- **S-W4:** Recurring trips: rolling hold [T−7 d, seat released at T−12 h if unfunded] or hold everything at acceptance?
- **S-W5:** Target model to present: **W1 linked wallet** [recommended] or **W2 dedicated carpool wallet**?
- **S-W6:** Fallback if no partner offers holds: **pay on arrival** or **free-only** [free-only, since APP-CONCEPT requires the hold]?
- **S-W7:** Build scope: **lean 52 h** or **minimum 48.5 h**?

---

## 9. Sources (all read 2026-09-26)

**BDL and Lebanese law (primary PDFs, text-extracted)**
- BD 13790, Electronic Payment Services Providers (Basic Circular No. 1 to EPSPs; header notes IC 777 of 21 Sep 2026 not included): https://www.bdl.gov.lb/CB%20Com/Laws%20And%20Regulations/Basic%20Circulars/Decision_13790_EN%C2%A711334_3.pdf. Articles used: 1(5)(8)(10)(11), 2, 3, 4, 17(3)(6)(9), 25(7), 26, 27, 28, 29, 33, 35, 36, 38, 39, 40–42, 44, Annexes 3, 6, 7.
- Basic Circular 69 as consolidated after ID 13791 (Intermediate Circular 750), Art. 1, 3, 4, 6, 8, 11: https://www.bdl.gov.lb/CB%20Com/Laws%20And%20Regulations/Basic%20Circulars/Decision_7548_EN%C2%A782_3.pdf
- BDL list of Electronic Payment Services Providers (PDF created 23 Jan 2026): https://www.bdl.gov.lb/CB%20Com/Laws%20And%20Regulations/Institutions%20supervised%20by%20BDL/Electronic%20Payment%20Services%20Providers_en%C2%A73_39.pdf
- Law 81/2018 (English, Official Gazette translation), definitions, Art. 41, 61: https://smex.org/wp-content/uploads/2018/10/E-transaction-law-Lebanon-Official-Gazette-English.pdf
- IC 735 / Decision 13718 of 23 May 2025 (secondary): https://blog.blominvestbank.com/53239/bdl-issues-intermediate-circular-735-regarding-operations-of-e-wallets-providers/
- BD 13790 overview (secondary, MTV, 30 Jan 2026): https://www.mtv.com.lb/news/1648794
- IC 777 searches (no text found): BDL intermediate-circular pages return 403, e.g. https://bdl.gov.lb/intermediatecirc_detail.php?id=11792&langid=EN *[clarified in verification: the search index titles that ID "Intermediate Circular 768", so it is an example of a blocked page, not IC 777]*

**Lebanese wallet providers**
- Whish fees and balance limits: https://www.whish.money/fees-commissions · FAQ (guardian-linked under-18 accounts, top-up and cash-out methods): https://www.whish.money/faq · Terms (licence 19/21/22, limits by verification, age clauses): https://www.whish.money/terms-conditions · Corporate (collection, payroll, checkout): https://www.whish.money/corporate-solutions
- Suyool fees and limits: https://www.suyool.com/personal-fees · T&C (e-money institution, 18+, levels 1–4, segregated accounts): https://suyool.com/terms_and_conditions · USJ employees page: https://suyool.com/usj · Help center: https://helpcenter.suyool.com/category/13/20/what-can-i-do-with-suyool · Checkout plugin: https://wordpress.com/plugins/suyool-payment
- **USJ × Suyool collaboration agreement (1 Oct 2025, announced 11 Nov 2025):** https://www.usj.edu.lb/news.php?id=17255
- OMT Pay: https://www.omt.com.lb/en/omt-pay · cash-out campaign and USD 3,000 transfer limit: https://www.omt.com.lb/en/news/zero-fees-on-cash-outs-from-omt-pay-continues · Mambu case study (business wallets, API-first; secondary): https://mambu.com/en/customer/online-money-transfer
- BOB Finance (licence 19/16/17): https://www.bob-finance.com/Inside/FAQ
- MyMonty limits: https://www.mymonty.com.lb/limits · licence reference (search snippet): https://mymonty.com.lb/
- CashUnited WeePay (secondary): https://today.lorientlejour.com/article/1333051/cashunited-launches-digital-wallet-app-weepay.html

**International references**
- EBA Guidelines on the limited network exclusion under PSD2 (EBA/GL/2022/02, final report; GL 1.3, 2.1, 2.7, 3.1): https://eba.europa.eu/sites/default/files/document_library/Publications/Guidelines/2022/EBA-GL-2022-02%20GL%20on%20limited%20network%20exclusions/1027516/Final%20report%20on%20draft%20Guidelines%20on%20the%20limited%20network%20exclusion%20under%20PSD2.pdf
- Mangopay user categories (PAYER/OWNER/PLATFORM, LIGHT/REGULAR KYC): https://docs.mangopay.com/guides/users/categories · escrow (secondary): https://www.sharetribe.com/academy/marketplace-payments/mangopay-overview/ · e-wallet product: https://mangopay.com/products/e-wallet
- Lemonway (ACPR no. 16568): https://www.lemonway.com/en/about-lemonway
- BlaBlaCar terms (blocked account at the Hyperwallet provider; never in possession of funds), as verified in 08: https://legal.blablacar.com/en-gb/terms-and-conditions/ · https://blog.blablacar.co.uk/about-us/terms-and-conditions

**Not reachable in usable form:** IC 777 (no source found; BDL HTML 403) · L'Orient Today wallet articles (403) · the EUR-Lex EMD2 text (empty 202) · a public Whish Collect technical specification (404) · OMT and BOB Finance wallet limit pages (not published).

---

## Verification (adversarial fact-check)

*Sat 26 Sep 2026, second pass (a re-run). The first pass earlier the same day made six inline fixes, and all six are kept. This pass re-checked them and tried again to refute the 15 claims that matter most. Read-only: nothing was signed up for, logged into, submitted or sent. BD 13790, the consolidated Basic Circular 69 (ID 13791), the BDL EPSP list, Law 81/2018 and the EBA limited-network guidelines were downloaded again from the URLs in §9 and text-extracted with `pdftotext`. Every provider page was fetched again. Cross-file checks used `11-pricing-data.md`, `12-arrival-detection.md` and `../plan/backlog.md`. A claim that no primary source could settle is marked "unverifiable".*

**Verdict: the legal core stands. The design needs four fixes, and three gaps are now filled.**
- **The legal core checks out word for word against the primary PDFs:**
  - the e-money definition, and no closed-loop carve-out;
  - who may issue e-money, and the suspended licences;
  - the US$3,000 / US$10,000 / US$30,000 / US$50,000 ceilings;
  - the 0.5% P2P cap, the Category D ban and payee reject/block;
  - Annex 3 and the minors rule.
- **The first pass's six fixes survive:**
  - Suyool is for Lebanese citizens only. Its App Store listing now also says "Lebanese ID and a Lebanese phone number" [V-s].
  - Whish cash-in is free.
  - The Art. 25(7) OTP wording, the "already onboarded" overstatement, conditional hold expiry, and `simctl` needing a Mac.
- **This pass found four claims wrong, overstated or outdated**, all fixed inline:
  1. The arrival rule and the auto-arrival window contradict `12-arrival-detection.md`. Also, 09's Android setting would stop the geofence from ever firing.
  2. The USJ × Suyool agreement's IBAN account, and the loans on Suyool's USJ page, conflict with BD 13790 Art. 35 Third 7.
  3. "One partner wallet per phone and ID" is not in Art. 35 Third 8(a).
  4. The model A′ Category D fit was tagged [V] but is partly a reading.
- **Three gaps are filled:**
  - Licensees must describe checks on each operation, so the standing-mandate risk W-R6 goes up.
  - Suyool's 1.5% fee to non-Suyool users sits above the 0.5% P2P cap.
  - The e-KYC form assumes a Lebanese civil-register number.
- **Still unverifiable:**
  - the text of IC 777;
  - whether any partner offers holds, escrow, a standing mandate or payee auto-accept.

| # | Claim (where) | Verdict | Correction | Source |
|---|---|---|---|---|
| 1 | Stored value is e-money; no closed-loop, gift or limited-network carve-out (§0.1, §1.8) | **Confirmed** (not refuted). Art. 1(5) says "storing funds that represent a specific financial balance in electronic wallets"; Law 81 has "Electronic monetary units stored in electronic form" and Art. 61 delegates to BDL. A grep for *prepaid, voucher, gift, loyalty, closed, limited network, stored value* finds only Art. 17(6), the co-branded bank cards for categories A–C. That no carve-out exists anywhere else in Lebanese law cannot be proven [I] | None | BD 13790 Art. 1(5), 17(6); Law 81/2018 definitions and Art. 61 (§9 URLs) |
| 2 | Only Category A EPSPs or non-bank FIs may issue; new requests are suspended (§0.2, §1.2) | **Confirmed.** Art. 44(3) suspends categories A–D (not E, which is not e-money). ID 13791 Art. 3 lets only "Financial institutions … and not banks" provide e-money, and Art. 11 Third suspends their requests. Other figures confirmed: capital LBP 50 bn "not less than USD 558,660" (Art. 4), fee LBP 3 bn per category (Art. 17(9)), six-month transition (Art. 44(2)) | None | BD 13790 Art. 3, 4, 17(9), 44; BC 69 Art. 1, 3, 11 |
| 3 | Legal ceilings: US$3,000 balance "at any time", LBP and foreign currency together; US$10,000 a month inflow, non-revolving; system controls; companies US$30,000 / US$50,000 (§0.3, §1.3, §4.7) | **Confirmed**, word for word. There are no per-transaction or daily caps for Category A. IC 735 (May 2025) had the same four numbers [V-s] | None | BD 13790 Art. 35 First 2–6; [BLOMINVEST IC 735](https://blog.blominvestbank.com/53239/bdl-issues-intermediate-circular-735-regarding-operations-of-e-wallets-providers/) |
| 4 | P2P commission ≤ 0.5%; payee may reject funds and block users; funding from another issuer's wallet needs BDL approval (§0.7, §0.8, §1.6) | **Confirmed.** *Gap:* Suyool publishes "1.5% fees" for "Instant Transfers to NON-Suyool users", which is above the 0.5% cap if it counts as P2P | Note added in §1.7 [I]: either the page is stale or it is booked as a transfer; a seat paid across issuers could cost 1.5% | BD 13790 Art. 35 First 1(d), Third 4, 8(c); [Suyool fees](https://www.suyool.com/personal-fees) |
| 5 | Category D: collection "in favor of individuals" prohibited, pay-on within 3 business days; model A′ fits Category D because Art. 1(8) names universities (§0.8, §1.8) | **Confirmed**, with a nuance. Art. 38(1)(2) match. Art. 1(8) covers "paying bills and taxes (including university and school fees) in favor of … universities". Whether a carpool contribution counts as a university fee is a reading, not text | §1.8 retagged [V text / I fit] | BD 13790 Art. 1(8), 38 |
| 6 | KYC: due diligence "regardless of the operation's value"; e-KYC up to US$10,000; OTP = e-signature; standing mandate [U] (§1.4, §2.3 #5, W-R6) | **Confirmed, one gap.** Annex 6 Second 1, Art. 26(1) and Art. 25(7) match. *Gap:* the licence file must describe "operation verification mechanisms (OTP, Face ID, or other secure dynamic codes)", so checking each operation is the norm. *Also:* Annex 7 asks for "Register Place and Number", a field of the Lebanese civil register | §1.4 extended; W-R6 likelihood M → H, with Face ID as the low-friction option [I] | BD 13790 Annex 2 III(1), Annex 6, Annex 7; BC 69 Annex 1(1), Annex 2 |
| 7 | Partner may share personal data only with BDL, BCCL, SIC and the courts; a processor needs explicit written consent. And "one partner wallet per phone and ID [V: Art. 35 Third 8(a)]" (§1.6, §4.9) | **First part confirmed** (ID 13791 Art. 8 matches). **Second part overstated:** Art. 35 Third 8(a) only requires linking the wallet to "a phone number registered in the name of the concerned user". It says nothing about one wallet per person | §4.9 retagged: phone link [V]; one wallet per person = partner policy [I] | BD 13790 Annex 3(3)(4), Art. 35 Third 8(a); BC 69 Art. 8 |
| 8 | Minors and eligibility: guardian rule for banks and FIs; no age clause for EPSPs; Suyool 18+ **and Lebanese citizens**; Whish guardian-linked accounts; Whish shows no nationality clause (§0.4, §1.5, §2.1) | **Confirmed** (the first pass's correction holds). Suyool T&C §4: "aged 18 years old or over and are Lebanese citizens". Its App Store listing also says "Lebanese ID and a Lebanese phone number" [V-s]. BD 13790 has no age or capacity clause. Whish: the FAQ has the guardian answer; the terms have "under the age of 7" and an 18+ rule only for US-bank top-ups; no nationality clause was found [I] | None | [Suyool T&C](https://suyool.com/terms_and_conditions); [Suyool App Store](https://apps.apple.com/lb/app/suyool/id6450320657); [Whish FAQ](https://www.whish.money/faq); [Whish terms](https://www.whish.money/terms-conditions); BC 69 Art. 6(1) |
| 9 | USJ × Suyool agreement of 1 Oct 2025; staff payroll at Suyool (§0.5, §2.1, §5) | **Confirmed but outdated in part.** Signed 1 Oct 2025, published 11 Nov 2025: an e-wallet, a card, and "a bank account with a personal IBAN". suyool.com/usj: "we moved our payroll to Suyool"; card free in year 1, then US$12 a year; salary cash-out free at 700+ BOB Finance points; **salary advances and personal loans**. Since 9 Jan 2026, Art. 35 Third 7 bars e-money issuers from letting customers open bank accounts or take loans from banks or finance companies, and it repeals earlier approvals | §0.5 bullet added: cite only the e-wallet and card part; whether the rest still applies is [U] | [USJ news 17255](https://www.usj.edu.lb/news.php?id=17255); [suyool.com/usj](https://suyool.com/usj); BD 13790 Art. 35 Third 7 |
| 10 | Provider fees and caps (§1.7, §3.1, §3.3) | **Confirmed.** Whish: US$3,000 / US$10,000 / US$30,000; local card free, international card 3%, payment link 3%, cash-in free, Whish-to-Whish free, USD cash-out 1%. Suyool: card 3.5% (min US$1), BOB cash free, withdrawal 1.5%, ATM 1.5% (min US$2), card US$10,000 a month and US$3,000 per transaction, ATM US$400. MyMonty: US$3,000 / US$9,999; LBP 15 M per agent top-up; licence 30/23/23 of 21 Jul 2023. OMT: sending wallet-to-wallet is free ("Send wallet-to-wallet transfers … free of charge"); USD 3,000 per transfer; the zero-fee cash-out ran "until end of March 2025". BOB: licence 19/16/17, 700+ locations, Western Union US$5,000 | None | [Whish fees](https://www.whish.money/fees-commissions); [Suyool fees](https://www.suyool.com/personal-fees); [MyMonty limits](https://www.mymonty.com.lb/limits); [OMT Pay](https://www.omt.com.lb/en/omt-pay); [OMT news](https://www.omt.com.lb/en/news/zero-fees-on-cash-outs-from-omt-pay-continues); [BOB FAQ](https://www.bob-finance.com/Inside/FAQ) |
| 11 | No Lebanese provider publicly offers holds, escrow or wallet-as-a-service (§0.5, §2.1, W-R1) | **Unverifiable (not refuted).** Whish business products are only Payroll, Collection and Whish Pay. Suyool's plugin (v1.1, 29 Apr 2025) is checkout only. Searches for Lebanese escrow or wallet-as-a-service found nothing | None; keep [U] and the §2.3 checklist | [Whish corporate](https://www.whish.money/corporate-solutions); [Suyool plugin](https://wordpress.com/plugins/suyool-payment) |
| 12 | IC 777 of 21 Sep 2026 amends BD 13790, content unknown; the PDF was regenerated on 23 Sep 2026 (§0.9, §1.1) | **Header and metadata confirmed; content unverifiable.** `pdfinfo`: CreationDate 23 Sep 2026. English and Arabic searches found no text, and the BDL HTML still returns 403. The example URL in §9 (id=11792) is titled "Intermediate Circular 768" in the search index [V-s] | §9 clarified. Re-check in the week of 11 Jan 2027 | BD 13790 PDF; bdl.gov.lb (403) |
| 13 | International references (§1.8, §2.4) | **Confirmed.** BlaBlaCar §5.4.1.2: "held in a blocked account managed by the Hyperwallet Payment Solution Provider", "never in possession of the Members' funds", "a period of 1 hour to present a complaint", "exigible credit". Mangopay: PAYER cannot "Receive a transfer" or "Request a payout"; payers and unverified owners start at `LIGHT`. Lemonway: ACPR "16568 since 2012". EBA GL 2.1(a)–(c), 2.7, 3.1 match | None | [BlaBlaCar T&C](https://legal.blablacar.com/en-gb/terms-and-conditions/); [Mangopay](https://docs.mangopay.com/guides/users/categories); [Lemonway](https://www.lemonway.com/en/about-lemonway); EBA/GL/2022/02 (§9) |
| 14 | Numbers and effort (§3.2, §3.3, §4.3, §4.7, §6) | **Confirmed.** 142,250 LBP/L = 2,845,000 ÷ 20 on 25 Sep 2026, and 89,500 LBP/US$, both match `11-pricing-data.md`. Seat amounts re-derived: Zahlé ≈ US$1.59 → 1.55; with 5 aboard → 1.25; Tripoli → 2.70; 50% split 0.75 / 0.80. 19% card-fee example, 5% Suyool minimum on US$20 and US$119 product cap re-added. Backlog PAY-1…15 re-summed to 41.0 h. Wallet column 52.0 h; minimum 48.5 h; full 63 h. The first pass's 51-vs-52 h note stands | None | `11-pricing-data.md` §1; `../plan/backlog.md` |
| 15 | Arrival detection and OS/tech behaviour (§4.4, §4.7, §4.11) | **Partly wrong.** The first pass called "150 m / < 5 km/h / 60 s" consistent with 12 §1.3, but it is not. 12 adds at most 40 m net movement and fix accuracy ≤ 50 m. 12 shows that 09's Android `distanceInterval: 25` gives a stopped car no fixes, so the dwell cannot complete. 12 §2.1 also gives auto-closed or red-flag arrivals 24 h, not 60 min. **Tech claims confirmed:** Supabase: "Serving of HTML content is only supported with custom domains". Android emulator: `adb emu geo fix <longitude> <latitude>` and Routes → "Play route" exist. Driving licence at 18 [V-s] | §4.4 signals 2 and 4, the §4.7 contest-window row and S-W2 now point to 12 | `12-arrival-detection.md` §1.3, §2.1; [Supabase limits](https://supabase.com/docs/guides/functions/limits); [emulator console](https://developer.android.com/studio/run/emulator-console); [extended controls](https://developer.android.com/studio/run/emulator-extended-controls); [Wikipedia: driving licence in Lebanon](https://en.wikipedia.org/wiki/Driving_licence_in_Lebanon) |

**Also re-checked and confirmed:**
- **Other BD 13790 articles:**
  - safeguarding: 90% in bank accounts, 50% of that at BDL, ≤ 10% cash, ≥ 100% coverage (Art. 35 Second);
  - dormancy: one year, then three years to recover the funds (Third 10);
  - contacts consent (Third 9) and real-time operations (Third 8(d));
  - complaints within 15 days (Art. 29(3)) and insurance (Art. 28);
  - local data hosting (Art. 27) and ≤ 1,200 agents (Art. 33);
  - Category B US$10,000 a month (Art. 36(1)) and Category E PCI DSS plus a card-scheme letter (Art. 39);
  - fines of LBP 1.5 bn (Art. 40).
- **The EPSP list** has 21 names and no A–E categories. Suyool, Whish, OMT, BOB, Cash United and Blue Wallet are on it; Monty is not.
- **Whish licence:** "Resolution No. 19/21/22, dated August 10, 2022". **Suyool** is an "Electronic Money institution"; its decision number (13/16/23 of 17 May 2023) appears only in the page's structured data [V-s].

**Could not verify:**
- the text of IC 777;
- any partner's hold, escrow, standing-mandate or payee-auto-accept capability, and the BD 13790 category each wallet now holds;
- OMT's "light KYC within 24 h" and the OMT and BOB balance caps;
- Whish's nationality rule;
- the Ministry of Energy table itself (11 uses the IPT mirror).

**Side observations (outside this file's claims):**
- `12-arrival-detection.md` §0 #2 still says "A wallet hold never expires (APP-CONCEPT §3)". At a real partner that is [U] (§0.7 here); the claim is true only for the Mock ledger.
- The Art. 35 Third 7 conflict (row 9) is a question for the partner call: ask Suyool whether its IBAN and loan offers were withdrawn or moved to a partner bank. How current its USJ page is affects how much weight the pitch can put on the agreement.
