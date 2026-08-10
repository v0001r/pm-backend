# MERN PM Tool — Backend

NestJS API with MongoDB (Mongoose) for the helpdesk / project management frontend.

> **Note:** This backend uses **NestJS** (on Express) rather than raw Express. It follows the same layered architecture: models, controllers, services, guards (middleware), validators (DTOs), utilities, and config.

## Prerequisites

- Node.js 20+
- MongoDB running locally (or a remote connection string)

## Setup

```bash
cd backend
cp .env.example .env
npm install
docker compose up -d   # start MongoDB
npm run seed           # create demo users
npm run start:dev
```

API: `http://localhost:3001/api`

Swagger UI: `http://localhost:3001/api/docs`

Use **Authorize** in Swagger with your JWT access token from `POST /api/auth/login`.

## Authentication

### Roles

| Role | Description |
|------|-------------|
| `Admin` | Full system access |
| `Staff` | Support team access (shared with Admin on most routes) |
| `Client` | Client portal access |

### Auth endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/auth/login` | Public | Login with email/password |
| POST | `/api/auth/refresh` | Public | Rotate refresh token |
| POST | `/api/auth/logout` | JWT | Revoke refresh tokens |
| GET | `/api/auth/me` | JWT | Get current user |
| POST | `/api/auth/forgot-password` | Public | Send reset link |
| POST | `/api/auth/reset-password` | Public | Reset password with token |
| POST | `/api/auth/change-password` | JWT | Change password |

### Demo accounts (after `npm run seed`)

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@helpdesk.io | Password@123 |
| Staff | elena@helpdesk.io | Password@123 |
| Client | client@acme.com | Password@123 |

### JWT strategy

- **Access token:** 15 minutes
- **Refresh token:** 7 days with rotation (stored hashed in MongoDB)
- Invalid/expired refresh token forces re-login

### API response format

```json
{ "success": true, "message": "", "data": {} }
{ "success": false, "message": "", "errors": [] }
```

### Security

- Helmet, CORS, rate limiting (`@nestjs/throttler`)
- bcrypt password hashing (12 rounds)
- JWT access + refresh with rotation
- class-validator input validation
- Global exception filter
- Password never returned in responses
- Soft delete (`isDeleted`) on users

## Environment variables

See `.env.example` for all options.

## MongoDB (local)

```bash
docker compose up -d
```
