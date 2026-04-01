# Claimly — Income Protection & Excess Cover Platform

Claimly is a subscription-based microinsurance platform built for South African workers. It allows users to sign up for income protection or vehicle excess cover in under 3 minutes — fully digital, no paperwork, no credit checks.

---

## Table of Contents

- [Project Overview](#project-overview)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Running the Application](#running-the-application)
- [Demo Credentials](#demo-credentials)
- [User Flow](#user-flow)
- [Admin Panel](#admin-panel)
- [API Overview](#api-overview)
- [Environment Variables](#environment-variables)

---

## Project Overview

Claimly consists of two parts running simultaneously:

| Part | Description | URL |
|------|-------------|-----|
| **Frontend** | Static web app (HTML/CSS/JS) served locally | `http://localhost:8124` |
| **Backend API** | Node.js + Express REST API | `http://localhost:3001` |

The backend uses an **in-memory MongoDB** instance for local development — no database installation required. All data resets when the server restarts.

---

## Features

### User-Facing App
- Choose an insurance product (Income Protection or Vehicle Excess Cover)
- Select a tier: Bronze, Silver, or Gold
- Sign up with SA ID, phone number, and payment method
- OTP verification (demo mode shows the code on screen)
- Personal dashboard with policy details, claim history, and payment history
- Submit a claim with document uploads
- Track claim progress in real time

### Admin Panel
- Separate admin login (password protected)
- View and search all claims
- Update claim statuses (Submitted → Under Review → Approved → Paid)
- View all registered users
- Real-time statistics (Total Claims, Under Review, Paid Out)

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | HTML5, CSS3, Vanilla JavaScript |
| Backend | Node.js, Express.js |
| Database | MongoDB (via `mongodb-memory-server` for local dev) |
| Auth | JWT (JSON Web Tokens) |
| File Uploads | Multer (local disk storage) |
| OTP | Demo mode (code shown on screen) / Twilio (production) |

---

## Project Structure

```
Claimly/
├── start.js                  # Main launcher — run this to start everything
├── .gitignore
├── package.json
│
├── backend/                  # Node.js API server
│   ├── server.js             # Entry point
│   ├── .env                  # Environment config (not in Git)
│   ├── .env.example          # Template for .env
│   └── src/
│       ├── config.js         # App configuration
│       ├── db.js             # Database connection
│       ├── routes/
│       │   ├── auth.js       # Sign-up, login, OTP
│       │   ├── me.js         # User profile & claims
│       │   └── admin.js      # Admin endpoints
│       ├── models/           # MongoDB schemas
│       ├── services/         # OTP, pricing, uploads
│       ├── middleware/        # JWT authentication
│       └── jobs/             # Scheduled tasks (debit reminders)
│
└── frontend/                 # Static web application
    ├── index.html            # Single-page app (all screens)
    ├── app.js                # All frontend logic
    ├── style.css             # Styles
    └── assets/               # Images & icons
```

---

## Getting Started

### Prerequisites

Make sure you have **Node.js** installed (v18 or later recommended).

Check by running:
```bash
node --version
```

Download Node.js from [nodejs.org](https://nodejs.org) if needed.

### Installation

1. **Clone or download the project**
   ```bash
   git clone https://github.com/YOUR-USERNAME/Claimly.git
   cd Claimly
   ```

2. **Install backend dependencies**
   ```bash
   cd backend
   npm install
   cd ..
   ```

3. **Create the environment file**

   Copy the example file:
   ```bash
   copy backend\.env.example backend\.env
   ```
   Then open `backend/.env` and set:
   ```
   DEMO_MODE=true
   ```
   > ℹ️ Demo mode allows full testing without an SMS provider. The OTP code is displayed on screen.

---

## Running the Application

From the project root, run:

```bash
node start.js
```

This single command will:
1. Start the **backend API** on `http://localhost:3001`
2. Start the **frontend** on `http://localhost:8124`
3. Automatically open **two browser tabs**:
   - **Tab 1:** User-facing app → `http://localhost:8124/`
   - **Tab 2:** Admin dashboard → `http://localhost:8124/#admin`

Press `Ctrl+C` to stop the servers.

---

## Demo Credentials

| Role | Access | Credential |
|------|--------|------------|
| **User** | Sign up via the app | Any valid SA ID + phone number |
| **Admin** | `http://localhost:8124/#admin` | Password: `claimly2024` |

> **OTP in demo mode:** When signing up or logging in, the OTP code will appear on screen below the input box — just copy and type it in.

---

## User Flow

```
Landing Page
    ↓
Choose Plan (Income Protection or Excess Cover)
    ↓
Select Tier (Bronze / Silver / Gold)
    ↓
Enter Details (Name, SA ID, Phone, Payment Method)
    ↓
OTP Verification (code shown on screen in demo mode)
    ↓
You're Covered! → User Dashboard
    ↓
Submit a Claim → Upload Documents → Track Status
```

### Insurance Plans

**Income Protection**
| Tier | Monthly Premium | Benefit | Covers |
|------|----------------|---------|--------|
| Bronze | R80/month | R5,000/month | Illness, Injury, Retrenchment |
| Silver | R100/month | R10,000/month | Illness, Injury, Retrenchment |
| Gold | R150/month | R15,000/month | Illness, Injury, Retrenchment |

**Vehicle Excess Cover**
| Tier | Monthly Premium | Cover |
|------|----------------|-------|
| Bronze | R49/month | Up to R3,000 |
| Silver | R99/month | Up to R6,000 |
| Gold | R179/month | Up to R10,000 |

---

## Admin Panel

Access via `http://localhost:8124/#admin` with password `claimly2024`.

**Claims Tab:**
- See all submitted claims with subscriber details
- Update claim status: `Submitted → Under Review → Approved → Paid`
- View uploaded documents
- Search by reference number or phone number

**Users Tab:**
- View all registered subscribers
- Search by name or phone number

---

## API Overview

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/auth/request-otp` | Send OTP to phone number |
| `POST` | `/api/auth/verify-otp` | Verify OTP & sign up / log in |
| `POST` | `/api/admin/login` | Admin login |
| `GET` | `/api/me/profile` | Get current user profile |
| `PATCH` | `/api/me/profile` | Update profile |
| `GET` | `/api/me/claims` | Get user's claims |
| `POST` | `/api/me/claims` | Submit a new claim |
| `GET` | `/api/admin/claims` | Get all claims (admin) |
| `PATCH` | `/api/admin/claims/:ref/status` | Update claim status (admin) |
| `GET` | `/api/admin/users` | Get all users (admin) |
| `GET` | `/api/health` | Health check |

---

## Environment Variables

All variables live in `backend/.env`. See `backend/.env.example` for the full template.

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3001` | Backend API port |
| `DEMO_MODE` | `false` | **Set to `true` for local testing** |
| `JWT_SECRET` | `dev_secret_change_me` | JWT signing secret |
| `ADMIN_PASSWORD` | `claimly2024` | Admin panel password |
| `MONGODB_URI` | _(empty)_ | Leave empty to use in-memory DB |
| `TWILIO_ACCOUNT_SID` | _(empty)_ | Required only if `DEMO_MODE=false` |
| `UPLOAD_DRIVER` | `local` | `local` or `s3` |

---

## Notes for the Client

- **Data does not persist** between server restarts in this demo (in-memory database). A persistent MongoDB database (Atlas or self-hosted) would be configured for production.
- **OTP SMS delivery** via Twilio would be enabled in production by providing Twilio credentials in `.env`.
- **File uploads** are stored locally in `backend/uploads/`. An S3 bucket would be used in production.

---

*Built by Omphile Hlongwane with ❤️ for Claimly · Demo Version*
