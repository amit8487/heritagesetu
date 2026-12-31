<div align="center">

![HeritageSetu banner showcasing Uttar Pradesh craft traditions including Banarasi silk, Kannauj attar, Moradabad brassware, and Bhadohi carpets](./docs/assets/heritagesetu-readme-banner.png)

# HeritageSetu

### Direct Artisan-to-Buyer ODOP Marketplace, Provenance Records & Grounded Cultural Guide

**Built for Hack Uttar Pradesh 2026 · Track: ODOP + Cultural Heritage**

[![For Judges — Try the Demo](https://img.shields.io/badge/For_Judges-Try_the_Demo-7D3528?style=for-the-badge)](#for-judges--try-the-live-demo)
![React 19 + Vite 8](https://img.shields.io/badge/React_19_+_Vite_8-234638?style=for-the-badge&logo=react&logoColor=white)
![Python 3.14+](https://img.shields.io/badge/Python_3.14%2B-3776AB?style=for-the-badge&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![SQLite + SQLModel](https://img.shields.io/badge/SQLite_+_SQLModel-003B57?style=for-the-badge&logo=sqlite&logoColor=white)
![ChromaDB RAG](https://img.shields.io/badge/ChromaDB_RAG-5B4115?style=for-the-badge)

[For Judges](#for-judges--try-the-live-demo) • [Problem Alignment](#alignment-with-the-odop--cultural-heritage-problem-statement) • [Features by Role](#implemented-features-by-role) • [Architecture](#technical-stack-architecture-data-flow--repository-tree) • [Local Setup](#local-setup-commands--verification) • [Roadmap](#team-prototype-limitations--future-roadmap)

</div>

---

**HeritageSetu** is a full-stack prototype connecting buyers with **Uttar Pradesh One District One Product (ODOP)** artisans through a **craft/design-first marketplace**. Instead of burying regional makers under opaque reseller listings, a single shared craft design (such as *Banarasi Saree*) hosts multiple independent, artisan-specific offers—each with its own price, stock, materials, workshop photos, seller approval status, product evidence review status, and scannable QR provenance record.

### Why HeritageSetu?

- **The Artisan & Buyer Challenge:** Buyers exploring regional UP crafts face fragmented discovery, cannot easily compare offers for the same traditional design across workshops, and frequently encounter vague "GI certified" marketing claims that conflate regional heritage with item-level verification.
- **Who It Serves:**
  1. **Consumers & Heritage Enthusiasts** discovering regional craft stories, comparing multiple artisan offers side by side, placing simulated orders, and querying an evidence-grounded Cultural Guide.
  2. **Regional Artisans & Craft Clusters** managing workshop profiles, listing offers under existing or newly proposed craft designs, uploading product galleries, and tracking orders without exposing buyer PII.
  3. **Platform Reviewers (Admins)** moderating seller identities, seller-proposed designs, and individual product evidence in three strictly separated queues.
- **Shared Craft Design vs. Seller-Specific Offer:** Canonical `CraftDesign` entries hold shared district context, cultural stories, and trusted reference URLs. Approved `Artisan` workshops attach independent `ProductOffer` listings to a design—keeping workshop identity verification separate from individual offer evidence review.

---

## For Judges — Try the Live Demo

### Quick Submission Links

| Resource | Link / Status |
|---|---|
| **Live Website URL** | <!-- TODO: Replace with deployed frontend URL (e.g., Vercel) before Unstop submission --> `TODO: Add deployed Live Demo URL` |
| **Demo Video URL** | <!-- TODO: Replace with recorded demo walkthrough URL before Unstop submission --> `TODO: Add Demo Video URL` |
| **GitHub Repository** | https://github.com/amit8487/heritagesetu |

### Public Synthetic Demo Accounts

All demo accounts below are deterministic synthetic fixtures seeded by [`app/seed.py`](./app/seed.py). There is no dedicated in-app one-click demo-login page; sign in through the standard **Consumer** (`/login`) or **Seller** (`/seller/login`) portals.

| Role | Name & Context | Email | Password | Account Status |
|---|---|---|---|---|
| **Buyer (Consumer)** | Asha Demo Buyer | `asha.buyer.demo@example.com` | `demo-password-synthetic` | Active |
| **Approved Seller 1** | Ravi Weavers (Varanasi · Banarasi Saree) | `ravi.weavers.demo@example.com` | `demo-password-synthetic` | `approved` |
| **Approved Seller 2** | Sharma Handloom (Varanasi · Banarasi Saree) | `sharma.handloom.demo@example.com` | `demo-password-synthetic` | `approved` |
| **Pending Seller** | Kashi Loom Collective (Varanasi · Banarasi Saree) | `kashi.pending.demo@example.com` | `demo-password-synthetic` | `pending` *(gated)* |

> [!NOTE]
> **Admin Access Policy:** Privileged administrator credentials (`DEMO_ADMIN_EMAIL` / `DEMO_ADMIN_PASSWORD`) are intentionally excluded from this public README. Admin moderation workflows (`/admin`, `/admin/sellers`, `/admin/offers`, and Pending Designs) are demonstrated in the demo video and controlled review environments.

### "Try It Yourself" Walkthrough (2–3 Minutes)

The steps below work with both the baseline 7-offer seed (`uv run python -m app.seed`) and the expanded ODOP seed (`uv run python -m app.seed --rich`):

1. **Buyer Flow — Compare Offers & Place a Simulated Order (`/login` → `/crafts/10` → `/offers/101`)**
   - Sign in on `/login` as **`asha.buyer.demo@example.com`** (`demo-password-synthetic`).
   - Open **Explore Crafts** (`/crafts`) and open **Banarasi Saree** (Design `#10`, `/crafts/10`).
   - Compare the two public artisan offers under the same craft design:
     - **Offer `#101`** by **Ravi Weavers** — `₹2,000` · Material: `Silk` · `5` in stock · Evidence status: `pending`
     - **Offer `#102`** by **Sharma Handloom** — `₹2,400` · Material: `Katan Silk` · `4` in stock · Evidence status: `reviewed` *(displayed as `Demo-Reviewed`)*
     - *(Offer `#103` from pending seller `Kashi Loom Collective` is filtered out of public listings until the seller account is approved.)*
   - Open **Offer `#101`** (`/offers/101`), select quantity `1`, and click **Place Order** (`POST /orders`).
   - **Expected result:** The backend computes the INR total in SQL, atomically decrements stock, returns `Order #...` (`status: placed`), and lists the order in **My Orders** (`/orders`). Sign out when done.

2. **Approved Seller Flow — View Seller Orders & Manage Listings (`/seller/login` → `/seller/orders`)**
   - Sign in on `/seller/login` as **`ravi.weavers.demo@example.com`** (`demo-password-synthetic`).
   - Open **Orders** (`/seller/orders`) to inspect the buyer's line item for **Offer `#101`** (`quantity`, `unit_price_inr`, `line_total_inr`). Notice **zero buyer PII** (no buyer name or email) is exposed to sellers.
   - Open **My Products** (`/seller/products`) to adjust stock/price, toggle listing visibility (`Listed` / `Delisted`), or manage offer photos (up to 6 JPEG/PNG/WebP images, `<= 5 MB` each). Note that proof-bearing edits (title, material, evidence summary, or photo add/delete) reset `product_evidence_status` to `pending`, while price, stock, and visibility edits preserve prior review status. Sign out when done.
   - *(Optional gating check: sign in as pending seller `kashi.pending.demo@example.com` to confirm **My Profile** (`/seller/profile`) stays accessible while **My Products**, **Add New Product**, and **Orders** remain locked by `SellerGateGuard`.)*

3. **Cultural Guide & QR Provenance (`/guide` & `/verify/demo-101`)**
   - Open **Cultural Guide** (`/guide`) and ask `"How are Banarasi silk sarees woven in Varanasi?"`, `"Show Banarasi saree offers under ₹2200."`, or `"Is offer 101 verified?"`.
   - **Expected result:** Grounded response with clickable source citations, live SQL `matched_offers` (for offer-focused questions), honest retrieval/fallback badges, and an explicit GI non-certification disclaimer.
   - Open `/verify/demo-101` (and `/verify/demo-102`) to view the public provenance dossier, separate **Seller Account Approval** vs. **Product Evidence Review** badges, live availability status, non-certification notice, and the scannable PNG QR rendered by `GET /verify/{public_id}/qr`.

> [!IMPORTANT]
> **Demo Notice:** All seeded artisans, buyers, evidence reviews (`demo-reviewed`), and orders are **synthetic hackathon fixtures**. Checkout is simulated (`placed` / `cancelled`) with **no real payment gateway or shipping integration**. Free or ephemeral demo hosting environments may reset SQLite state periodically.

---

## Alignment with the ODOP + Cultural Heritage Problem Statement

> *"Uttar Pradesh is the cultural heartbeat of India—from Varanasi silk weaving and Bhadohi carpets to Kannauj perfumery and Moradabad brassware. Build next-gen digital provenance systems, direct artisan-to-global commerce platforms, AR/VR virtual temple and ghat experiences, and AI-powered authenticity verifiers."*

| Problem Statement Pillar | HeritageSetu Status | Truthful Implementation / Roadmap Scope |
|---|---|---|
| **Direct Artisan-to-Buyer Commerce** | ✅ **Implemented (Prototype)** | Multi-artisan offer comparison per craft design, consumer registration/login, atomic SQLite INR ordering, seller order isolation, and local media galleries. *Not yet a global shipping, tax, or payment-gateway platform.* |
| **Digital Provenance System** | ✅ **Implemented (Prototype)** | Unique `public_provenance_id` per offer, `Segno` PNG QR codes encoding `{PUBLIC_BASE_URL}/verify/{public_id}`, live availability resolution (`available`, `out_of_stock`, `unavailable_delisted`, `unavailable_seller_pending`, `revoked_seller_rejected`), and manual admin review audit metadata. |
| **AI-Enabled Cultural Discovery** | ✅ **Implemented (Cultural Guide RAG)** | Multi-turn Cultural Guide (`POST /guide/ask`) combining curated UP cultural passages (ChromaDB + Google embeddings or TF-IDF lexical fallback) with live SQL offer facts and Adaption Qwen synthesis (or deterministic extractive fallback). *Does not physically verify products.* |
| **AR/VR Virtual Temple & Ghat Experiences** | 🚧 **Planned — Future Roadmap** | **Not implemented in the current prototype.** Planned: immersive virtual walkthroughs of UP temples and ghats (e.g., Varanasi), narrated cultural histories grounded in verified sources, contextual discovery of nearby local crafts and artisans, virtual craft workshops, and 3D/AR product previews to deepen cultural discovery and artisan market access while respecting cultural context. |
| **AI-Powered Authenticity Verifiers** | 🚧 **Planned — Future Roadmap** | **Not implemented in the current prototype.** Current verification is manual admin review of seller credentials and synthetic offer evidence. Planned: AI-assisted evidence & weave/craft image analysis, anomaly/inconsistency detection, and human-reviewed decision support—never automated certification or absolute certainty without verified evidence. |

---

## Implemented Features by Role

### Consumer (Public & Authenticated)
- **Editorial Storefront & ODOP Catalog:** Home showcase (`/`), category hub (`/crafts`), district/craft filtering, search (`/crafts?q=`), documentary craft category views (`/crafts/category/:craftSlug`), and design detail pages (`/crafts/:designId`) with cultural stories and source links. *(Expanded `--rich` seed covers Banarasi Saree, Lucknow Chikankari, Moradabad Brassware, Khurja Pottery, Bhadohi Carpet, Saharanpur Wood Carving, and Kannauj Attar.)*
- **Multi-Artisan Offer Comparison:** Compare approved sellers' listed offers under one design (`/designs/{design_id}/offers`) with whole-INR min/max price filtering, sorting, and stock visibility.
- **Transactional Ordering (`/offers/:offerId`, `/orders`, `/orders/:orderId`):** Authenticated consumers (`POST /orders`) place orders with server-derived `unit_price_inr` and `total_inr` and atomic conditional stock decrement (`409 Conflict` if insufficient stock). Strict order ownership (`403 Forbidden` on other consumers' orders).
- **Public Artisan Profiles:** View artisan story, district, craft, avatar, and verification status by UUID4 (`GET /artisans/{artisan_public_id}`) without email or password fields.

### Seller (Artisan Portal — `/seller/*`)
- **Onboarding & Gating:** Register via `POST /auth/register/seller` (starts `verification_status=pending`). `SellerGateGuard` locks `/seller/products`, `/seller/products/new`, `/seller/offers/*`, and `/seller/orders` for `pending` or `rejected` sellers, while keeping **Overview** (`/seller`) and **My Profile** (`/seller/profile`) unlocked so artisans can inspect review notes and update details to reapply.
- **Profile & Avatar Management (`GET/PATCH /seller/me`, `PUT/DELETE /seller/me/avatar`):** Upload or remove 2 MB JPEG/PNG/WebP avatars (validated by magic bytes). Editing `name`, `district`, `craft`, or `credential_summary` resets `verification_status` to `pending` and clears prior review metadata; editing `personal_story` or avatar does not.
- **Offer, New Design & Gallery Management:**
  - Create offers under existing approved designs (`POST /seller/offers`) or propose a genuinely new `CraftDesign` + initial `ProductOffer` atomically (`POST /seller/products/new`, subject to duplicate checks and admin design approval).
  - Paginated inventory (`GET /seller/offers`) with `status` and `is_listed` visibility filters.
  - Multi-photo gallery (`POST/PATCH/DELETE /seller/offers/{offer_id}/images*`, up to 6 photos, `<= 5 MB` each).
  - **Re-verification guardrail:** Editing `title`, `material`, `image_url`, or `evidence_summary`, or adding/deleting gallery photos resets `product_evidence_status` to `pending`; editing `price_inr`, `stock`, `is_listed`, or reordering/setting cover preserves prior evidence review status.
- **Seller-Scoped Orders (`GET /seller/orders`):** View order line items (`order_id`, `offer_id`, `offer_title`, `quantity`, `unit_price_inr`, `line_total_inr`, `order_status`, `created_at`) with **zero consumer PII**.

### Admin Moderation Console (`/admin/*`)
- **Three Independent Queues:**
  1. **Seller Queue (`/admin/sellers`):** Inspect pending artisans by UUID4 `public_id` and approve/reject (`PATCH /admin/sellers/{seller_public_id}/verify`) with mandatory non-blank reason, UTC `reviewed_at`, and `reviewer_id`. **Never auto-verifies product offers.**
  2. **Offer Evidence Queue (`/admin/offers`):** Paginated pending offer evidence review (`PATCH /admin/offers/{offer_id}/verify`), marking offers `reviewed` (public label `demo-reviewed`) or `rejected`.
  3. **Pending Designs Queue (Tab on `/admin`):** Review seller-submitted craft designs (`PATCH /admin/designs/{design_id}/verify`) before they appear in the public catalog, without auto-verifying attached offers.

### Cultural Guide (RAG — `/guide`)
- **Hybrid Retrieval & Grounded Synthesis (`POST /guide/ask`):** Combines semantic retrieval over curated HTTPS ODOP/GI passages in **ChromaDB** (`cosine` HNSW) with live **SQLite** offer facts (`product_offers` joined with approved `artisans` and `craft_designs`).
- **Actor-Bound Conversation Memory:** Persists turns in `guide_conversations` and `guide_messages` (`owner_key` prevents cross-user access with `403`, bounded to `RAG_MEMORY_MAX_TURNS=8` with summary compaction) and resolves follow-up pronouns before retrieval (`needs_clarification=true` when ambiguous with no prior topic).
- **Honest Fallbacks:** Automatically falls back to in-memory TF-IDF lexical retrieval (`retrieval_mode="lexical_fallback"`) when external embeddings or ChromaDB are unavailable/stale, and to a deterministic extractive summary (`used_fallback=true`) when external LLM generation is disabled or errors.

### QR Provenance & Verification (`/verify/:publicId`)
- **Live Provenance & Scannable QR (`GET /verify/{public_id}`, `GET /verify/{public_id}/qr`):** Renders in-memory PNG QR codes via `Segno` pointing strictly to trusted `{PUBLIC_BASE_URL}/verify/{public_id}` (never trusting the request `Host` header). Computes live `is_purchasable` and `availability_status` (`available`, `out_of_stock`, `unavailable_delisted`, `unavailable_seller_pending`, `revoked_seller_rejected`).

> [!WARNING]
> **Critical Trust & Verification Boundaries:**
> - **Seller approval does not certify individual products.**
> - **A QR code alone does not prove physical authenticity.**
> - **The RAG Cultural Guide does not authenticate physical items.**
> - **Demo orders do not process real payments.**

---

## Technical Stack, Architecture, Data Flow & Repository Tree

### Verified Technology Stack

| Layer | Technologies (Source-Verified) | Role |
|---|---|---|
| **Frontend SPA** | React `19.3.1`, React Router `7.18.8`, Vite `8.4.5`, CSS Modules (`--hs-*` tokens), ESLint `10` | Consumer storefront, Buyer orders, Seller portal, Admin console, Cultural Guide, Provenance pages |
| **Backend API** | Python `3.14+` (`uv`), FastAPI, Uvicorn, Pydantic v2 (`extra="forbid"`), Scalar FastAPI | Modular REST API (`/docs`, `/scalar`), lifespan security validation, static `/uploads` mount |
| **Auth & Security** | PyJWT (`HS256`), `pwdlib[argon2]`, `CORSMiddleware` (strict explicit origins), `dependencies.py` | Role-disambiguated JWT (`consumer`, `seller`, `admin`), Argon2 password hashing, UUID4 `public_id`s |
| **Database & Media** | SQLModel, SQLAlchemy Async, SQLite (`aiosqlite`, `PRAGMA foreign_keys=ON`), `aiofiles` | 9 relational tables, atomic stock updates, idempotent startup DDL & `.bak` migration CLI, local magic-byte-verified image uploads |
| **AI / RAG** | ChromaDB (`PersistentClient`, cosine HNSW), `langchain-text-splitters`, `httpx`, `adaption` (`qwen4-35b-a3b`), Google `gemini-embedding-001` (or OpenAI-compatible) | Curated ODOP/GI passage chunking, semantic + lexical retrieval, SQL-grounded synthesis, conversation memory |
| **Provenance** | `Segno` | In-memory PNG QR rendering anchored to `PUBLIC_BASE_URL` |

### System Architecture

![HeritageSetu Integrated System Architecture](./docs/assets/architecture.svg "HeritageSetu Integrated System Architecture")

*Shows the implemented React 19 SPA portals (`frontend/`), FastAPI security/CORS/router/service layers (`app/`), SQLite + local disk (`uploads/`, `rag_index/`), and flag-gated external embedding/LLM APIs.*

### Application Data & Verification Flows

![HeritageSetu Application Data and Verification Flows](./docs/assets/data-flow.svg "HeritageSetu Application Data and Verification Flows")

*Illustrates the request-to-SQLite atomic order lifecycle and seller PII isolation, independent seller/product/design review and re-verification reset rules, and live QR provenance resolution.*

### Cultural Guide RAG Architecture

![HeritageSetu Cultural Guide RAG Architecture](./docs/assets/rag-workflow.svg "HeritageSetu Cultural Guide RAG Architecture")

*Separates Offline Ingestion (`app.rag.reindex` → ChromaDB) from Online Query (`POST /guide/ask` → SQLite memory + ChromaDB vectors + live SQLite offers + Adaption Qwen) and documents implemented lexical/extractive fallbacks.*

### Database Entity-Relationship Diagram (9 SQLModel Tables)

![HeritageSetu SQLModel Database Schema](./docs/assets/database.svg "HeritageSetu SQLModel Database Schema")

*Exact schema from `app/models/*` and `app/database.py`: internal integer PK/FK joins (`*_id`), immutable UUID4 `public_id`s on `consumers` and `artisans`, opaque `public_provenance_id` on `product_offers`, `product_offer_images`, seller-submitted `craft_designs`, and actor-bound `guide_conversations` / `guide_messages`.*

### Repository & Module Structure

![HeritageSetu Repository and Module Structure](./docs/assets/module-structure.svg "HeritageSetu Repository and Module Structure")

*Dependency map linking frontend routes, layouts, shared auth/fetch client, and ownership-aligned feature modules with backend routers, services, models, RAG modules, tests, and docs.*

<details>
<summary><b>View compact repository tree</b></summary>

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
<summary><b>View implemented REST API endpoints</b></summary>

> **ID Conventions:** Public consumer & artisan identities expose **UUID4 `public_id`** (`artisan_public_id` / `seller_public_id`). Catalog, offer, design, and order routes use integer **`design_id`**, **`offer_id`**, **`order_id`**. Public QR provenance uses opaque **`public_provenance_id`** (e.g., `demo-101`, `offer-<hex>`).

| Group | Method & Path | Auth / Role | Purpose |
|---|---|---|---|
| **Auth** | `POST /auth/register/consumer` | Public | Register buyer (returns UUID4 `public_id`) |
| **Auth** | `POST /auth/register/seller` | Public | Register artisan (`verification_status=pending`) |
| **Auth** | `POST /auth/login` | Public | Role-disambiguated JWT login (`consumer`, `seller`/`artisan`, `admin`) |
| **Consumer** | `GET /designs`, `GET /designs/{design_id}` | Public | Browse approved craft designs (`?district=&craft=`) & cultural stories |
| **Consumer** | `GET /designs/{design_id}/offers`, `GET /offers/{offer_id}` | Public | Compare & inspect listed offers from approved sellers (`?min_price_inr=&max_price_inr=`) |
| **Consumer** | `GET /artisans/{artisan_public_id}` | Public | Public artisan profile by UUID4 (no email/credentials) |
| **Orders** | `POST /orders`, `GET /orders/me`, `GET /orders/{order_id}` | Consumer JWT | Atomic stock decrement, SQL-derived INR totals, owner-scoped order history |
| **Seller** | `GET /seller/me`, `PATCH /seller/me`, `PUT/DELETE /seller/me/avatar` | Seller JWT | View/edit profile (identity/credential edits reset to `pending`) & 2 MB avatar upload |
| **Seller** | `GET /seller/offers`, `GET /seller/offers/{offer_id}`, `PATCH /seller/offers/{offer_id}` | Seller JWT | Paginated owned offers (`?limit=&offset=&status=&is_listed=`) & updates |
| **Seller** | `POST /seller/offers`, `POST /seller/products/new` | Approved Seller JWT | Publish offer or submit new craft design + initial offer (`403` if pending/rejected) |
| **Seller** | `POST /seller/offers/{id}/images`, `PATCH .../order`, `PATCH .../{img}/cover`, `DELETE .../{img}` | Seller JWT (Owner) | Multi-photo gallery (max 6 photos, `<= 5 MB` JPEG/PNG/WebP) |
| **Seller** | `GET /seller/orders` | Seller JWT | Seller-scoped order line items with zero consumer PII |
| **Admin** | `GET /admin/sellers/pending`, `GET /admin/sellers/{uuid}`, `PATCH .../verify` | Admin JWT | Seller identity review queue (UUID4) |
| **Admin** | `GET /admin/offers/pending`, `GET /admin/offers/{id}`, `PATCH .../verify` | Admin JWT | Offer evidence review queue (`reviewed` → `demo-reviewed` or `rejected`) |
| **Admin** | `GET /admin/designs/pending`, `GET /admin/designs/{id}`, `PATCH .../verify` | Admin JWT | Seller-submitted craft design review queue |
| **Provenance** | `GET /verify/{public_id}`, `GET /verify/{public_id}/qr` | Public | Public provenance dossier & Segno PNG QR (`PUBLIC_BASE_URL`) |
| **Guide** | `POST /guide/ask` | Public / Optional JWT | Cultural & SQL offer Q&A with ChromaDB search, memory & fallbacks |
| **Docs & Health** | `GET /docs`, `GET /scalar`, `GET /heritagesetu/new`, `GET /heritagesetu/sahil` | Public | Interactive OpenAPI & Scalar docs + starter health routes |

</details>

---

## Local Setup, Commands & Verification

### Prerequisites
- **Python `>=3.14`** (`.python-version` specifies `3.14`) and **[uv](https://docs.astral.sh/uv/)**
- **Node.js & npm** (for `frontend/` Vite + React 19 app)

### 1. Backend Dependencies & Environment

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
> **Safe Configuration:** Never commit `.env` or place real secrets in `frontend/.env` (`VITE_*` variables are bundled into browser JS). In `development` mode, `JWT_SECRET_KEY` and `CORS_ALLOWED_ORIGINS` (`http://localhost:5173`, `http://127.0.0.1:5173`, `3000`) have local defaults. In `staging`, `production`, or `demo` modes, `app/core/config.py` strictly requires a random 32+ char `JWT_SECRET_KEY`, non-`.demo` `DEMO_ADMIN_EMAIL`, 12+ char `DEMO_ADMIN_PASSWORD`, explicit `CORS_ALLOWED_ORIGINS`, and `PUBLIC_BASE_URL` (plus `ENABLE_PUBLIC_DEMO=true` when `APP_ENV=demo`).

<details>
<summary><b>View all environment variables (.env.example &amp; frontend/.env.example)</b></summary>

| File | Variable | Default / Placeholder | Purpose |
|---|---|---|---|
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

### 2. Initialize & Seed the Database

```bash
# Default 7-offer local buy/sell demo dataset (Banarasi Saree, Bhadohi Carpet, Kannauj Attar, Moradabad Brassware)
uv run python -m app.seed

# OR expanded 7-category / 19-design / 11-artisan / 36-offer ODOP catalog
uv run python -m app.seed --rich
```

*(If upgrading an older pre-UUID SQLite database, run the backup-creating migration CLI first: `uv run python -m app.migrations.migrate_public_ids --db heritagesetu.db`.)*

### 3. Build the ChromaDB Semantic Index (Optional)

When `ENABLE_EXTERNAL_EMBEDDINGS=true` and `EMBEDDING_API_KEY` are configured in `.env`, build the ChromaDB index:

```bash
uv run python -m app.rag.reindex
```

*(Without external keys, `/guide/ask` works out of the box using the built-in TF-IDF lexical fallback and grounded SQL/extractive summary.)*

### 4. Start Backend & Frontend Dev Servers

In terminal 1 (API server):

```bash
uv run uvicorn app.main:app --reload
```

In terminal 2 (React + Vite frontend):

```bash
cd frontend
npm ci
npm run dev
```

| Service | Local URL |
|---|---|
| **Frontend App (Vite)** | http://localhost:5173 |
| **Backend API (FastAPI)** | http://127.0.0.1:8000 |
| **Swagger UI** | http://127.0.0.1:8000/docs |
| **Scalar API Reference** | http://127.0.0.1:8000/scalar |

### 5. Verification Commands

```bash
# Backend unit & async SQLite integration tests (72 tests across 17 suites; uses isolated temp DBs & mocks)
uv run python -m unittest discover -s tests -v

# Frontend ESLint & production Vite bundle check
npm --prefix frontend run lint
npm --prefix frontend run build
```

> **Planned Cloud Deployment Topology (Not Yet Deployed):** Production hosting is planned as **FastAPI + persistent SQLite/uploads/ChromaDB volume on AWS EC2 / EBS**, paired with the **React/Vite frontend on Vercel** (with `PUBLIC_BASE_URL` and `CORS_ALLOWED_ORIGINS` pointed at the Vercel origin).

---

## Team, Prototype Limitations & Future Roadmap

### Team & Contributions

| Member | GitHub | Focus Areas |
|---|---|---|
| **Amit** | [@amit8487](https://github.com/amit8487) | Consumer storefront, catalog & offer comparison, simulated orders, Cultural Guide RAG & ChromaDB pipeline, auth & shared frontend foundation, integrated backend |
| **Sahil** | [@Ahmedisworking](https://github.com/Ahmedisworking) | Seller portal & gallery/avatar management, Admin moderation queues, QR provenance, re-verification guardrails, deployment security & CORS, integrated backend |

### Implemented Today vs. Prototype Limitations & Fallbacks

- **Prototype Scope & Auth Persistence:** JWT sessions in the React frontend are held strictly **in memory** (`AuthContext.jsx`)—refreshing the browser clears the session and prompts re-login.
- **Simulated Checkout & Local Media:** Orders use whole-INR totals with `placed`/`cancelled` states (no real payment processor or courier tracking). Uploaded avatars and product photos are stored locally under `uploads/` (gitignored) rather than external object storage.
- **Actual RAG Fallback Behavior:**
  - `CURATED_PASSAGES` currently embeds 4 authoritative Varanasi/UP ODOP/GI documents; out-of-scope queries with zero matching chunks and zero SQL offer matches return an explicit `"Insufficient evidence..."` message instead of guessing.
  - When `ENABLE_EXTERNAL_EMBEDDINGS=false`, ChromaDB is missing, or `corpus_hash`/`embedding_dim` mismatches, retrieval switches to `lexical_fallback` (TF-IDF over chunked passages).
  - When `ENABLE_EXTERNAL_LLM=false` or `ADAPTION_ENABLED=false` (or the Adaption call fails), `generation.py` sets `used_fallback=true` and returns a deterministic grounded summary from SQL offers + retrieved passages.
- **No API Rate Limiting:** Request throttling is not yet implemented at the FastAPI layer.

### Future Roadmap (`Planned — Not Implemented`)

![HeritageSetu Future Roadmap — Planned Extensions](./docs/assets/roadmap-vision.svg "HeritageSetu Future Roadmap — Planned Extensions (Not Implemented)")

- [ ] **AR/VR Virtual Temple & Ghat Experiences (`Planned`):** Immersive virtual exploration of Varanasi ghats and UP heritage temples, narrated histories rooted in verified sources, contextual discovery of nearby district crafts and artisans, virtual workshop visits, and 3D/AR product previews.
- [ ] **AI-Assisted Authenticity Review (`Planned`):** Automated craft/weave photo and evidence triage, anomaly/inconsistency detection across listing claims, and human-reviewed decision support for admins (never autonomous certification).
- [ ] **Production Deployment & Commerce Scale (`Planned`):** FastAPI on AWS EC2/EBS + React frontend on Vercel, managed cloud object storage for media, real payment & international logistics gateways, API rate limiting, and expanded district-wide RAG corpus.

---

## Attribution, References & Licensing

### Frameworks, Tools & AI Providers
- **Frontend:** [React](https://react.dev/), [React Router](https://reactrouter.com/), [Vite](https://vite.dev/), [ESLint](https://eslint.org/)
- **Backend & Storage:** [FastAPI](https://fastapi.tiangolo.com/), [Uvicorn](https://www.uvicorn.org/), [Pydantic](https://docs.pydantic.dev/), [SQLModel](https://sqlmodel.tiangolo.com/), [SQLAlchemy](https://www.sqlalchemy.org/), [aiosqlite](https://aiosqlite.omnilib.dev/), [PyJWT](https://pyjwt.readthedocs.io/), [pwdlib (Argon2)](https://frankie567.github.io/pwdlib/), [Segno](https://segno.readthedocs.io/), [Scalar FastAPI](https://github.com/scalar/scalar), [uv](https://docs.astral.sh/uv/)
- **RAG & AI:** [ChromaDB](https://docs.trychroma.com/), [LangChain Text Splitters](https://python.langchain.com/), [Google Gemini Embeddings (`gemini-embedding-001`)](https://ai.google.dev/gemini-api/docs/embeddings), [Adaption (`qwen4-35b-a3b`)](https://adaption.ai/)

### Official Cultural, ODOP & GI References Cited in Code
- [Geographical Indications Registry — Application No. 99 (Banaras Brocades and Sarees)](https://search.ipindia.gov.in/GIRPublic/Application/Details/99) *(documents regional GI craft recognition only; never certifies individual marketplace items)*
- [One District One Product (ODOP) Uttar Pradesh](https://odopup.in/en) & craft pages: [Banarasi Saree](https://odopup.in/en/product/banarasi-saree), [Lucknow Chikankari & Zari-Zardozi](https://odopup.in/en/product/chikankari-and-zari-zardozi), [Moradabad Metal Craft](https://odopup.in/en/product/metal-craft), [Khurja Ceramic Products](https://odopup.in/en/product/ceramic-products), [Bhadohi Carpets](https://odopup.in/en/product/carpet), [Saharanpur Wood Craft](https://odopup.in/en/product/wood-craft), [Kannauj Perfume](https://odopup.in/en/product/perfume)
- [District Varanasi Official Portal — One District One Product](https://varanasi.nic.in/en/one-district-one-product/)

### Licensing
No separate `LICENSE` file is currently present in the repository. All existing documentation and code attributions are preserved; built for **Hack Uttar Pradesh 2026**.
