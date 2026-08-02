# IITH Yenagoa — Fees Payment System

> Official fees payment portal for the **International Institute of Tourism and Hospitality (IITH), Yenagoa**, Bayelsa State, Nigeria.
>
> *"creativity, self-reliance, service"*

---

## Overview

A full-stack, production-ready fees payment system that allows IITH Yenagoa students to view their fee invoices and pay securely online via **Paystack** and **Flutterwave**.

| Feature | Details |
|---|---|
| **Institution** | International Institute of Tourism and Hospitality, Yenagoa |
| **Address** | Opolo/Elebele AIT Road, PMB 176, Yenagoa, Bayelsa, Nigeria |
| **Contact** | +234-814-481-7529 · info@iithyenagoa.edu.ng |
| **Rector** | Prof. Apuega R. Arikawei |
| **Accreditation** | NBTE (since 2021) |

---

## Tech Stack

| Layer | Technology |
|---|---|
| Backend API | Node.js · Express · TypeScript |
| Frontend | Next.js 14 · TypeScript · Tailwind CSS |
| Database | PostgreSQL (via Knex.js) |
| Cache / Sessions | Redis (ioredis) |
| Payments | Paystack + Flutterwave |
| Auth | JWT (access + refresh tokens, bcrypt) |
| Containerisation | Docker + Docker Compose |
| CI/CD | GitHub Actions |

---

## Project Structure

```
iith-fees-payment/
├── apps/
│   ├── backend/          # Express REST API (port 4000)
│   │   └── src/
│   │       ├── config/       # DB, Redis, env validation
│   │       ├── controllers/  # Request handlers
│   │       ├── middleware/   # Auth, validation, errors
│   │       ├── migrations/   # Knex DB migrations
│   │       ├── routes/       # API route definitions
│   │       ├── seeds/        # Initial data (schools, programmes)
│   │       ├── services/     # Business logic
│   │       └── utils/        # Logger, errors, references
│   └── frontend/         # Next.js app (port 3000)
│       └── src/
│           ├── app/          # Next.js App Router pages
│           ├── components/   # Reusable UI components
│           ├── hooks/        # React hooks (useAuth, etc.)
│           └── lib/          # API client (axios)
└── packages/
    └── shared/           # Shared TypeScript types
```

---

## Programmes Supported

**ND (2 years):** Business Administration, Computer Science, Tourism Management, Public Administration, Accountancy, Hospitality Management, Fashion Design

**HND (2 years):** Hospitality Management, Tourism Management

**CVES (3–6 months):** 16 vocational courses including Catering, Fashion Design, Makeup, Photography, Event Planning, and more.

---

## Quick Start

### Prerequisites
- Node.js ≥ 20
- PostgreSQL ≥ 15
- Redis ≥ 7
- Docker (optional but recommended)

### 1. Clone & Install

```bash
git clone https://github.com/johntonye19-sudo/iith-fees-payment.git
cd iith-fees-payment
```

### 2. Configure Environment

```bash
cp apps/backend/.env.example apps/backend/.env
cp apps/frontend/.env.example apps/frontend/.env.local
# Edit both files with your actual values
```

### 3. Run with Docker (recommended)

```bash
docker-compose up -d
```

### 4. Or run locally

```bash
# Install all workspace dependencies
npm install

# Run database migrations and seed data
npm run migrate
npm run seed

# Start both backend and frontend in development
npm run dev
```

The API will be at `http://localhost:4000` and the frontend at `http://localhost:3000`.

---

## API Endpoints

### Auth
| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/v1/auth/register` | Register student account |
| POST | `/api/v1/auth/login` | Login, returns JWT tokens |
| POST | `/api/v1/auth/refresh` | Refresh access token |
| POST | `/api/v1/auth/logout` | Revoke tokens |

### Fees
| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/v1/fees` | List fee structures |
| GET | `/api/v1/fees/:id` | Get single fee |
| POST | `/api/v1/fees` | Create fee (admin) |
| PATCH | `/api/v1/fees/:id` | Update fee (admin) |

### Students
| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/v1/students/me` | My profile |
| GET | `/api/v1/students/me/invoices` | My invoices |
| POST | `/api/v1/students/me/invoices/generate` | Generate invoice |

### Payments
| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/v1/payments/initiate` | Start payment (Paystack/Flutterwave) |
| GET | `/api/v1/payments/verify/:ref` | Verify payment |
| POST | `/api/v1/webhooks/paystack` | Paystack webhook |
| POST | `/api/v1/webhooks/flutterwave` | Flutterwave webhook |

### Admin
| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/v1/admin/dashboard` | Revenue & student stats |
| GET | `/api/v1/admin/reports/payments` | Payment history |
| GET | `/api/v1/admin/programmes` | All programmes |

### Health
| Method | Endpoint | Description |
|---|---|---|
| GET | `/health` | Full health check |
| GET | `/health/live` | Liveness probe |
| GET | `/health/ready` | Readiness probe |

---

## Security

- Passwords hashed with **bcrypt** (12 rounds)
- **JWT** access tokens (15 min) + refresh tokens (7 days) with rotation
- Account **lockout** after 5 failed login attempts
- **HMAC-SHA512** webhook signature verification (Paystack)
- **Rate limiting** on all auth endpoints
- **Helmet** security headers
- **CORS** whitelist
- Secrets managed via environment variables — never hardcoded
- SQL injection prevented via parameterised Knex queries

---

## Default Credentials (change immediately)

After seeding:
- **Admin:** `admin@iithyenagoa.edu.ng` / `Admin@IITH2025!`
- **Bursary:** `bursary@iithyenagoa.edu.ng` / `Bursary@IITH2025!`

> ⚠️ Change these passwords immediately in any non-development environment.

---

## License

Proprietary — International Institute of Tourism and Hospitality, Yenagoa, Bayelsa State, Nigeria. All rights reserved.
