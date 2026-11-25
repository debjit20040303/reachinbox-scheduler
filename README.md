# ✉️ PulseMail — Email Scheduling & Campaign Management Platform

PulseMail is a full-stack email scheduling and campaign management platform built with React, Node.js, Express, PostgreSQL, Redis, and BullMQ.

It allows users to schedule emails, manage leads, send bulk campaigns, and monitor email activity through a dashboard.

## 🚀 Live Application

- **Frontend:** https://reachinbox-schedule-lilac.vercel.app
- **Backend Health:** https://pulsemail-backend.onrender.com/health
- **GitHub:** https://github.com/debjit20040303/reachinbox-scheduler

## ✨ Features

- Google OAuth authentication with JWT.
- Schedule emails for future delivery.
- Background email processing using BullMQ and Redis.
- Email sending rate limiting and configurable delay.
- Configurable worker concurrency.
- Cancel and reschedule scheduled emails.
- CSV lead import and lead management.
- Bulk email campaigns.
- Dashboard analytics for total, sent, scheduled, and failed emails.
- Idempotency protection for supported email scheduling requests.
- Queue monitoring using Bull Board.

## 🛠️ Tech Stack

| Category | Technologies |
|---|---|
| Frontend | React, Vite, Tailwind CSS |
| Backend | Node.js, Express.js, TypeScript |
| Database | PostgreSQL, Prisma ORM |
| Queue | BullMQ |
| Queue Storage | Redis |
| Authentication | Google OAuth, JWT |
| Email | Nodemailer, Ethereal SMTP |
| Tools | Git, GitHub, Postman |

## 📁 Project Structure

```text
reachinbox-scheduler/
├── backend/
│   ├── prisma/
│   └── src/
│       ├── config/
│       ├── dashboard/
│       ├── queues/
│       ├── routes/
│       ├── workers/
│       ├── app.ts
│       └── server.ts
├── frontend/
│   └── src/
│       ├── pages/
│       └── components/
├── .gitignore
└── README.md
```

## ⚙️ Local Installation & Setup

### 1. Clone the repository

```bash
git clone https://github.com/debjit20040303/reachinbox-scheduler.git
cd reachinbox-scheduler
```

### 2. Prerequisites

Install and configure:

- Node.js and npm
- PostgreSQL
- Redis

Make sure PostgreSQL and Redis are running before starting the backend.

### 3. Backend Setup

```bash
cd backend
npm install
```

Create a `.env` file inside the `backend` directory.

Configure the following environment variables:

```env
PORT=5000

DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/reachinbox"

REDIS_HOST=localhost
REDIS_PORT=6379

WORKER_CONCURRENCY=5
EMAIL_DELAY_MS=2000
MAX_EMAILS_PER_HOUR_PER_SENDER=200

FRONTEND_URL=http://localhost:5173

JWT_SECRET=your_strong_jwt_secret

GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
GOOGLE_CALLBACK_URL=http://localhost:5000/api/auth/google/callback

SMTP_HOST=smtp.ethereal.email
SMTP_PORT=587
SMTP_USER=your_ethereal_username
SMTP_PASS=your_ethereal_password
```

Use the exact environment variable names expected by the backend configuration. If your source code uses different SMTP variable names, update this example to match them.

Generate Prisma Client and apply migrations:

```bash
npx prisma generate
npx prisma migrate deploy
```

Start the backend:

```bash
npm run dev
```

Backend runs at:

`http://localhost:5000`

### 4. Frontend Setup

Open another terminal:

```bash
cd frontend
npm install
```

Create a `.env` file inside the `frontend` directory:

```env
VITE_API_URL=http://localhost:5000/api
```

Start the frontend:

```bash
npm run dev
```

Frontend runs at:

`http://localhost:5173`

## 📧 Ethereal Email Setup

PulseMail uses Nodemailer with Ethereal SMTP for email testing.

1. Visit https://ethereal.email/
2. Create a test email account.
3. Copy the generated SMTP username and password.
4. Configure the SMTP credentials in the backend `.env`.
5. Restart the backend.

Ethereal captures test emails and provides preview links. It does not deliver real emails to recipients.

## 🏗️ Architecture Overview

### Email Scheduling

1. The frontend sends an email scheduling request to the Express API.
2. The backend validates the request and stores the email information in PostgreSQL.
3. BullMQ adds a job to the Redis-backed email queue with the scheduled delay.
4. When the job becomes ready, the email worker processes it.
5. Nodemailer sends the email through the configured SMTP provider.
6. Email status is updated and displayed on the dashboard.

### Persistence and Restart Handling

- Email records are stored in PostgreSQL.
- BullMQ stores queue job data in Redis.
- Scheduled jobs are backed by Redis persistence.
- On application restart, the worker reconnects to Redis and processes available jobs.

For reliable recovery, PostgreSQL and Redis must retain their data across restarts. Actual restart recovery should be verified through testing.

### Rate Limiting and Email Delay

- `MAX_EMAILS_PER_HOUR_PER_SENDER` configures the hourly sending limit per sender.
- `EMAIL_DELAY_MS` configures the spacing between email jobs.
- Redis is used for shared rate-limiting state.

### Worker Concurrency

- `WORKER_CONCURRENCY` configures the number of jobs a worker can process concurrently.
- BullMQ manages job distribution and execution.

## 📊 Queue Monitoring

Bull Board provides a dashboard for monitoring background jobs.

Open:

`http://localhost:5000/admin/queues`

## 🔌 Available Backend Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start backend in development mode |
| `npm run build` | Compile TypeScript |
| `npm start` | Start compiled production backend |

The email worker is imported by `src/server.ts`, so it initializes when the backend server starts. A separate worker command is not required by the current implementation.

## 📝 Assumptions, Shortcuts & Trade-offs

- Ethereal SMTP is used for testing rather than production email delivery.
- PostgreSQL stores application and email records.
- Redis is used for BullMQ queue storage and rate-limiting state.
- The backend starts the email worker as part of the server process.
- Google OAuth requires valid credentials and an authorized callback URL.
- Production deployment requires correctly configured environment variables and persistent database/Redis services.
- Idempotency protection is implemented for supported endpoints; it should not be assumed to cover every API operation.

## 👨‍💻 Author

**Debjit Sain**

- GitHub: https://github.com/debjit20040303
- LinkedIn: https://www.linkedin.com/in/debjit-sain-b046a627a/
