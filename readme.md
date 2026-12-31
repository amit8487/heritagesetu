<div align="center">

<img src="./docs/assets/heritagesetu-readme-banner.png" alt="HeritageSetu banner showcasing Uttar Pradesh craft traditions including Banarasi silk, Kannauj attar, Moradabad brassware, and Bhadohi carpets" width="100%" />

<br />

# HeritageSetu

**A direct artisan-to-buyer marketplace for Uttar Pradesh ODOP crafts,**
**with QR provenance records and an evidence-grounded cultural guide.**

Built for **Hack Uttar Pradesh 2026** · Track: **ODOP + Cultural Heritage**

<br />

[![For Judges](https://img.shields.io/badge/For_Judges-Try_the_Demo-7D3528?style=for-the-badge)](#-for-judges-try-the-live-demo)
![React 19 + Vite 8](https://img.shields.io/badge/React_19_+_Vite_8-234638?style=for-the-badge&logo=react&logoColor=white)
![Python 3.14+](https://img.shields.io/badge/Python_3.14%2B-3776AB?style=for-the-badge&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![SQLite + SQLModel](https://img.shields.io/badge/SQLite_+_SQLModel-003B57?style=for-the-badge&logo=sqlite&logoColor=white)
![ChromaDB RAG](https://img.shields.io/badge/ChromaDB_RAG-5B4115?style=for-the-badge)

<br />

[**For Judges**](#-for-judges-try-the-live-demo) · [**Problem Fit**](#-problem-statement-alignment) · [**Features**](#-features-by-role) · [**Architecture**](#-architecture--tech-stack) · [**Local Setup**](#-local-setup) · [**Roadmap**](#-limitations--roadmap) · [**References**](#-references--licensing)

</div>

---

## ✨ Overview

**HeritageSetu** is a full-stack prototype that connects buyers with **Uttar Pradesh One District One Product (ODOP)** artisans through a **craft/design-first marketplace**.

Instead of burying regional makers under opaque reseller listings, one shared craft design (say, *Banarasi Saree*) hosts several independent, artisan-specific offers. Each offer has its own:

| | |
| :-- | :-- |
| 💰 **Price & stock** | set by the workshop, not the platform |
| 🧵 **Materials & photos** | workshop-specific details and gallery |
| ✅ **Seller approval** | is the workshop identity approved? |
| 🔎 **Evidence review** | has this specific product's evidence been reviewed? |
| 📱 **QR provenance record** | scannable, public, always live |

### Why HeritageSetu?

| | |
| :-- | :-- |
| **The challenge** | Buyers exploring regional UP crafts face fragmented discovery, can't easily compare offers for the same traditional design across workshops, and keep running into vague "GI certified" marketing that mixes up regional heritage with item-level verification. |
| **The approach** | A shared `CraftDesign` holds district context, cultural stories and trusted reference URLs. Approved `Artisan` workshops attach independent `ProductOffer` listings to it, so workshop identity checks stay separate from individual offer evidence review. |

### Who it serves

| Role | What they do here |
| :-- | :-- |
| 🛍 **Consumers & heritage enthusiasts** | Discover regional craft stories, compare multiple artisan offers side by side, place simulated orders, and ask an evidence-grounded Cultural Guide. |
| 🧑‍🎨 **Regional artisans & craft clusters** | Manage workshop profiles, list offers under existing or newly proposed designs, upload product galleries, and track orders without ever seeing buyer PII. |
| 🛡 **Platform reviewers (admins)** | Moderate seller identities, seller-proposed designs and individual product evidence in three strictly separate queues. |

### At a glance

| 👥 Roles | 🗄 DB tables | 🧪 Tests | 🧵 Rich seed catalog |
| :--: | :--: | :--: | :--: |
| **3** <br /> consumer · seller · admin | **9** <br /> SQLModel tables | **72** <br /> across 17 suites | **7** categories · **19** designs <br /> **11** artisans · **36** offers |

---

## 🏆 For Judges: Try the Live Demo

### Quick submission links

| Resource | Link / Status |
| :-- | :-- |
| **Live website** | https://heritagesetu.vercel.app/ |
| **Admin portal login** | https://heritagesetu.vercel.app/admin/login *(local: [http://localhost:5173/admin/login](http://localhost:5173/admin/login))* |
| **Seller portal login** | https://heritagesetu.vercel.app/seller/login |
| **GitHub repository** | https://github.com/amit8487/heritagesetu |

### Public synthetic demo accounts

All accounts below are deterministic synthetic fixtures seeded by [`app/seed.py`](./app/seed.py). There is no one-click demo-login page. Sign in through the normal **Consumer** (`/login`) or **Seller** (`/seller/login`) portals.

| Role | Name & context | Email | Password | Status |
| :-- | :-- | :-- | :-- | :-: |
| 🛍 **Buyer** | Asha Demo Buyer | `asha.buyer.demo@example.com` | `demo-password-synthetic` | Active |
| 🧑‍🎨 **Approved seller 1** | Ravi Weavers (Varanasi · Banarasi Saree) | `ravi.weavers.demo@example.com` | `demo-password-synthetic` | `approved` |
| 🧑‍🎨 **Approved seller 2** | Sharma Handloom (Varanasi · Banarasi Saree) | `sharma.handloom.demo@example.com` | `demo-password-synthetic` | `approved` |
| ⏳ **Pending seller** | Kashi Loom Collective (Varanasi · Banarasi Saree) | `kashi.pending.demo@example.com` | `demo-password-synthetic` | `pending` *(gated)* |

> [!NOTE]
> **Admin access & local setup:** Privileged admin credentials are intentionally left out of this public README. For hosted/judge evaluation, sign in at `/admin/login` with the separately supplied, isolated demo-admin credentials. Locally, set `DEMO_ADMIN_EMAIL` and `DEMO_ADMIN_PASSWORD` in your `.env` (never commit it), then open [http://localhost:5173/admin/login](http://localhost:5173/admin/login). Deployed modes (`APP_ENV=staging|production|demo`) enforce a non-`.demo` email and a 12+ character password.

### "Try it yourself" walkthrough (2–3 minutes)

Works with both the baseline 7-offer seed (`uv run python -m app.seed`) and the expanded ODOP seed (`uv run python -m app.seed --rich`). Expand each flow below.

<details open>
<summary><b>1 · 🛍 Buyer flow: compare offers and place a simulated order</b> &nbsp;<code>/login</code> → <code>/crafts/10</code> → <code>/offers/101</code></summary>

<br />

1. Sign in on `/login` as **`asha.buyer.demo@example.com`** (`demo-password-synthetic`).
2. Open **Explore Crafts** (`/crafts`), then **Banarasi Saree** (Design `#10`, `/crafts/10`).
3. Compare the two public artisan offers under the same design:

   | Offer | Seller | Price | Material | Stock | Evidence status |
   | :-: | :-- | --: | :-- | :-: | :-- |
   | `#101` | Ravi Weavers | ₹2,000 | Silk | 5 | `pending` |
   | `#102` | Sharma Handloom | ₹2,400 | Katan Silk | 4 | `reviewed` *(shown as `Demo-Reviewed`)* |

   *(Offer `#103` from pending seller Kashi Loom Collective is hidden from public listings until that seller is approved.)*
4. Open **Offer `#101`** (`/offers/101`), pick quantity `1`, and click **Place Order** (`POST /orders`).

**Expected result:** the backend computes the INR total in SQL, atomically decrements stock, returns `Order #...` (`status: placed`), and the order shows up in **My Orders** (`/orders`). Sign out when done.

</details>

<details>
<summary><b>2 · 🧑‍🎨 Approved seller flow: view orders and manage listings</b> &nbsp;<code>/seller/login</code> → <code>/seller/orders</code></summary>

<br />

1. Sign in on `/seller/login` as **`ravi.weavers.demo@example.com`** (`demo-password-synthetic`).
2. Open **Orders** (`/seller/orders`) and inspect the buyer's line item for **Offer `#101`** (`quantity`, `unit_price_inr`, `line_total_inr`). No buyer name or email is exposed to sellers.
3. Open **My Products** (`/seller/products`) to adjust stock/price, toggle `Listed` / `Delisted`, or manage offer photos (up to 6 JPEG/PNG/WebP images, `<= 5 MB` each).

> [!TIP]
> Proof-bearing edits (title, material, evidence summary, photo add/delete) reset `product_evidence_status` to `pending`. Price, stock and visibility edits keep the earlier review status.

*(Optional gating check: sign in as pending seller `kashi.pending.demo@example.com`. **My Profile** (`/seller/profile`) stays open, while **My Products**, **Add New Product** and **Orders** stay locked by `SellerGateGuard`.)*

</details>

<details>
<summary><b>3 · 🤖 Cultural Guide and QR provenance</b> &nbsp;<code>/guide</code> &amp; <code>/verify/demo-101</code></summary>

<br />

1. Open **Cultural Guide** (`/guide`) and try:
   - `"How are Banarasi silk sarees woven in Varanasi?"`
   - `"Show Banarasi saree offers under ₹2200."`
   - `"Is offer 101 verified?"`

   **Expected result:** a grounded answer with clickable source citations, live SQL `matched_offers` (for offer-focused questions), honest retrieval/fallback badges, and an explicit GI non-certification disclaimer.
2. Open `/verify/demo-101` (and `/verify/demo-102`) to see the public provenance dossier: separate **Seller Account Approval** and **Product Evidence Review** badges, live availability status, the non-certification notice, and the scannable PNG QR from `GET /verify/{public_id}/qr`.

</details>

<details>
<summary><b>4 · 🛡 Admin flow: separate seller, product evidence and design review</b> &nbsp;<code>/admin/login</code> → <code>/admin</code> → <code>/admin/sellers</code> → <code>/admin/offers</code></summary>

<br />

1. Go to `/admin/login` (live: https://heritagesetu.vercel.app/admin/login · local: [http://localhost:5173/admin/login](http://localhost:5173/admin/login)) and sign in with the separately supplied demo-admin credentials, or the `DEMO_ADMIN_EMAIL` / `DEMO_ADMIN_PASSWORD` from your local `.env`.
2. **Dashboard (`/admin`):** check the live counts on **Verification Overview** for the three independent queues: **Seller Verification**, **Product Evidence** and **Pending Designs**.
3. **Approve a pending seller (`/admin/sellers`):** open **Seller Queue**, select **Kashi Loom Collective** (seeded as `pending`), review its UUID4 `public_id` and credential summary, enter a **Reviewer Note / Decision Reason**, then **Approve Seller** → **Confirm Approval** (`PATCH /admin/sellers/{seller_public_id}/verify`).
   *Expected:* the seller becomes `approved` and unlocks listing tools, while its offer (`#103`) stays `pending` until reviewed on its own.
4. **Review product evidence separately (`/admin/offers`):** open **Offer Evidence Queue**, select a pending offer (e.g. **`#101`** by Ravi Weavers), inspect material, evidence summary and provenance link (`/verify/demo-101`), enter an **Evidence Review Reason**, then **Approve Evidence (Demo-Reviewed)** → **Confirm Demo-Reviewed** (`PATCH /admin/offers/{offer_id}/verify`).
   *Expected:* the badge becomes `Demo-Reviewed`, explicitly a synthetic internal review, not government or GI certification.
5. **Review seller-submitted designs (`Pending Designs` tab on `/admin`):** inspect artisan-proposed designs submitted from `/seller/products/new`. Approving one (`PATCH /admin/designs/{design_id}/verify`) publishes it to the public catalog without auto-verifying its attached offer evidence. Sign out when done.

</details>

> [!IMPORTANT]
> **Demo notice:** All seeded artisans, buyers, evidence reviews (`demo-reviewed`) and orders are **synthetic hackathon fixtures**. Checkout is simulated (`placed` / `cancelled`) with **no real payment gateway or shipping integration**. Free or ephemeral demo hosting may reset SQLite state periodically.

---

## 🧭 Problem Statement Alignment

> *"Uttar Pradesh is the cultural heartbeat of India—from Varanasi silk weaving and Bhadohi carpets to Kannauj perfumery and Moradabad brassware. Build next-gen digital provenance systems, direct artisan-to-global commerce platforms, AR/VR virtual temple and ghat experiences, and AI-powered authenticity verifiers."*

| Pillar | Status | What's actually built / planned |
| :-- | :-: | :-- |
| **Direct artisan-to-buyer commerce** | ✅ **Prototype** | Multi-artisan offer comparison per craft design, consumer registration/login, atomic SQLite INR ordering, seller order isolation, local media galleries. *Not yet a global shipping, tax or payment-gateway platform.* |
| **Digital provenance system** | ✅ **Prototype** | Unique `public_provenance_id` per offer, `Segno` PNG QR codes encoding `{PUBLIC_BASE_URL}/verify/{public_id}`, live availability resolution (`available`, `out_of_stock`, `unavailable_delisted`, `unavailable_seller_pending`, `revoked_seller_rejected`), and manual admin review audit metadata. |
| **AI-enabled cultural discovery** | ✅ **Prototype** | Multi-turn Cultural Guide (`POST /guide/ask`) combining curated UP cultural passages (ChromaDB + Google embeddings, or TF-IDF lexical fallback) with live SQL offer facts and Adaption Qwen synthesis (or a deterministic extractive fallback). *Does not physically verify products.* |
| **AR/VR temple & ghat experiences** | 🚧 **Roadmap** | **Not implemented.** Planned: immersive virtual walkthroughs of UP temples and ghats (e.g. Varanasi), narrated histories grounded in verified sources, discovery of nearby crafts and artisans, virtual craft workshops, and 3D/AR product previews. |
| **AI-powered authenticity verifiers** | 🚧 **Roadmap** | **Not implemented.** Verification today is manual admin review of seller credentials and synthetic offer evidence. Planned: AI-assisted evidence and weave/craft image analysis, anomaly detection, and human-reviewed decision support. Never automated certification, never absolute certainty without verified evidence. |

---

## 🧩 Features by Role

### 🛍 Consumer (public & authenticated)

- **Editorial storefront & ODOP catalog:** home showcase (`/`), category hub (`/crafts`), district/craft filtering, search (`/crafts?q=`), documentary craft category views (`/crafts/category/:craftSlug`), and design detail pages (`/crafts/:designId`) with cultural stories and source links. *The expanded `--rich` seed covers Banarasi Saree, Lucknow Chikankari, Moradabad Brassware, Khurja Pottery, Bhadohi Carpet, Saharanpur Wood Carving and Kannauj Attar.*
- **Multi-artisan offer comparison:** compare approved sellers' listed offers under one design (`/designs/{design_id}/offers`) with whole-INR min/max price filtering, sorting and stock visibility.
- **Transactional ordering (`/offers/:offerId`, `/orders`, `/orders/:orderId`):** authenticated consumers (`POST /orders`) place orders with server-derived `unit_price_inr` and `total_inr` and an atomic conditional stock decrement (`409 Conflict` if stock is insufficient). Strict order ownership (`403 Forbidden` on other consumers' orders).
- **Public artisan profiles:** artisan story, district, craft, avatar and verification status by UUID4 (`GET /artisans/{artisan_public_id}`), with no email or password fields.

### 🧑‍🎨 Seller (artisan portal, `/seller/*`)

- **Onboarding & gating:** register via `POST /auth/register/seller` (starts `verification_status=pending`). `SellerGateGuard` locks `/seller/products`, `/seller/products/new`, `/seller/offers/*` and `/seller/orders` for `pending` or `rejected` sellers. **Overview** (`/seller`) and **My Profile** (`/seller/profile`) stay open so artisans can read review notes and update details to reapply.
- **Profile & avatar (`GET/PATCH /seller/me`, `PUT/DELETE /seller/me/avatar`):** upload or remove 2 MB JPEG/PNG/WebP avatars (validated by magic bytes). Editing `name`, `district`, `craft` or `credential_summary` resets `verification_status` to `pending` and clears earlier review metadata. Editing `personal_story` or the avatar does not.
- **Offers, new designs & galleries:**
  - Create offers under existing approved designs (`POST /seller/offers`), or propose a genuinely new `CraftDesign` plus initial `ProductOffer` atomically (`POST /seller/products/new`, subject to duplicate checks and admin design approval).
  - Paginated inventory (`GET /seller/offers`) with `status` and `is_listed` filters.
  - Multi-photo gallery (`POST/PATCH/DELETE /seller/offers/{offer_id}/images*`, up to 6 photos, `<= 5 MB` each).
  - **Re-verification guardrail:** editing `title`, `material`, `image_url` or `evidence_summary`, or adding/deleting gallery photos, resets `product_evidence_status` to `pending`. Editing `price_inr`, `stock`, `is_listed`, or reordering/setting the cover keeps the earlier review status.
- **Seller-scoped orders (`GET /seller/orders`):** order line items (`order_id`, `offer_id`, `offer_title`, `quantity`, `unit_price_inr`, `line_total_inr`, `order_status`, `created_at`) with **zero consumer PII**.

### 🛡 Admin moderation console (`/admin/*`)

Three independent queues, none of which auto-verifies the others:

| Queue | Where | What it does |
| :-- | :-- | :-- |
| **1 · Sellers** | `/admin/sellers` | Inspect pending artisans by UUID4 `public_id`, approve or reject (`PATCH /admin/sellers/{seller_public_id}/verify`) with a mandatory non-blank reason, UTC `reviewed_at` and `reviewer_id`. **Never auto-verifies product offers.** |
| **2 · Offer evidence** | `/admin/offers` | Paginated pending offer evidence review (`PATCH /admin/offers/{offer_id}/verify`), marking offers `reviewed` (public label `demo-reviewed`) or `rejected`. |
| **3 · Pending designs** | tab on `/admin` | Review seller-submitted craft designs (`PATCH /admin/designs/{design_id}/verify`) before they reach the public catalog, without auto-verifying attached offers. |

### 🤖 Cultural Guide (RAG, `/guide`)

- **Hybrid retrieval & grounded synthesis (`POST /guide/ask`):** semantic retrieval over curated HTTPS ODOP/GI passages in **ChromaDB** (`cosine` HNSW), combined with live **SQLite** offer facts (`product_offers` joined with approved `artisans` and `craft_designs`).
- **Actor-bound conversation memory:** turns persist in `guide_conversations` and `guide_messages` (`owner_key` blocks cross-user access with `403`, bounded to `RAG_MEMORY_MAX_TURNS=8` with summary compaction). Follow-up pronouns are resolved before retrieval (`needs_clarification=true` when ambiguous with no prior topic).
- **Honest fallbacks:** drops to in-memory TF-IDF lexical retrieval (`retrieval_mode="lexical_fallback"`) when external embeddings or ChromaDB are unavailable or stale, and to a deterministic extractive summary (`used_fallback=true`) when external LLM generation is disabled or errors.

### 📱 QR provenance & verification (`/verify/:publicId`)

- **Live provenance & scannable QR (`GET /verify/{public_id}`, `GET /verify/{public_id}/qr`):** renders in-memory PNG QR codes via `Segno` that point strictly to the trusted `{PUBLIC_BASE_URL}/verify/{public_id}` (the request `Host` header is never trusted). Computes live `is_purchasable` and `availability_status` (`available`, `out_of_stock`, `unavailable_delisted`, `unavailable_seller_pending`, `revoked_seller_rejected`).

> [!WARNING]
> **Trust & verification boundaries**
> - **Seller approval does not certify individual products.**
> - **A QR code alone does not prove physical authenticity.**
> - **The RAG Cultural Guide does not authenticate physical items.**
> - **Demo orders do not process real payments.**

---

## 🧱 Architecture & Tech Stack

### Verified technology stack

| Layer | Technologies (source-verified) | Role |
| :-- | :-- | :-- |
| 🖥 **Frontend SPA** | React `19.3.1`, React Router `7.18.8`, Vite `8.4.5`, CSS Modules (`--hs-*` tokens), ESLint `10` | Consumer storefront, buyer orders, seller portal, admin console, Cultural Guide, provenance pages |
| ⚡ **Backend API** | Python `3.14+` (`uv`), FastAPI, Uvicorn, Pydantic v2 (`extra="forbid"`), Scalar FastAPI | Modular REST API (`/docs`, `/scalar`), lifespan security validation, static `/uploads` mount |
| 🔐 **Auth & security** | PyJWT (`HS256`), `pwdlib[argon2]`, `CORSMiddleware` (strict explicit origins), `dependencies.py` | Role-disambiguated JWT (`consumer`, `seller`, `admin`), Argon2 password hashing, UUID4 `public_id`s |
| 🗄 **Database & media** | SQLModel, SQLAlchemy Async, SQLite (`aiosqlite`, `PRAGMA foreign_keys=ON`), `aiofiles` | 9 relational tables, atomic stock updates, idempotent startup DDL and `.bak` migration CLI, magic-byte-verified local image uploads |
| 🤖 **AI / RAG** | ChromaDB (`PersistentClient`, cosine HNSW), `langchain-text-splitters`, `httpx`, `adaption` (`qwen4-35b-a3b`), Google `gemini-embedding-001` (or OpenAI-compatible) | Curated ODOP/GI passage chunking, semantic + lexical retrieval, SQL-grounded synthesis, conversation memory |
| 📱 **Provenance** | `Segno` | In-memory PNG QR rendering anchored to `PUBLIC_BASE_URL` |

### System architecture

<div align="center">

<img src="./docs/assets/architecture.svg" alt="HeritageSetu Integrated System Architecture" title="HeritageSetu Integrated System Architecture" width="100%" />

<sub>The implemented React 19 SPA portals (`frontend/`), FastAPI security/CORS/router/service layers (`app/`), SQLite + local disk (`uploads/`, `rag_index/`), and flag-gated external embedding/LLM APIs.</sub>

</div>

### Data & verification flows

<div align="center">

<img src="./docs/assets/data-flow.svg" alt="HeritageSetu Application Data and Verification Flows" title="HeritageSetu Application Data and Verification Flows" width="100%" />

<sub>The request-to-SQLite atomic order lifecycle and seller PII isolation, independent seller/product/design review with re-verification reset rules, and live QR provenance resolution.</sub>

</div>

### Cultural Guide RAG architecture

<div align="center">

<img src="./docs/assets/rag-workflow.svg" alt="HeritageSetu Cultural Guide RAG Architecture" title="HeritageSetu Cultural Guide RAG Architecture" width="100%" />

<sub>Offline ingestion (`app.rag.reindex` → ChromaDB) kept separate from the online query path (`POST /guide/ask` → SQLite memory + ChromaDB vectors + live SQLite offers + Adaption Qwen), including the implemented lexical/extractive fallbacks.</sub>

</div>

### Database ER diagram (9 SQLModel tables)

<div align="center">

<img src="./docs/assets/database.svg" alt="HeritageSetu SQLModel Database Schema" title="HeritageSetu SQLModel Database Schema" width="100%" />

<sub>Exact schema from `app/models/*` and `app/database.py`: internal integer PK/FK joins (`*_id`), immutable UUID4 `public_id`s on `consumers` and `artisans`, opaque `public_provenance_id` on `product_offers`, plus `product_offer_images`, seller-submitted `craft_designs`, and actor-bound `guide_conversations` / `guide_messages`.</sub>

</div>

### Repository & module structure

<div align="center">

<img src="./docs/assets/module-structure.svg" alt="HeritageSetu Repository and Module Structure" title="HeritageSetu Repository and Module Structure" width="100%" />

<sub>How frontend routes, layouts, the shared auth/fetch client and feature modules map to backend routers, services, models, RAG modules, tests and docs.</sub>

</div>

<details>
<summary><b>📂 View compact repository tree</b></summary>

<br />

```text
heritagesetu/
├── pyproject.toml                     # Python >=3.14 & uv dependency manifest
├── uv.lock                            # Locked backend dependencies
├── .env.example                       # Safe backend environment template
├── readme.md                          # Hackathon submission & technical documentation
├── app/
│   ├── main.py                        # FastAPI app factory, lifespan security checks, CORS, /uploads, /scalar
│   ├── database.py                    # Async SQLite engine (PRAGMA foreign_keys=ON) + additive startup DDL
│   ├── seed.py                        # Idempotent synthetic demo seeds (7-offer default & --rich catalog)
│   ├── api/
│   │   ├── dependencies.py            # JWT & role guards (consumer, artisan/seller, admin, GuidePrincipal)
│   │   ├── master_router.py           # Mounts all feature routers
│   │   └── router/                    # auth.py, consumer.py, seller.py, admin.py, provenance.py, guide.py, endpoint.py
│   ├── core/
│   │   ├── config.py                  # Settings, APP_ENV validation, CORS origins, RAG & security guards
│   │   └── security.py                # Argon2 hashing (pwdlib) & PyJWT HS256 encode/decode
│   ├── migrations/
│   │   └── migrate_public_ids.py      # Idempotent SQLite UUID4 backfill + .bak snapshot CLI
│   ├── models/                        # 9 SQLModel tables (consumer, artisan, craft_design, product_offer, product_offer_image, order, guide_memory)
│   ├── rag/
│   │   ├── embeddings.py              # Google Gemini & OpenAI-compatible async embedding clients
│   │   ├── retrieval.py               # Curated passages, chunking, ChromaDB cosine search & TF-IDF lexical fallback
│   │   ├── generation.py              # Coreference rewrite, SQL+RAG synthesis (Adaption Qwen) & extractive fallback
│   │   └── reindex.py                 # CLI entrypoint for ChromaDB corpus reindexing
│   ├── schemas/                       # Pydantic v2 request/response contracts (auth, catalog, order, seller, admin, provenance, guide)
│   └── services/                      # auth, consumer, order, seller, admin, provenance, guide_memory
├── frontend/
│   ├── package.json                   # React 19, React Router 7, Vite 8, ESLint 10
│   ├── .env.example                   # Safe frontend template (VITE_API_BASE_URL)
│   ├── index.html                     # SPA shell
│   ├── public/                        # Favicons & brand symbol
│   └── src/
│       ├── App.jsx, main.jsx          # Router & AuthProvider mount
│       ├── components/                # layout/ (PublicLayout, DashboardLayout) & ui/ (design system primitives)
│       ├── context/, hooks/, services/# AuthContext (in-memory JWT), useAuth, apiClient, authService
│       ├── routes/                    # AppRoutes, ProtectedRoute, UnauthorizedPage, NotFoundPage
│       ├── styles/                    # tokens.css (--hs-* palette & typography) & global.css
│       └── features/                  # consumer/, guide/, auth/, seller/, admin/, provenance/
├── docs/assets/                       # README banner PNG & 6 animated architecture/flow/ERD/roadmap SVGs
└── tests/                             # 17 unittest suites (72 test cases; isolated temp SQLite DBs & mocks)
```

</details>

<details>
<summary><b>🔌 View implemented REST API endpoints</b></summary>

<br />

> **ID conventions:** public consumer and artisan identities expose a **UUID4 `public_id`** (`artisan_public_id` / `seller_public_id`). Catalog, offer, design and order routes use integer **`design_id`**, **`offer_id`**, **`order_id`**. Public QR provenance uses the opaque **`public_provenance_id`** (e.g. `demo-101`, `offer-<hex>`).

| Group | Method & path | Auth / role | Purpose |
| :-- | :-- | :-- | :-- |
| **Auth** | `POST /auth/register/consumer` | Public | Register buyer (returns UUID4 `public_id`) |
| **Auth** | `POST /auth/register/seller` | Public | Register artisan (`verification_status=pending`) |
| **Auth** | `POST /auth/login` | Public | Role-disambiguated JWT login (`consumer`, `seller`/`artisan`, `admin`) |
| **Consumer** | `GET /designs`, `GET /designs/{design_id}` | Public | Browse approved craft designs (`?district=&craft=`) & cultural stories |
| **Consumer** | `GET /designs/{design_id}/offers`, `GET /offers/{offer_id}` | Public | Compare & inspect listed offers from approved sellers (`?min_price_inr=&max_price_inr=`) |
| **Consumer** | `GET /artisans/{artisan_public_id}` | Public | Public artisan profile by UUID4 (no email/credentials) |
| **Orders** | `POST /orders`, `GET /orders/me`, `GET /orders/{order_id}` | Consumer JWT | Atomic stock decrement, SQL-derived INR totals, owner-scoped order history |
| **Seller** | `GET /seller/me`, `PATCH /seller/me`, `PUT/DELETE /seller/me/avatar` | Seller JWT | View/edit profile (identity/credential edits reset to `pending`) & 2 MB avatar upload |
| **Seller** | `GET /seller/offers`, `GET /seller/offers/{offer_id}`, `PATCH /seller/offers/{offer_id}` | Seller JWT | Paginated owned offers (`?limit=&offset=&status=&is_listed=`) & updates |
| **Seller** | `POST /seller/offers`, `POST /seller/products/new` | Approved seller JWT | Publish offer or submit new craft design + initial offer (`403` if pending/rejected) |
| **Seller** | `POST /seller/offers/{id}/images`, `PATCH .../order`, `PATCH .../{img}/cover`, `DELETE .../{img}` | Seller JWT (owner) | Multi-photo gallery (max 6 photos, `<= 5 MB` JPEG/PNG/WebP) |
| **Seller** | `GET /seller/orders` | Seller JWT | Seller-scoped order line items with zero consumer PII |
| **Admin** | `GET /admin/sellers/pending`, `GET /admin/sellers/{uuid}`, `PATCH .../verify` | Admin JWT | Seller identity review queue (UUID4) |
| **Admin** | `GET /admin/offers/pending`, `GET /admin/offers/{id}`, `PATCH .../verify` | Admin JWT | Offer evidence review queue (`reviewed` → `demo-reviewed`, or `rejected`) |
| **Admin** | `GET /admin/designs/pending`, `GET /admin/designs/{id}`, `PATCH .../verify` | Admin JWT | Seller-submitted craft design review queue |
| **Provenance** | `GET /verify/{public_id}`, `GET /verify/{public_id}/qr` | Public | Public provenance dossier & Segno PNG QR (`PUBLIC_BASE_URL`) |
| **Guide** | `POST /guide/ask` | Public / optional JWT | Cultural & SQL offer Q&A with ChromaDB search, memory & fallbacks |
| **Docs & health** | `GET /docs`, `GET /scalar`, `GET /heritagesetu/new`, `GET /heritagesetu/sahil` | Public | Interactive OpenAPI & Scalar docs + starter health routes |

</details>

---

## 🔧 Local Setup

**Prerequisites:** Python `>=3.14` (`.python-version` says `3.14`) with [uv](https://docs.astral.sh/uv/), and Node.js + npm for the `frontend/` Vite + React 19 app.

### 1 · Backend dependencies & environment

```bash
git clone https://github.com/amit8487/heritagesetu.git
cd heritagesetu
uv sync --locked
```

Copy `.env.example` to `.env`:

```powershell
# Windows PowerShell
Copy-Item .env.example .env
```

```bash
# macOS / Linux
cp .env.example .env
```

> [!NOTE]
> **Safe configuration:** never commit `.env` or put real secrets in `frontend/.env` (`VITE_*` variables are bundled into browser JS). In `development` mode, `JWT_SECRET_KEY` and `CORS_ALLOWED_ORIGINS` (`http://localhost:5173`, `http://127.0.0.1:5173`, `3000`) have local defaults. In `staging`, `production` or `demo` modes, `app/core/config.py` strictly requires a random 32+ char `JWT_SECRET_KEY`, a non-`.demo` `DEMO_ADMIN_EMAIL`, a 12+ char `DEMO_ADMIN_PASSWORD`, explicit `CORS_ALLOWED_ORIGINS` and `PUBLIC_BASE_URL` (plus `ENABLE_PUBLIC_DEMO=true` when `APP_ENV=demo`).

<details>
<summary><b>🔑 View all environment variables (<code>.env.example</code> &amp; <code>frontend/.env.example</code>)</b></summary>

<br />

| File | Variable | Default / placeholder | Purpose |
| :-- | :-- | :-- | :-- |
| `.env` | `APP_ENV` | `development` | `development` \| `test` \| `staging` \| `production` \| `demo` |
| `.env` | `DATABASE_URL` | `sqlite+aiosqlite:///./heritagesetu.db` | Async SQLite connection string |
| `.env` | `JWT_SECRET_KEY`, `JWT_ALGORITHM`, `JWT_EXPIRE_MINUTES` | Ephemeral in dev, `HS256`, `60` | JWT signing secret (`>=32` random chars in deployed modes) |
| `.env` | `DEMO_ADMIN_EMAIL`, `DEMO_ADMIN_PASSWORD` | Placeholder in `.env.example` | Controlled admin login credentials |
| `.env` | `ENABLE_PUBLIC_DEMO`, `PUBLIC_BASE_URL` | `false`, `http://localhost:5173` | Explicit demo gate & trusted frontend origin encoded into QR PNGs |
| `.env` | `CORS_ALLOWED_ORIGINS` | `["http://localhost:5173","http://127.0.0.1:5173"]` | JSON array (or comma-separated origins) allowed by CORS; wildcards forbidden |
| `.env` | `ADAPTION_ENABLED`, `ENABLE_EXTERNAL_LLM`, `ADAPTION_MODEL`, `ADAPTION_API_KEY` | `false`, `false`, `qwen4-35b-a3b`, empty | Optional Adaption Qwen generation (offline extractive fallback when off) |
| `.env` | `ENABLE_EXTERNAL_EMBEDDINGS`, `EMBEDDING_PROVIDER`, `EMBEDDING_MODEL`, `EMBEDDING_API_KEY`, `EMBEDDING_BASE_URL` | `false`, `google`, `gemini-embedding-001`, empty | Optional semantic embeddings (TF-IDF lexical fallback when off) |
| `.env` | `CHROMA_PERSIST_DIR`, `CHROMA_COLLECTION` | `./rag_index`, `heritagesetu_culture` | ChromaDB persistence path & collection |
| `.env` | `RAG_TOP_K`, `RAG_CHUNK_SIZE`, `RAG_CHUNK_OVERLAP`, `RAG_MEMORY_MAX_TURNS`, `RAG_MIN_SIMILARITY`, `RAG_ENABLE_SEMANTIC_RETRIEVAL` | `4`, `450`, `60`, `8`, `0.35`, `true` | Chunking, cosine threshold, and bounded memory window |
| `frontend/.env` | `VITE_API_BASE_URL` | `http://127.0.0.1:8000` | Public FastAPI backend base URL (browser-bundled) |

</details>

### 2 · Initialize & seed the database

```bash
# Default 7-offer local buy/sell demo dataset (Banarasi Saree, Bhadohi Carpet, Kannauj Attar, Moradabad Brassware)
uv run python -m app.seed

# OR the expanded 7-category / 19-design / 11-artisan / 36-offer ODOP catalog
uv run python -m app.seed --rich
```

*(Upgrading an older pre-UUID SQLite database? Run the backup-creating migration CLI first: `uv run python -m app.migrations.migrate_public_ids --db heritagesetu.db`.)*

### 3 · Build the ChromaDB semantic index *(optional)*

With `ENABLE_EXTERNAL_EMBEDDINGS=true` and `EMBEDDING_API_KEY` set in `.env`:

```bash
uv run python -m app.rag.reindex
```

*(Without external keys, `/guide/ask` still works out of the box using the built-in TF-IDF lexical fallback and a grounded SQL/extractive summary.)*

### 4 · Start the backend and frontend

Terminal 1, API server:

```bash
uv run uvicorn app.main:app --reload
```

Terminal 2, React + Vite frontend:

```bash
cd frontend
npm ci
npm run dev
```

| Service | Local URL |
| :-- | :-- |
| **Frontend app (Vite)** | http://localhost:5173 |
| **Backend API (FastAPI)** | http://127.0.0.1:8000 |
| **Swagger UI** | http://127.0.0.1:8000/docs |
| **Scalar API reference** | http://127.0.0.1:8000/scalar |

### 5 · Verify

```bash
# Backend unit & async SQLite integration tests (72 tests across 17 suites; isolated temp DBs & mocks)
uv run python -m unittest discover -s tests -v

# Frontend ESLint & production Vite bundle check
npm --prefix frontend run lint
npm --prefix frontend run build
```

> [!NOTE]
> **Live deployment architecture:**
> - **Frontend:** React + Vite SPA hosted on **Vercel** (`https://heritagesetu.vercel.app/`) with automatic deployment enabled from GitHub `main` and SPA deep-link rewrites (`frontend/vercel.json`).
> - **Backend & storage:** FastAPI running on **AWS EC2** under **systemd**, backed by **encrypted EBS** storage for SQLite (`heritagesetu.db`), local media (`uploads/`), and the ChromaDB vector store (`rag_index/`).
> - **Edge & TLS:** **Nginx** reverse proxy serving **HTTPS** with automatic **Certbot** certificate renewal and basic Nginx rate limiting on the Cultural Guide endpoint (`/guide/ask`).
> - **Deployment status:** Frontend CI/CD from `main` is active; **backend CI/CD is still planned (not implemented)**.

---

## 📍 Limitations & Roadmap

### 👥 Team & contributions

| Member | GitHub | Focus areas |
| :-- | :-- | :-- |
| **Amit** | [@amit8487](https://github.com/amit8487) | Consumer storefront, catalog & offer comparison, simulated orders, Cultural Guide RAG & ChromaDB pipeline, auth & shared frontend foundation, integrated backend |
| **Sahil** | [@Ahmedisworking](https://github.com/Ahmedisworking) | Seller portal & gallery/avatar management, admin moderation queues, QR provenance, re-verification guardrails, deployment security & CORS, integrated backend |

### Implemented today vs. prototype limitations

- **Auth persistence:** JWT sessions in the React frontend live strictly **in memory** (`AuthContext.jsx`). Refreshing the browser clears the session and asks you to log in again.
- **Simulated checkout & local media:** orders use whole-INR totals with `placed` / `cancelled` states (no payment processor or courier tracking). Avatars and product photos are stored locally under `uploads/` (gitignored), not in external object storage.
- **RAG fallback behavior:**
  - `CURATED_PASSAGES` currently embeds 4 authoritative Varanasi/UP ODOP/GI documents. Out-of-scope queries with zero matching chunks and zero SQL offer matches return an explicit `"Insufficient evidence..."` message instead of guessing.
  - When `ENABLE_EXTERNAL_EMBEDDINGS=false`, ChromaDB is missing, or `corpus_hash` / `embedding_dim` mismatches, retrieval switches to `lexical_fallback` (TF-IDF over chunked passages).
  - When `ENABLE_EXTERNAL_LLM=false` or `ADAPTION_ENABLED=false` (or the Adaption call fails), `generation.py` sets `used_fallback=true` and returns a deterministic grounded summary from SQL offers + retrieved passages.
- **Rate limiting scope:** basic **Nginx rate limiting** is configured at the reverse proxy for the Cultural Guide endpoint (`/guide/ask`); application-layer throttling inside FastAPI and broader endpoint-wide limits are not yet implemented.

### Future roadmap *(planned, not implemented)*

<div align="center">

<img src="./docs/assets/roadmap-vision.svg" alt="HeritageSetu Future Roadmap: Planned Extensions" title="HeritageSetu Future Roadmap: Planned Extensions (Not Implemented)" width="100%" />

</div>

- [ ] **AR/VR virtual temple & ghat experiences:** immersive exploration of Varanasi ghats and UP heritage temples, narrated histories rooted in verified sources, contextual discovery of nearby district crafts and artisans, virtual workshop visits, and 3D/AR product previews.
- [ ] **AI-assisted authenticity review:** automated craft/weave photo and evidence triage, anomaly detection across listing claims, and human-reviewed decision support for admins (never autonomous certification).
- [ ] **Backend CI/CD, object storage & commerce scale:** automated backend CI/CD pipeline (frontend auto-deploy from GitHub `main` is live), managed cloud object storage for media, real payment & international logistics gateways, broader API-wide rate limiting beyond Nginx `/guide/ask` protection, and an expanded district-wide RAG corpus.

---

## 📚 References & Licensing

### Frameworks, tools & AI providers

| Area | Tools |
| :-- | :-- |
| **Frontend** | [React](https://react.dev/) · [React Router](https://reactrouter.com/) · [Vite](https://vite.dev/) · [ESLint](https://eslint.org/) |
| **Backend & storage** | [FastAPI](https://fastapi.tiangolo.com/) · [Uvicorn](https://www.uvicorn.org/) · [Pydantic](https://docs.pydantic.dev/) · [SQLModel](https://sqlmodel.tiangolo.com/) · [SQLAlchemy](https://www.sqlalchemy.org/) · [aiosqlite](https://aiosqlite.omnilib.dev/) · [PyJWT](https://pyjwt.readthedocs.io/) · [pwdlib (Argon2)](https://frankie567.github.io/pwdlib/) · [Segno](https://segno.readthedocs.io/) · [Scalar FastAPI](https://github.com/scalar/scalar) · [uv](https://docs.astral.sh/uv/) |
| **RAG & AI** | [ChromaDB](https://docs.trychroma.com/) · [LangChain Text Splitters](https://python.langchain.com/) · [Google Gemini Embeddings (`gemini-embedding-001`)](https://ai.google.dev/gemini-api/docs/embeddings) · [Adaption (`qwen4-35b-a3b`)](https://adaption.ai/) |

### Official cultural, ODOP & GI references cited in code

- [Geographical Indications Registry, Application No. 99 (Banaras Brocades and Sarees)](https://search.ipindia.gov.in/GIRPublic/Application/Details/99) *(documents regional GI craft recognition only; never certifies individual marketplace items)*
- [One District One Product (ODOP) Uttar Pradesh](https://odopup.in/en) and craft pages: [Banarasi Saree](https://odopup.in/en/product/banarasi-saree) · [Lucknow Chikankari & Zari-Zardozi](https://odopup.in/en/product/chikankari-and-zari-zardozi) · [Moradabad Metal Craft](https://odopup.in/en/product/metal-craft) · [Khurja Ceramic Products](https://odopup.in/en/product/ceramic-products) · [Bhadohi Carpets](https://odopup.in/en/product/carpet) · [Saharanpur Wood Craft](https://odopup.in/en/product/wood-craft) · [Kannauj Perfume](https://odopup.in/en/product/perfume)
- [District Varanasi Official Portal: One District One Product](https://varanasi.nic.in/en/one-district-one-product/)

### Licensing

No separate `LICENSE` file is currently present in the repository. All existing documentation and code attributions are preserved.

---

<div align="center">

**HeritageSetu** · built for **Hack Uttar Pradesh 2026** · by [Amit](https://github.com/amit8487) & [Sahil](https://github.com/Ahmedisworking)

<sub>Connecting Uttar Pradesh's artisans to buyers, with honest provenance.</sub>

</div>