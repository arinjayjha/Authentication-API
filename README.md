# Authentication API

A secure, production-grade JWT-based Authentication API built using Node.js, Express, and MongoDB (Mongoose). It features password hashing, short-lived access tokens, long-lived refresh tokens, refresh token rotation, and token reuse detection.

---

## Features

- **User Registration:** Validates inputs, checks for duplicate accounts, hashes passwords securely, and returns safe user data.
- **Credential Verification:** Secure login process using generic error messages to prevent username/email enumeration.
- **Access & Refresh Tokens:** Implements short-lived access tokens (JSON Web Tokens) and long-lived refresh tokens.
- **Refresh Token Rotation:** Rotating refresh tokens upon usage to minimize theft windows.
- **Token Reuse Detection:** Revokes all active refresh tokens for a user if a previously rotated (revoked) refresh token is presented.
- **Secure Storage:** Stores only SHA-256 hashed refresh tokens in the database to prevent token exposure in the event of a database breach.
- **Auto-Cleanup (TTL):** MongoDB TTL indexes automatically prune expired refresh tokens.
- **Centralized Error Handling:** Handles standard and Mongoose errors cleanly, stripping sensitive stack traces in production mode.

---

## Directory Structure

```text
auth-api/
├── config/
│   └── db.js                 # MongoDB database connection configuration
├── controllers/
│   └── authController.js     # Signup, Login, Refresh, Logout, and profile controller handlers
├── middleware/
│   └── authMiddleware.js     # Bearer Token verification middleware
├── models/
│   ├── userModel.js          # User schema & password hashing pre-save hook
│   └── refreshTokenModel.js  # RefreshToken schema with TTL index configuration
├── routes/
│   └── authRoutes.js         # API endpoints mapping
├── tests/
│   └── auth.test.js          # Comprehensive integration test suite
├── .env.example              # Example environment configurations
├── .gitignore                # Git files/folders exclusions
├── package.json              # App dependencies and scripts
└── server.js                 # App server bootstrapping
```

---

## Getting Started

### 1. Prerequisites

- [Node.js](https://nodejs.org/) (v18.0.0 or higher recommended)
- [MongoDB](https://www.mongodb.com/) (Ensure your local or remote MongoDB server is running)

### 2. Installation

Clone the repository and install the dependencies:

```bash
npm install
```

### 3. Environment Configuration

Copy the example configuration file and adjust variables:

```bash
cp .env.example .env
```

Ensure the configuration matches your local environment. The default values are:

```env
PORT=5001
MONGO_URI=mongodb://127.0.0.1:27017/auth-api
JWT_SECRET=your_jwt_access_secret_key
JWT_REFRESH_SECRET=your_jwt_refresh_secret_key
JWT_ACCESS_EXPIRATION=15m
JWT_REFRESH_EXPIRATION=7d
NODE_ENV=development
```

> **Note:** The server defaults to port `5001` to avoid conflicting with other processes running on standard ports.

---

## Available Scripts

### Run in Production Mode

```bash
npm start
```

### Run in Development Mode (Nodemon auto-reload)

```bash
npm run dev
```

### Run Integration Tests

Runs the full authentication lifecycle test suite (validates registration, logins, token rotation, reuse detection, and session logout):

```bash
npm test
```

---

## API Documentation

### Public Endpoints

#### 1. Register User
- **URL:** `POST /api/auth/register`
- **Body:**
  ```json
  {
    "name": "Jane Doe",
    "email": "jane@example.com",
    "password": "SecurePassword123!"
  }
  ```
- **Response (201 Created):**
  ```json
  {
    "success": true,
    "accessToken": "eyJhbGciOiJIUzI1Ni...",
    "refreshToken": "eyJhbGciOiJIUzI1Ni...",
    "user": {
      "id": "64ebd81e2...",
      "name": "Jane Doe",
      "email": "jane@example.com"
    }
  }
  ```

#### 2. Login User
- **URL:** `POST /api/auth/login`
- **Body:**
  ```json
  {
    "email": "jane@example.com",
    "password": "SecurePassword123!"
  }
  ```
- **Response (200 OK):**
  ```json
  {
    "success": true,
    "accessToken": "eyJhbGciOiJIUzI1Ni...",
    "refreshToken": "eyJhbGciOiJIUzI1Ni...",
    "user": {
      "id": "64ebd81e2...",
      "name": "Jane Doe",
      "email": "jane@example.com"
    }
  }
  ```

#### 3. Refresh Token (Rotation)
- **URL:** `POST /api/auth/refresh`
- **Body:**
  ```json
  {
    "refreshToken": "eyJhbGciOiJIUzI1Ni..."
  }
  ```
- **Response (200 OK):**
  ```json
  {
    "success": true,
    "accessToken": "eyJhbGciOiJIUzI1Ni...",
    "refreshToken": "eyJhbGciOiJIUzI1Ni..."
  }
  ```

#### 4. Logout User
- **URL:** `POST /api/auth/logout`
- **Body:**
  ```json
  {
    "refreshToken": "eyJhbGciOiJIUzI1Ni..."
  }
  ```
- **Response (200 OK):**
  ```json
  {
    "success": true,
    "message": "Logged out successfully"
  }
  ```

---

### Protected Endpoints

Requires the header `Authorization: Bearer <accessToken>`.

#### 5. Get Profile
- **URL:** `GET /api/auth/me`
- **Response (200 OK):**
  ```json
  {
    "success": true,
    "user": {
      "id": "64ebd81e2...",
      "name": "Jane Doe",
      "email": "jane@example.com"
    }
  }
  ```
