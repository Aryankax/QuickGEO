# Authentication Setup Guide

## Overview

QuickAIO now has a complete authentication system with:
- ✅ Email/Password Registration & Login
- ✅ Google OAuth 2.0 Integration
- ✅ JWT Token-based Authentication
- ✅ Protected Routes
- ✅ User Profile Management

## Database Schema

The `users` table supports multiple authentication methods:

```sql
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    email_verified BOOLEAN DEFAULT FALSE,
    password_hash TEXT,
    google_id VARCHAR(255) UNIQUE,
    full_name VARCHAR(255),
    profile_image_url TEXT,
    auth_provider VARCHAR(20) NOT NULL, -- 'email' or 'google'
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    CONSTRAINT auth_method_check CHECK (
        password_hash IS NOT NULL OR google_id IS NOT NULL
    )
);
```

## Backend API Endpoints

### Authentication Routes

All auth routes are prefixed with `/api/auth`:

#### 1. Register with Email/Password
```http
POST /api/auth/register
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "securepassword123",
  "full_name": "John Doe" (optional)
}

Response:
{
  "message": "User registered successfully",
  "token": "jwt_token_here",
  "user": {
    "id": "uuid",
    "email": "user@example.com",
    "full_name": "John Doe",
    "profile_image_url": null,
    "auth_provider": "email"
  }
}
```

#### 2. Login with Email/Password
```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "securepassword123"
}

Response:
{
  "message": "Login successful",
  "token": "jwt_token_here",
  "user": { ... }
}
```

#### 3. Google OAuth Login/Signup
```http
GET /api/auth/google
```
Redirects to Google OAuth consent screen. After authentication, redirects to:
```
http://localhost:3000/auth/callback?token=jwt_token_here
```

#### 4. Get Current User (Protected)
```http
GET /api/auth/me
Authorization: Bearer <jwt_token>

Response:
{
  "user": {
    "id": "uuid",
    "email": "user@example.com",
    "full_name": "John Doe",
    "profile_image_url": "https://...",
    "auth_provider": "google",
    "email_verified": true,
    "created_at": "2026-02-02T..."
  }
}
```

## Frontend Pages

### 1. Home Page (Login) - `/`
- Email/password login form
- Google OAuth button
- Link to signup page

### 2. Signup Page - `/signup`
- Email/password registration form
- Google OAuth button
- Link back to login page

### 3. OAuth Callback - `/auth/callback`
- Handles Google OAuth redirect
- Stores JWT token in localStorage
- Redirects to dashboard

## Google OAuth Setup

To enable Google OAuth, you need to:

### 1. Create Google OAuth Credentials

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select existing one
3. Enable Google+ API
4. Go to "Credentials" → "Create Credentials" → "OAuth 2.0 Client ID"
5. Configure OAuth consent screen
6. Add authorized redirect URIs:
   - `http://localhost:5000/api/auth/google/callback`
   - `https://yourdomain.com/api/auth/google/callback` (for production)

### 2. Update Environment Variables

Update `.env` file in the backend:

```env
GOOGLE_CLIENT_ID=your_google_client_id_here
GOOGLE_CLIENT_SECRET=your_google_client_secret_here
GOOGLE_CALLBACK_URL=http://localhost:5000/api/auth/google/callback
```

### 3. Generate Secure Secrets

For production, generate secure random secrets:

```bash
# JWT Secret
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"

# Session Secret
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

Update these in `.env`:
```env
JWT_SECRET=<generated_jwt_secret>
SESSION_SECRET=<generated_session_secret>
```

## Authentication Flow

### Email/Password Registration
1. User fills signup form
2. Frontend sends POST to `/api/auth/register`
3. Backend validates input, hashes password
4. Creates user in database
5. Returns JWT token
6. Frontend stores token in localStorage
7. Redirects to dashboard

### Email/Password Login
1. User fills login form
2. Frontend sends POST to `/api/auth/login`
3. Backend validates credentials
4. Returns JWT token
5. Frontend stores token and redirects

### Google OAuth Flow
1. User clicks "Continue with Google"
2. Redirects to `/api/auth/google`
3. Backend redirects to Google OAuth
4. User authorizes on Google
5. Google redirects back to `/api/auth/google/callback`
6. Backend creates/finds user, generates JWT
7. Redirects to `/auth/callback?token=...`
8. Frontend stores token and redirects to dashboard

## Protected Routes

To protect routes on the backend, use the `authenticate` middleware:

```typescript
import { authenticate } from '../middleware/auth.middleware';

router.get('/protected', authenticate, async (req: AuthRequest, res: Response) => {
  // req.user contains { userId, email }
  const user = await findUserById(req.user!.userId);
  res.json({ user });
});
```

## Frontend Token Management

The JWT token is stored in `localStorage`:

```typescript
// Store token
localStorage.setItem('auth_token', token);

// Get token
const token = localStorage.getItem('auth_token');

// Use in API calls
fetch('http://localhost:5000/api/auth/me', {
  headers: {
    'Authorization': `Bearer ${token}`
  }
});

// Remove token (logout)
localStorage.removeItem('auth_token');
```

## Security Features

1. **Password Hashing**: Uses bcrypt with 10 salt rounds
2. **JWT Tokens**: Signed with secret, 7-day expiration
3. **CORS Protection**: Only allows requests from CLIENT_URL
4. **Session Security**: HTTP-only cookies in production
5. **Input Validation**: express-validator for all inputs
6. **SQL Injection Protection**: Parameterized queries
7. **Constraint Checks**: Database-level auth method validation

## Testing the Authentication

### 1. Start the Backend
```bash
cd quickaio_backend
npm run dev
```

### 2. Start the Frontend
```bash
cd quickaio_client
npm run dev
```

### 3. Test Email Registration
1. Navigate to http://localhost:3000/signup
2. Fill in the form
3. Click "Create Account"
4. Should redirect to dashboard with token stored

### 4. Test Google OAuth
1. Set up Google OAuth credentials
2. Update .env with credentials
3. Click "Continue with Google" on signup or login page
4. Authorize with Google
5. Should redirect to dashboard

## Troubleshooting

### "Cannot find module" errors
Run `npm install` in the backend directory to install all dependencies.

### Google OAuth not working
1. Check GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env
2. Verify redirect URI matches in Google Console
3. Ensure Google+ API is enabled

### Database errors
1. Verify PostgreSQL is running
2. Check database credentials in .env
3. Run the setup script: `psql -U postgres -d quickaio_db -f database/setup.sql`

### CORS errors
1. Verify CLIENT_URL in backend .env matches frontend URL
2. Check CORS configuration in src/index.ts

## Next Steps

1. **Email Verification**: Implement email verification flow
2. **Password Reset**: Add forgot password functionality
3. **Refresh Tokens**: Implement refresh token rotation
4. **Social Login**: Add more providers (GitHub, LinkedIn)
5. **2FA**: Add two-factor authentication
6. **Rate Limiting**: Implement login attempt limiting
7. **Session Management**: Add ability to view/revoke sessions

## Environment Variables Reference

### Backend (.env)
```env
PORT=5000
NODE_ENV=development

# Database
DB_HOST=localhost
DB_PORT=5432
DB_NAME=quickaio_db
DB_USER=postgres
DB_PASSWORD=your_password

# JWT
JWT_SECRET=your_jwt_secret
JWT_EXPIRES_IN=7d

# Session
SESSION_SECRET=your_session_secret

# Google OAuth
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
GOOGLE_CALLBACK_URL=http://localhost:5000/api/auth/google/callback

# Client
CLIENT_URL=http://localhost:3000
```

## File Structure

```
quickaio_backend/
├── src/
│   ├── config/
│   │   ├── database.ts          # PostgreSQL connection
│   │   └── passport.ts          # Passport Google OAuth config
│   ├── middleware/
│   │   └── auth.middleware.ts   # JWT authentication middleware
│   ├── models/
│   │   └── user.model.ts        # User database operations
│   ├── routes/
│   │   ├── auth.routes.ts       # Authentication endpoints
│   │   └── index.ts             # Other routes
│   ├── utils/
│   │   ├── jwt.ts               # JWT utilities
│   │   └── password.ts          # Password hashing utilities
│   └── index.ts                 # Main application
├── database/
│   └── setup.sql                # Database schema
└── .env                         # Environment variables

quickaio_client/
└── src/
    └── app/
        ├── page.tsx             # Login page
        ├── signup/
        │   └── page.tsx         # Signup page
        └── auth/
            └── callback/
                └── page.tsx     # OAuth callback handler
```
