# LifeDrop — Backend API

LifeDrop is a blood donation platform designed to connect blood donors with people in need. This repository contains the backend REST API, authentication system, database operations, payment integration, image upload service, and AI chatbot service.

## Live Links

- Live Website: https://lifedrop-shareblood-savelife.vercel.app/
- Backend API: https://lifedrop-server-wep8.onrender.com/
- API Health Check: https://lifedrop-server-wep8.onrender.com/api/health
- Client Repository: https://github.com/sushamaray/lifedrop-client

## Key Features

- Secure email and password authentication using Better Auth.
- MongoDB database integration.
- JWT-based API authentication and authorization.
- Role-based access control for donors, volunteers, and administrators.
- User profile management.
- User blocking, unblocking, and role promotion.
- Blood donor search with blood group and location filters.
- Blood donation request creation, modification, and deletion.
- Donation acceptance and status management.
- Pagination and filtering for users and donation requests.
- Dashboard statistics and donation status summaries.
- ImageBB profile photo uploads.
- SSLCommerz sandbox payment integration.
- Server-side payment verification.
- Duplicate payment protection.
- Funding history and total funding aggregation.
- Google Gemini-powered blood donation chatbot.
- Request validation, rate limiting, and error handling.
- Production authentication cookie configuration.
- Modular backend architecture.

## Technology Stack

| Technology | Purpose |
| --- | --- |
| Node.js | JavaScript runtime |
| Express.js | REST API framework |
| TypeScript | Type-safe backend development |
| MongoDB | Database |
| Better Auth | Authentication and session management |
| JOSE | JWT verification |
| ImageBB | Profile image hosting |
| Multer | Image upload processing |
| SSLCommerz | Payment gateway |
| Google Gemini | AI chatbot |
| Render | Backend deployment |

## NPM Packages

### Dependencies

| Package | Version |
| --- | --- |
| @better-auth/mongo-adapter | ^1.7.30 |
| @google/genai | ^3.12.0 |
| better-auth | ^1.7.30 |
| cors | ^2.8.6 |
| dotenv | ^18.0.10 |
| express | ^5.3.0 |
| express-rate-limit | ^8.7.6 |
| jose | ^6.3.1 |
| mongodb | ^7.10.1 |
| multer | ^2.5.0 |
| sslcommerz-lts | ^1.2.0 |

### Development Dependencies

- TypeScript
- tsx
- @types/node
- @types/express
- @types/cors
- @types/multer

## Environment Variables

Create a `.env` file in the server project root.

```env
PORT=5000
NODE_ENV=development

CLIENT_URL=http://localhost:3000
API_URL=http://localhost:5000

MONGODB_URI=your_mongodb_connection_string
DB_NAME=lifedrop

BETTER_AUTH_SECRET=your_secure_auth_secret
BETTER_AUTH_URL=http://localhost:5000

IMGBB_API_KEY=your_imgbb_api_key

SSLCOMMERZ_STORE_ID=your_sandbox_store_id
SSLCOMMERZ_STORE_PASS=your_sandbox_store_password
SSLCOMMERZ_STORE_IS_LIVE=false

GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
```

| Variable | Description |
| --- | --- |
| PORT | Backend server port |
| NODE_ENV | Application environment |
| CLIENT_URL | Allowed frontend origin |
| API_URL | Backend public URL |
| MONGODB_URI | MongoDB connection string |
| DB_NAME | MongoDB database name |
| BETTER_AUTH_SECRET | Authentication signing secret |
| BETTER_AUTH_URL | Better Auth base URL |
| IMGBB_API_KEY | ImageBB image upload API key |
| SSLCOMMERZ_STORE_ID | SSLCommerz store identifier |
| SSLCOMMERZ_STORE_PASS | SSLCommerz store password |
| SSLCOMMERZ_STORE_IS_LIVE | Payment gateway environment |
| GEMINI_API_KEY | Google Gemini API key |
| GEMINI_MODEL | Gemini model identifier |

Never commit actual environment variables, API keys, database credentials, or authentication secrets to GitHub.

## Installation and Local Setup

### 1. Clone the repository

```bash
git clone https://github.com/sushamaray/lifedrop-server.git
cd lifedrop-server
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env` file and provide valid credentials for the required services.

### 4. Start the development server

```bash
npm run dev
```

The backend will be available at:

http://localhost:5000

### 5. Verify the server

Open:

http://localhost:5000/api/health

## Available Scripts

| Command | Description |
| --- | --- |
| npm run dev | Start the development server |
| npm run typecheck | Check TypeScript types |
| npm run build | Compile TypeScript |
| npm run start | Start the compiled production server |

## API Overview

| Endpoint | Purpose |
| --- | --- |
| /api/health | Backend health check |
| /api/auth/* | Authentication and session management |
| /api/auth/token | Generate JWT for authenticated users |
| /api/auth/jwks | Public JWT verification keys |
| /api/users/me | Current user profile |
| /api/users | Administrative user management |
| /api/users/search | Public blood donor search |
| /api/donation-requests | Blood donation request management |
| /api/donation-requests/my | Personal donation requests |
| /api/donation-requests/manage | Admin and volunteer request management |
| /api/dashboard/statistics | Dashboard statistics |
| /api/uploads/avatar | Profile photo upload |
| /api/fundings | Funding history |
| /api/fundings/init | Initialize payment |
| /api/fundings/status/:transactionId | Payment status verification |
| /api/chat | AI blood donation assistant |

Protected endpoints require valid authentication and appropriate user permissions.

## Authentication and Authorization

LifeDrop uses Better Auth with the MongoDB adapter for user registration, login, logout, and session management.

JWT tokens are verified on protected backend routes. User roles and account status are checked before allowing restricted operations.

The frontend uses a same-origin authentication proxy to support production session cookies without relying on third-party cookies.

## Payment Integration

SSLCommerz is configured in sandbox mode for development and demonstration purposes.

Payment transactions are verified on the server before being marked as paid. Transaction validation and database constraints help prevent duplicate payment records.

Only verified paid transactions contribute to the total funding statistics.

## Image Upload

Profile photos are uploaded through the backend using Multer and ImageBB.

The upload service includes:

- JPEG, PNG, and WebP support.
- Maximum file size of 5 MB.
- File signature and MIME type validation.
- Upload rate limiting.
- Server-side API key protection.

## AI Blood Donation Assistant

The chatbot uses Google Gemini to provide general information about:

- Blood donation eligibility.
- Preparation before donating blood.
- Blood donation procedures.
- Post-donation care.
- Frequently asked questions about LifeDrop.

The chatbot supports English and Bengali responses. It includes request validation, conversation limits, and rate limiting.

It provides educational information and is not a substitute for professional medical advice.

## Production Deployment

The backend is deployed on Render.

Build command:

```bash
npm install && npm run build
```

Start command:

```bash
npm run start
```

Health check path:

```text
/api/health
```

Production environment variables must contain the deployed frontend and backend URLs.

---

**LifeDrop — Every Drop Gives Hope.**

Share Blood, Save Life.

## Donation Activity Chart

- Extended the dashboard statistics API with donation trend data.
- Aggregates completed donation requests by scheduled donation date.
- Supports daily, weekly and monthly reporting.
- Uses Bangladesh timezone for reporting periods.
- Available only to authorized administrators and volunteers.
- No additional dependencies or database migration required.
