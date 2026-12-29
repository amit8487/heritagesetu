<div align="center">

![HeritageSetu](./docs/assets/heritagesetu-readme-banner.png)

# 🪔 HeritageSetu

### One District One Product (ODOP) & Cultural Heritage Marketplace

**Backend prototype for Hack Uttar Pradesh 2026**

![Python 3.14+](https://img.shields.io/badge/Python-3.14%2B-3776AB?style=for-the-badge&logo=python&logoColor=white) ![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white) ![SQLite](https://img.shields.io/badge/SQLite-003B57?style=for-the-badge&logo=sqlite&logoColor=white) ![Status: Prototype](https://img.shields.io/badge/Status-Prototype-F59E0B?style=for-the-badge)

[Quick Start](#-quick-start) • [Features](#-features--status) • [Architecture](#-architecture) • [API](#-api-reference) • [Demo](#-demo-scenario) • [Team](#-team)

</div>

---

HeritageSetu connects verified regional artisans directly with buyers through transparent offer comparison, separate seller and product evidence workflows, scannable QR provenance pages and a grounded cultural RAG guide.

## 🎯 Problem & Solution

**The problem.** Buyers of local ODOP crafts struggle to compare artisan offers transparently, tell seller identity checks apart from product-level verification, or find verified cultural context free of marketing claims and fabricated authenticity guarantees.

**The solution.** A FastAPI + SQLModel backend built around three roles:

| Role | What they can do |
|---|---|
| 🛒 **Buyers** | Browse ODOP craft designs, compare offers from approved sellers, place transactional orders, inspect QR provenance records and ask the cultural guide |
| 🧵 **Artisans (Sellers)** | Manage profiles, publish offers with evidence summaries and view only their own orders, with no consumer PII |
| 🛡️ **Admins** | Verify seller identities and review synthetic product evidence separately; verification resets automatically when material claims or credentials change |

## ✨ Features & Status

| Capability | Status | Notes |
|---|---|---|
| FastAPI REST API + OpenAPI `/docs` + `/scalar` | ✅ Implemented | Modular routers mounted via `app/api/master_router.py` |
| Role-aware JWT Auth + Argon2 Hashing + UUID4 Public IDs | ✅ Implemented | `pwdlib[argon2]`, PyJWT, `public_id` on consumers & artisans + SQLite migration CLI |
| ODOP Catalog, Offer Comparison & Atomic Orders | ✅ Implemented | SQL-derived pricing, conditional stock decrement, strict order ownership |
| Seller Portal & Re-verification Guardrails | ✅ Implemented | Profile/offer management, `GET /seller/offers`, `GET /seller/orders` (no PII), auto-reset on material edits |
| Admin Verification Queues | ✅ Implemented | Separate seller approval (UUID4) and offer evidence review (`GET /admin/offers/pending`) |
| QR Provenance (`Segno` PNG + `/verify/{public_id}`) | ✅ Implemented | Trusted `PUBLIC_BASE_URL`, explicit unavailable/revoked notices, non-certification disclaimer |
| Semantic RAG Cultural Guide + Memory | ✅ Implemented | ChromaDB cosine search, Google `gemini-embedding-001`, Adaption `qwen4-35b-a3b`, `GuideConversation` memory, offline lexical fallback |
| Deployment Security & CORS | ✅ Implemented | Strict `APP_ENV` validation + explicit `CORSMiddleware` origins |
| React + Vite Consumer/Seller/Admin Frontend | 🚧 Planned | Backend CORS and API contracts ready for separate frontend |
| Real Payment Gateway, Logistics & Rate Limiting | 🚧 Planned | Demo uses synthetic merchants, integer INR totals, and simulated `placed` orders |

## 🧰 Tech Stack

| Layer | Technologies | Used for |
|---|---|---|
| **⚙️ Runtime** | ![Python 3.14+](https://img.shields.io/badge/Python_3.14%2B-3776AB?style=flat-square&logo=python&logoColor=white) ![uv](https://img.shields.io/badge/uv-DE5FE9?style=flat-square&logo=uv&logoColor=white) | Language and package manager |
| **🌐 API** | ![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white) ![Uvicorn](https://img.shields.io/badge/Uvicorn-2A308B?style=flat-square&logo=gunicorn&logoColor=white) ![Pydantic](https://img.shields.io/badge/Pydantic-E92063?style=flat-square&logo=pydantic&logoColor=white) | REST API, ASGI server, settings and validation |
| **📘 API Docs** | ![OpenAPI](https://img.shields.io/badge/OpenAPI-6BA539?style=flat-square&logo=openapiinitiative&logoColor=white) ![Swagger UI](https://img.shields.io/badge/Swagger_UI-5A8F00?style=flat-square&logo=swagger&logoColor=white) ![Scalar](https://img.shields.io/badge/Scalar-1A1A1A?style=flat-square&logo=scalar&logoColor=white) | Interactive reference at `/docs` and `/scalar` |
| **💾 Data** | ![SQLModel](https://img.shields.io/badge/SQLModel-7E56C2?style=flat-square) ![SQLAlchemy](https://img.shields.io/badge/SQLAlchemy-D71F00?style=flat-square&logo=sqlalchemy&logoColor=white) ![SQLite (aiosqlite)](https://img.shields.io/badge/SQLite_(aiosqlite)-003B57?style=flat-square&logo=sqlite&logoColor=white) | Async ORM and database |
| **🔐 Security** | ![JWT](https://img.shields.io/badge/JWT-000000?style=flat-square&logo=jsonwebtokens&logoColor=white) ![Argon2 (pwdlib)](https://img.shields.io/badge/Argon2_(pwdlib)-4B5563?style=flat-square) | Authentication and password hashing |
| **🧠 AI / RAG** | ![Gemini Embeddings](https://img.shields.io/badge/Gemini_Embeddings-8E75B2?style=flat-square&logo=googlegemini&logoColor=white) ![Qwen (Adaption)](https://img.shields.io/badge/Qwen_(Adaption)-615CED?style=flat-square&logo=qwen&logoColor=white) ![ChromaDB](https://img.shields.io/badge/ChromaDB-FC521F?style=flat-square) ![LangChain](https://img.shields.io/badge/LangChain-1C3C3C?style=flat-square&logo=langchain&logoColor=white) | Embeddings, generation, vector search, text splitting |
| **🔳 Provenance** | ![Segno QR](https://img.shields.io/badge/Segno_QR-0F766E?style=flat-square) | In-memory PNG QR rendering |

## 🧩 Architecture

### System Overview

![HeritageSetu System Architecture](./docs/assets/architecture.svg "HeritageSetu System Architecture")

### End-to-End Data & Verification Flow

![HeritageSetu End-to-End Demo and Provenance Data Flow](./docs/assets/data-flow.svg "End-to-End Demo and Provenance Data Flow")

### Cultural RAG & Grounded Generation

![HeritageSetu Cultural RAG Indexing and Per-Request Workflow](./docs/assets/rag-workflow.svg "Cultural RAG Indexing and Per-Request Workflow")

### Database Schema

![HeritageSetu SQLModel Entity-Relationship Diagram](./docs/assets/database.svg "HeritageSetu SQLModel Entity-Relationship Diagram")

## 📁 Project Structure

<details>
<summary><b>View module layout</b></summary>

```text
app/
├── main.py                        # FastAPI app factory, lifespan security checks, CORSMiddleware, /scalar
├── database.py                    # Shared async SQLite engine (PRAGMA foreign_keys=ON), get_session, init_db
├── seed.py                        # Idempotent synthetic demo dataset (Design 10, Offers 101–103)
├── api/
│   ├── dependencies.py            # get_session, get_current_consumer, get_current_artisan, require_admin, GuidePrincipal
│   ├── master_router.py           # Mounts all feature routers
│   └── router/                    # auth, consumer, seller, admin, provenance, guide, endpoint
├── core/
│   ├── config.py                  # Settings, APP_ENV validation, CORS origins, RAG & security env settings
│   └── security.py                # Argon2 password hashing & PyJWT encode/decode
├── migrations/
│   └── migrate_public_ids.py      # Idempotent SQLite UUID4 public_id backfill + backup CLI
├── models/                        # SQLModel tables (consumer, artisan, craft_design, product_offer, order, guide_memory)
├── rag/
│   ├── embeddings.py              # Google Gemini embedding client (gemini-embedding-001)
│   ├── retrieval.py               # ChromaDB indexing/cosine search + lexical fallback
│   ├── reindex.py                 # CLI entrypoint for ChromaDB corpus reindexing
│   └── generation.py              # Grounded SQL + RAG synthesis via Adaption Qwen + offline fallback
├── schemas/                       # Pydantic request/response contracts
└── services/                      # Business logic (auth, consumer, order, seller, admin, provenance, guide_memory)
docs/assets/                       # Self-contained animated SVG architecture & flow diagrams
tests/                             # Unit and real async SQLite integration tests
```

</details>

## 🔌 API Reference

> [!NOTE]
> **ID Conventions:** Public user/seller routes expose **UUID4 `public_id`** (`artisan_public_id` / `seller_public_id`). Catalog, order, and offer endpoints use integer **`design_id`**, **`offer_id`**, **`order_id`**. Public QR verification uses **`public_provenance_id`** (e.g., `demo-101`, `offer-<hex>`).

<details>
<summary><b>Authentication, Public Catalog & Orders</b></summary>

| Method | Path | Auth / Role | Purpose |
|---|---|---|---|
| `POST` | `/auth/register/consumer` | Public | Register a new buyer account (returns UUID4 `public_id`) |
| `POST` | `/auth/register/seller` | Public | Register an artisan seller (`verification_status=pending`, UUID4 `public_id`) |
| `POST` | `/auth/login` | Public | Authenticate `consumer`, `seller`/`artisan`, or `admin` and return JWT |
| `GET` | `/designs` | Public | List ODOP craft designs (optional `?district=&craft=`) |
| `GET` | `/designs/{design_id}` | Public | Get cultural story and trusted source references |
| `GET` | `/designs/{design_id}/offers` | Public | Compare approved sellers' offers (`?min_price_inr=&max_price_inr=`) |
| `GET` | `/offers/{offer_id}` | Public | Inspect single public offer from an approved seller (`artisan_public_id` UUID4) |
| `GET` | `/artisans/{artisan_public_id}` | Public | Public artisan profile by UUID4 (no email or private auth fields) |
| `POST` | `/orders` | Consumer JWT | Place transactional order with SQL-derived prices & atomic stock decrement |
| `GET` | `/orders/me` | Consumer JWT | List authenticated buyer's own orders |
| `GET` | `/orders/{order_id}` | Consumer JWT | Inspect owned order (`403` for other consumers) |

</details>

<details>
<summary><b>Seller Portal, Admin Review, Provenance & Cultural Guide</b></summary>

| Method | Path | Auth / Role | Purpose |
|---|---|---|---|
| `GET` | `/seller/me` | Seller JWT | View authenticated seller profile and verification status |
| `PATCH` | `/seller/me` | Seller JWT | Edit profile (`name`/`district`/`craft`/`credential_summary` resets to `pending`; `personal_story` does not) |
| `GET` | `/seller/offers` | Seller JWT | Paginated list of seller's own offers (`?limit=20&offset=0&status=`) |
| `POST` | `/seller/offers` | Approved Seller JWT | Publish new offer (`403` if pending/rejected; evidence starts `pending`) |
| `PATCH` | `/seller/offers/{offer_id}` | Seller JWT (Owner) | Update offer (proof-bearing edits reset evidence to `pending`; price/stock preserves review) |
| `GET` | `/seller/orders` | Seller JWT | List seller's order line items with zero consumer PII |
| `GET` | `/admin/sellers/pending` | Admin JWT | Queue of sellers awaiting verification |
| `GET` | `/admin/sellers/{seller_public_id}` | Admin JWT | Inspect seller verification record by UUID4 |
| `PATCH` | `/admin/sellers/{seller_public_id}/verify` | Admin JWT | Approve/reject seller (`approved`\|`rejected`); never auto-verifies offers |
| `GET` | `/admin/offers/pending` | Admin JWT | Paginated queue of offers awaiting evidence review (`?limit=20&offset=0`) |
| `GET` | `/admin/offers/{offer_id}` | Admin JWT | Inspect offer review detail |
| `PATCH` | `/admin/offers/{offer_id}/verify` | Admin JWT | Mark offer evidence `reviewed` (`demo-reviewed`) or `rejected` |
| `GET` | `/verify/{public_id}` | Public | Provenance summary (`is_purchasable`, `availability_status`, `status_notice`, `is_demo`) |
| `GET` | `/verify/{public_id}/qr` | Public | PNG QR image encoding `{PUBLIC_BASE_URL}/verify/{public_id}` |
| `POST` | `/guide/ask` | Public / Optional JWT | Cultural & SQL offer Q&A with ChromaDB semantic search, citations & conversation memory |
| `GET` | `/heritagesetu/new`, `/heritagesetu/sahil` | Public | Preserved starter health/test routes |
| `GET` | `/docs`, `/scalar` | Public | Interactive OpenAPI & Scalar API documentation |

</details>

## 🚀 Quick Start

**Prerequisites:** Git, Python 3.14+ and [uv](https://docs.astral.sh/uv/)

### 1. Clone and install locked dependencies

```bash
git clone https://github.com/amit8487/heritagesetu.git
cd heritagesetu
uv sync --locked
```

### 2. Configure the environment

```bash
cp .env.example .env
```

In PowerShell, use `Copy-Item .env.example .env`.

### 3. Initialize and seed the database

Only if you are upgrading an existing pre-UUID database (a `.bak` snapshot is created automatically):

```bash
uv run python -m app.migrations.migrate_public_ids --db heritagesetu.db
```

Then create the schema and load the synthetic demo records (Design 10, Offers 101–103, Buyer 1):

```bash
uv run python -c "
import asyncio
from app.database import init_db, async_session_factory, close_db
from app.seed import seed_demo_data

async def main():
    await init_db()
    async with async_session_factory() as s:
        await seed_demo_data(s)
    await close_db()

asyncio.run(main())
"
```

### 4. Build the semantic index (optional)

> [!WARNING]
> Running `reindex` requires `ENABLE_EXTERNAL_EMBEDDINGS=true` and a valid `EMBEDDING_API_KEY`. External embedding calls may consume API credits, and `reindex` recreates the configured Chroma collection. When disabled, `/guide/ask` automatically uses the offline lexical fallback.

```bash
uv run python -m app.rag.reindex
```

### 5. Start the API server

```bash
uv run uvicorn app.main:app --reload
```

| Interface | URL |
|---|---|
| Swagger UI | http://127.0.0.1:8000/docs |
| Scalar Docs | http://127.0.0.1:8000/scalar |

### 6. Run the tests

Tests run offline, with external APIs mocked.

```bash
uv run python -m unittest discover -s tests -v
```

## 🔧 Configuration

<details>
<summary><b>View environment variables</b></summary>

| Variable | Local Default | Purpose & Deployed Behavior |
|---|---|---|
| `APP_ENV` | `development` | `development`\|`test`\|`staging`\|`production`\|`demo`. Deployed modes enforce strict startup security checks. |
| `DATABASE_URL` | `sqlite+aiosqlite:///./heritagesetu.db` | Async SQLite connection string |
| `JWT_SECRET_KEY` | Ephemeral random key in dev | **Required (`>=32` random chars)** in deployed modes; static placeholders rejected |
| `JWT_ALGORITHM` | `HS256` | JWT signing algorithm |
| `JWT_EXPIRE_MINUTES` | `60` | Token expiration window |
| `DEMO_ADMIN_EMAIL` | `admin@heritagesetu.demo` (dev only) | **Required non-`.demo` email** in deployed modes |
| `DEMO_ADMIN_PASSWORD` | `demo-admin-password` (dev only) | **Required `>=12` char non-default password** in deployed modes |
| `ENABLE_PUBLIC_DEMO` | `false` | Must be `true` explicitly when `APP_ENV=demo` |
| `PUBLIC_BASE_URL` | `http://localhost:8000` (dev only) | Trusted origin for QR URLs; required in deployed modes (`Host` header is never trusted) |
| `CORS_ALLOWED_ORIGINS` | Local React/Vite origins (`5173`, `3000`) | Comma-separated or JSON list of explicit origins; wildcards (`*`) are forbidden |
| `ENABLE_EXTERNAL_LLM` / `ADAPTION_ENABLED` | `false` | Enables Adaption generation; falls back cleanly to deterministic SQL+corpus summary when off |
| `ADAPTION_MODEL` / `ADAPTION_API_KEY` | `qwen4-35b-a3b` / empty | Adaption generation model and API key |
| `ENABLE_EXTERNAL_EMBEDDINGS` | `false` | Enables Google embedding API calls (`EMBEDDING_PROVIDER=google`, `EMBEDDING_MODEL=gemini-embedding-001`, `EMBEDDING_API_KEY`, `EMBEDDING_BASE_URL`) |
| `CHROMA_PERSIST_DIR` / `CHROMA_COLLECTION` | `./rag_index` / `heritagesetu_culture` | ChromaDB persistence path and collection name |
| `RAG_TOP_K`, `RAG_CHUNK_SIZE`, `RAG_CHUNK_OVERLAP`, `RAG_MEMORY_MAX_TURNS`, `RAG_MIN_SIMILARITY`, `RAG_ENABLE_SEMANTIC_RETRIEVAL` | `4`, `450`, `60`, `8`, `0.35`, `true` | Retrieval chunking, cosine threshold, and conversation memory window |

</details>

## 🎬 Demo Scenario

**Offer 101 vs. Offer 102**

1. **Compare Offers (`GET /designs/10/offers`):** Shows Banarasi Saree offers from approved sellers — **Offer `101`** (`Ravi Weavers`, `₹2000`, `product_evidence_status: "pending"`) and **Offer `102`** (`Sharma Handloom`, `₹2400`, `product_evidence_status: "reviewed"` / UI label `demo-reviewed`).
2. **Seller Approval ≠ Product Verification:** Approving a seller lets them list offers, while every new offer starts `pending` and material edits reset reviewed offers back to `pending`.
3. **Order & Seller Isolation (`POST /orders` → `GET /seller/orders`):** Consumer orders Offer `101`; stock decrements atomically in SQLite; Ravi Weavers sees the line item with `line_total_inr` and zero consumer PII.
4. **QR Provenance (`GET /verify/demo-101` & `/qr`):** Returns PNG QR linking to `/verify/demo-101`, reporting `seller_status: "approved"`, `product_evidence_status: "pending"`, `is_demo: true`, and explicit non-certification notice.
5. **Grounded RAG (`POST /guide/ask`):** Asking `"Is offer 101 verified?"` refuses to infer authenticity from Banarasi GI status and accurately reports SQL pending status alongside cited cultural sources.

## 🚧 Disclaimers & Roadmap

> [!IMPORTANT]
> **Synthetic Demo Data:** All seeded merchants, credentials, evidence reviews (`demo-reviewed`), and orders are synthetic hackathon fixtures — not real government GI or craft certifications.
>
> **QR Non-Certification:** Scanning a provenance QR opens the offer's live database state; a QR code alone does not prove product authenticity.

**Roadmap**

- [ ] React + Vite consumer, seller and admin frontend
- [ ] Real payment and shipping integration
- [ ] External image storage
- [ ] API rate limiting

## 👥 Team

| Member | GitHub | Contributions |
|---|---|---|
| **Amit Pal** | [@amit8487](https://github.com/amit8487) | Core foundation, auth/UUIDs, consumer/catalog/orders, RAG & ChromaDB pipeline |
| **Sahil** | [@Ahmedisworking](https://github.com/Ahmedisworking) | Seller portal, admin verification queues, QR provenance, re-verification guardrails, deployment security, CORS & documentation |

---

<div align="center">

Built for **Hack Uttar Pradesh 2026** • [View repository](https://github.com/amit8487/heritagesetu)

</div>
