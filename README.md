# ✉️ PulseMail — Email Scheduling & Campaign Management Platform

PulseMail is a full-stack email scheduling and campaign management application built with React, Node.js, Express, PostgreSQL, Redis, and BullMQ.

It allows users to schedule emails, manage leads, send bulk campaigns, and monitor email delivery through a dashboard.

## 🚀 Features

- **Google OAuth Authentication** — Secure Google login.
- **Email Scheduling** — Schedule emails for future delivery.
- **Background Job Processing** — Reliable asynchronous email processing using BullMQ and Redis.
- **Rate Limiting** — Control email sending frequency and spacing.
- **Bulk Campaigns** — Send emails to multiple imported leads.
- **CSV Lead Import** — Upload and manage leads using CSV files.
- **Email Management** — View, cancel, and reschedule scheduled emails.
- **Idempotency Protection** — Prevent duplicate processing of supported requests.
- **Dashboard Analytics** — Monitor total, sent, scheduled, and failed emails.
- **Queue Monitoring** — Monitor background jobs using Bull Board.

## 🛠️ Tech Stack

| Category | Technologies |
|---|---|
| Frontend | React, Vite, Tailwind CSS |
| Backend | Node.js, Express.js, TypeScript |
| Database | PostgreSQL, Prisma ORM |
| Queue | BullMQ |
| Cache / Queue Storage | Redis |
| Authentication | Google OAuth, JWT |
| Email | Nodemailer, Ethereal SMTP |
| Tools | Git, GitHub, Docker, Postman |

## 📁 Project Structure

```text
PulseMail/
├── backend/
│   ├── prisma/
│   └── src/
│       ├── config/
│       ├── dashboard/
│       ├── queues/
│       ├── routes/
│       ├── workers/
│       └── server.ts
│
├── frontend/
│   └── src/
│       ├── pages/
│       └── components/
│
├── .gitignore
└── README.md
```

## ⚙️ Installation & Setup

### 1. Clone the Repository

```bash
git clone https://github.com/debjit20040303/reachinbox-scheduler.git
cd reachinbox-scheduler
```

### 2. Start PostgreSQL and Redis

Make sure PostgreSQL and Redis are running locally, or configure their connection URLs.

### 3. Backend Setup

```bash
cd backend
npm install
```

Create a `.env` file with the environment variables required by the backend configuration, including:

- PostgreSQL database connection
- Redis connection
- JWT secret
- Google OAuth credentials
- SMTP / Ethereal credentials
- Frontend URL

Apply database migrations and generate Prisma Client:

```bash
npx prisma migrate deploy
npx prisma generate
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
npm run dev
```

Frontend runs at:

`http://localhost:5173`

## 📊 Queue Monitoring

Bull Board provides a dashboard to monitor background email jobs.

Open:

`http://localhost:5000/admin/queues`

## 📧 Email Testing

PulseMail uses Nodemailer with Ethereal SMTP for testing.

Ethereal provides preview links for test emails. It is intended for development and testing, not actual production email delivery.

## 🔐 Environment Variables

Never commit `.env` files or expose OAuth credentials, database passwords, SMTP credentials, or JWT secrets.

Configure the environment variable names expected by the backend configuration files.

## 👨‍💻 Author

**Debjit Sain**

- GitHub: https://github.com/debjit20040303
- LinkedIn: https://www.linkedin.com/in/debjit-sain-b046a627a/

---

⭐ If you find this project interesting, consider giving it a star!
