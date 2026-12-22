# Dynamic Menu Demo (Shiwansh Solution) — Complete Setup & Developer Documentation

A full-stack **Dynamic Navigation & Role-Based Menu Management** web application built with **React + Vite + Tailwind CSS v4**, **Node.js + Express**, and **AWS DynamoDB**.

Admins and Super Admins can create, edit, reorder, hide/show, nest (submenus), and delete navigation items from a dedicated Admin Portal (`/admin`), and the public User Portal (`/`) dynamically loads and renders those menus and dropdown submenus directly from AWS DynamoDB.

---

## Table of Contents

1. [Features Overview](#1-features-overview)
2. [Tech Stack](#2-tech-stack)
3. [How the System Works (End-to-End Architecture)](#3-how-the-system-works-end-to-end-architecture)
4. [How Submenus Work and Are Created](#4-how-submenus-work-and-are-created)
5. [How Authentication, Passwords, and JWT Tokens Work](#5-how-authentication-passwords-and-jwt-tokens-work)
6. [Project Structure](#6-project-structure)
7. [Prerequisites](#7-prerequisites)
8. [Step 1: Create an AWS Account](#8-step-1-create-an-aws-account)
9. [Step 2: Create the DynamoDB Tables](#9-step-2-create-the-dynamodb-tables)
10. [Step 3: Create an IAM User and Least-Privilege Policy](#10-step-3-create-an-iam-user-and-least-privilege-policy)
11. [Step 4: Generate Access Key and Secret Key](#11-step-4-generate-access-key-and-secret-key)
12. [Step 5: Where and How to Store AWS Credentials Safely](#12-step-5-where-and-how-to-store-aws-credentials-safely)
13. [Step 6: Local Project Installation and Configuration](#13-step-6-local-project-installation-and-configuration)
14. [Step 7: Seed Admin and Super Admin Accounts](#14-step-7-seed-admin-and-super-admin-accounts)
15. [Step 8: Run and Verify the Application](#15-step-8-run-and-verify-the-application)
16. [Step 9: How to Use and Test Every Feature](#16-step-9-how-to-use-and-test-every-feature)
17. [Database Schema and API Reference](#17-database-schema-and-api-reference)
18. [Troubleshooting](#18-troubleshooting)

---

## 1. Features Overview

- **Dynamic Header & Nested Submenus**: Top-level links and nested dropdown submenus (`parentId`) are stored in DynamoDB and reflected automatically in the User Portal header and footer.
- **Dynamic Custom Pages (`DynamicFallbackPage`)**: Built-in pages exist for `/` (Home), `/students`, and `/reports`. Any new custom route added in the Admin Portal (e.g., `/services`, `/services/cloud`, `/about`) automatically renders a page with that menu's title without needing new frontend code.
- **Separate Scoped Authentication**:
  - **User Portal (`/`)**: Public users can register/login via modal (`role: "user"`), stored under `localStorage` key `shiwansh_user_token`.
  - **Admin & Super Admin Portal (`/admin`)**: Separate login screen and `localStorage` token (`shiwansh_admin_token`), so Admin sessions never leak into the public User Portal UI.
- **Role-Based Access Control (RBAC)**:
  - `user`: Standard registered account on the public website.
  - `admin`: Can access `/admin` and `/admin/menus` to create, edit, hide/show, reorder, and delete menus and submenus.
  - `superadmin`: Everything `admin` can do, plus creating new `admin` / `superadmin` / `user` accounts and viewing all registered accounts in `/admin`.
- **Smart Menu Hierarchy Rules**:
  - Rejects self-parenting and circular parent chains (`400 Bad Request`).
  - Hiding a parent menu automatically hides its child submenus on the public site (`?activeOnly=true`).
  - Deleting a parent menu safely promotes direct child submenus to top-level (`parentId: null`) instead of deleting them.
- **Security Built-In**: `scrypt` password hashing (16-byte random salt + `timingSafeEqual`) and HS256 JWT tokens signed with `HMAC-SHA256` (24-hour expiration).

---

## 2. Tech Stack

### Frontend (`frontend/`)
| Technology | Version | Purpose |
| :--- | :--- | :--- |
| **React** | `^18.3.1` | Component-based UI (`react`, `react-dom`) |
| **Vite** | `^6.0.5` | Fast dev server (`localhost:5173`), `/api` proxy to backend, and production bundler |
| **React Router DOM** | `^6.28.0` | Client-side routing (`/`, `/students`, `/reports`, `/admin`, `/admin/menus`, dynamic fallback pages) |
| **Tailwind CSS v4** | `^4.3.5` | Utility-first styling via `@tailwindcss/vite` plugin |
| **Fetch API + localStorage** | Browser Native | REST API communication (`apiClient.js`) and scoped JWT storage |

### Backend (`backend/`)
| Technology | Version | Purpose |
| :--- | :--- | :--- |
| **Node.js** | v18.11+ / v20+ / v22 LTS | JavaScript runtime using ES Modules (`"type": "module"`) |
| **Express** | `^4.21.2` | REST API server, routing, and centralized error handling |
| **AWS SDK v3 (DynamoDB)** | `^3.700.0` | `@aws-sdk/client-dynamodb` and `@aws-sdk/lib-dynamodb` (`DynamoDBDocumentClient`) |
| **CORS** | `^2.8.5` | Cross-origin requests from the frontend origin |
| **dotenv** | `^16.4.7` | Loads environment variables from `backend/.env` |
| **Node `node:crypto`** | Built-in | `scryptSync` password hashing, `randomUUID`, and HS256 JWT signing/verification |

### Database (Cloud)
| Service | Details |
| :--- | :--- |
| **Amazon DynamoDB** | Serverless NoSQL key-value/document database in AWS |
| **Table 1 (`Menu`)** | Stores navigation items & nested submenus (Partition key: `menuId`, String) |
| **Table 2 (`users`)** | Stores user, admin, and superadmin accounts (Partition key: `email`, String) |

---

## 3. How the System Works (End-to-End Architecture)

Before installing anything, here is the complete lifecycle of how data moves from **AWS DynamoDB** -> **Express Backend** -> **React Frontend**:

```mermaid
flowchart LR
    Browser["Browser (React + Vite :5173)"] -->|"/api/* proxy"| API["Express Server (:5000)"]
    API -->|"Auth & RBAC Middleware (JWT)"| Auth["authController / authService"]
    API -->|"Menu Validation & Tree Logic"| Menu["menuController / menuService"]
    Auth -->|"AWS SDK v3 (DocumentClient)"| UsersDB[("DynamoDB: users\nPK: email (String)")]
    Menu -->|"AWS SDK v3 (DocumentClient)"| MenuDB[("DynamoDB: Menu\nPK: menuId (String)")]
```

### Step-by-Step Request Lifecycle

1. **User Opens the Public Website (`http://localhost:5173/`)**:
   - `UserLayout.jsx` calls `useMenus({ activeOnly: true, refreshOnFocus: true })`.
   - `menuApi.js` sends `GET /api/menus?activeOnly=true`.
   - Vite (`vite.config.js`) proxies `/api/*` to the Express backend on `http://localhost:5000`.
   - `menuService.js` scans the DynamoDB `Menu` table, filters out inactive items (and any submenus whose parent is inactive), sorts items by `order` ascending, and returns JSON.
   - `UserHeader.jsx` runs `buildMenuTree()` (`frontend/src/utils/menuTree.js`) to group children under their parent menus and renders top-level buttons + hover/click dropdown submenus.
   - When the user switches browser tabs and returns, `useMenus` listens to `focus` and `visibilitychange` events and silently refreshes the menus so any changes made in `/admin` appear automatically.

2. **User Navigates to a Menu Route**:
   - React Router (`frontend/src/App.jsx`) matches:
     - `/` -> `Dashboard.jsx` (Home hero page)
     - `/students` -> `Students.jsx` (Sample directory with search filter)
     - `/reports` -> `Reports.jsx` (Active menu hierarchy table)
     - `*` (any other path, e.g., `/services` or `/services/web-development`) -> `DynamicFallbackPage.jsx`, which checks `currentMenu` from DynamoDB. If that route exists in active menus, it renders `"Welcome to the <Label> page"`; otherwise it displays `"Page Not Found"`.

3. **Admin / Super Admin Edits Menus (`http://localhost:5173/admin`)**:
   - `AdminLayout.jsx` checks for `shiwansh_admin_token` in `localStorage`. If missing or invalid, it renders an inline **Admin Sign In** form.
   - Once signed in as `admin` or `superadmin`, `AdminLayout.jsx` loads **all** menus (`activeOnly: false`) so hidden items are visible for editing.
   - Creating, updating, toggling visibility, or deleting sends `POST /api/menus`, `PUT /api/menus/:id`, or `DELETE /api/menus/:id` with `Authorization: Bearer <shiwansh_admin_token>`, verified by `authenticate` and `requireRole('admin', 'superadmin')` before updating DynamoDB.

---

## 4. How Submenus Work and Are Created

### 4.1 How Submenus Are Stored in DynamoDB (Flat Table with `parentId`)

Both **main menus** and **submenus** are stored in the **same** DynamoDB `Menu` table using an adjacency-list (`parentId`) structure:

- **Main Menu (Top-level item):** `parentId` is `null`.
  ```json
  {
    "menuId": "a1b2c3d4-1111-2222-3333-444455556666",
    "label": "Services",
    "path": "/services",
    "icon": "settings",
    "order": 2,
    "isActive": true,
    "parentId": null
  }
  ```
- **Submenu (Child item):** `parentId` holds the exact `menuId` of its parent item.
  ```json
  {
    "menuId": "f9e8d7c6-7777-8888-9999-000011112222",
    "label": "Web Development",
    "path": "/services/web-development",
    "icon": "circle",
    "order": 1,
    "isActive": true,
    "parentId": "a1b2c3d4-1111-2222-3333-444455556666"
  }
  ```

### 4.2 How to Create a Submenu (2 Ways in Admin UI + Direct API)

1. **Method A — Quick `+ Submenu` Button (Fastest)**:
   - Open `/admin/menus` (`frontend/src/admin/MenuManagement.jsx`).
   - On any **Main Menu** row in the table, click **`+ Submenu`**.
   - The form automatically:
     - Sets **Parent Menu** to that item's `menuId` (and displays `Parent ID: <menuId>`).
     - Auto-calculates the next **Order** number among that parent's existing submenus (`getNextOrderForParent`).
     - Focuses the **Label** field so you can type e.g. `Web Development` and route `/services/web-development`, then click **Add Submenu**.

2. **Method B — Using the Parent Menu Dropdown**:
   - In the **Add Navigation Link** form (or when clicking **Edit** on an existing link), open the **Parent Menu** dropdown (`<select>`).
   - Pick any top-level menu (e.g., `Services (/services)`), or choose `None (Top-level Header Menu)` to make/promote it to a top-level link.
   - Note: If a menu already has submenus underneath it (`childCount > 0`), its **Parent Menu** dropdown is disabled in Edit mode until you move or remove its submenus.

3. **Method C — Direct REST API (`POST /api/menus`)**:
   ```json
   {
     "label": "Web Development",
     "path": "/services/web-development",
     "icon": "circle",
     "order": 1,
     "isActive": true,
     "parentId": "a1b2c3d4-1111-2222-3333-444455556666"
   }
   ```
   *(Backend `normalizePath()` automatically prepends `/` if omitted.)*

### 4.3 Submenu Validation, Tree Rendering, Hide, and Delete Behavior

- **Circular & Invalid Parent Prevention (`validateParentAssignment` in `backend/services/menuService.js`)**:
  - Rejects `400 Bad Request` if `parentId` does not exist in DynamoDB.
  - Rejects `400 Bad Request` if a menu tries to reference itself (`parentId === menuId`).
  - Walks up the ancestor chain and rejects any circular loop (`A -> B -> A`).
- **Frontend Tree Construction (`frontend/src/utils/menuTree.js`)**:
  - `buildMenuTree(menus)` groups items by `parentId`, sorts each sibling group by `order` ascending (ties broken alphabetically by `label`), and attaches `children: []`.
  - `UserHeader.jsx` renders top-level items across the navbar; items with `children.length > 0` show a chevron arrow (`v`) and open a dropdown panel on hover or click (or an indented nested list on mobile).
  - `UserFooter.jsx` renders only top-level links (`!item.parentId`).
  - `MenuManagement.jsx` and `Reports.jsx` use `flattenMenuTree(menus)` to render indented rows (`↳ Web Development`) right underneath their parent menu.
- **Hiding a Parent Menu Cascades Automatically (`isEffectivelyActive` in `menuService.js`)**:
  - When the public User Portal fetches `GET /api/menus?activeOnly=true`, `isEffectivelyActive()` walks up each item's `parentId` chain. If a parent menu has `isActive: false`, all its submenus are automatically hidden from the User Portal too—even if the submenu itself is marked `isActive: true`. Re-enabling the parent restores them.
- **Deleting a Parent Menu Promotes Submenus Safely (`deleteMenu` in `menuService.js`)**:
  - Deleting a main menu **does not delete its submenus**.
  - `deleteMenu(menuId)` deletes the parent record, finds all direct children where `item.parentId === menuId`, and updates each child to `parentId: null` (promoting them to top-level links and returning `promotedCount`). You can keep them at top-level or edit them later to attach under another parent menu.

---

## 5. How Authentication, Passwords, and JWT Tokens Work

This project implements authentication from scratch using Node.js's built-in `node:crypto` module (`backend/utils/authCrypto.js`)—no third-party JWT or password-hashing library is required.

### 5.1 End-to-End Authentication & JWT Flow

```mermaid
sequenceDiagram
    actor Client as Browser (React)
    participant API as Express (/api/auth/*)
    participant Crypto as authCrypto.js (scrypt + HS256)
    participant DB as DynamoDB (users)

    Client->>API: POST /api/auth/login { email, password }
    API->>DB: GetCommand (Key: email)
    DB-->>API: User item { userId, name, email, role, passwordHash }
    API->>Crypto: verifyPassword(password, salt:hash) via scryptSync + timingSafeEqual
    Crypto-->>API: true
    API->>Crypto: signAuthToken(user) -> header.payload.signature (HS256, 24h)
    Crypto-->>API: JWT string
    API-->>Client: 200 OK { token, user }
    Note over Client: Stored in localStorage:<br/>shiwansh_user_token (User Portal)<br/>shiwansh_admin_token (Admin Portal)

    Client->>API: POST /api/menus (Authorization: Bearer <token>)
    API->>Crypto: authenticate -> verifyAuthToken(token)
    Crypto-->>API: Decoded payload { sub, email, name, role, iat, exp }
    API->>API: requireRole("admin", "superadmin")
    API-->>Client: 201 Created (Menu item saved in DynamoDB)
```

### 5.2 Password Hashing (`scrypt`)

Plaintext passwords are **never** stored in DynamoDB:

1. **Hashing (`hashPassword` in `backend/utils/authCrypto.js`)**:
   - Generates a random 16-byte salt per user (`randomBytes(16).toString('hex')`).
   - Derives a 64-byte key using `scryptSync(password, salt, 64).toString('hex')`.
   - Saves the combined string `"<salt>:<derivedKey>"` in the `passwordHash` attribute of the `users` table.
2. **Verification (`verifyPassword` in `backend/utils/authCrypto.js`)**:
   - Splits `storedHash` at `:` into `salt` and `keyHex`.
   - Recomputes `scryptSync(password, salt, 64)` and compares against the stored hash using `timingSafeEqual` (constant-time comparison to guard against timing attacks).

### 5.3 How the JWT Token Is Generated (`signAuthToken`)

When a user registers (`POST /api/auth/register`) or logs in (`POST /api/auth/login`), `signAuthToken(user)` builds a compact **HS256 JWT** (`<header>.<payload>.<signature>`) valid for **24 hours** (`TOKEN_TTL_SECONDS = 86400`):

1. **Header** (JSON -> Base64URL encoded):
   ```json
   {
     "alg": "HS256",
     "typ": "JWT"
   }
   ```
2. **Payload / Claims** (JSON -> Base64URL encoded):
   ```json
   {
     "sub": "user-uuid",
     "email": "admin@shiwanshsolution.com",
     "name": "Shiwansh Admin",
     "role": "admin",
     "iat": 1734836194,
     "exp": 1734922594
   }
   ```
   - `sub`: User's `userId` (UUID).
   - `email`, `name`, `role`: User profile and role (`"user"`, `"admin"`, or `"superadmin"`).
   - `iat`: Issued-at timestamp in Unix seconds.
   - `exp`: Expiration timestamp (`iat + 86400` seconds = 24 hours).
3. **Signature** (HMAC-SHA256):
   - Concatenates `signingInput = "<base64url(header)>.<base64url(payload)>"`.
   - Signs `signingInput` using `createHmac('sha256', JWT_SECRET)` (where `JWT_SECRET` comes from `backend/.env`).
   - Encodes the digest as Base64URL (`=` removed, `+` -> `-`, `/` -> `_`).
4. **Final Token**:
   ```text
   <base64url(header)>.<base64url(payload)>.<base64url(signature)>
   ```

### 5.4 How Tokens Are Stored in the Browser (`apiClient.js` & `AuthContext.jsx`)

To keep public user sessions completely isolated from admin sessions, `frontend/src/api/apiClient.js` uses **two separate `localStorage` keys**:

| Portal | `authScope` | `localStorage` Key | What It Grants |
| :--- | :--- | :--- | :--- |
| **User Portal (`/`)** | `'user'` | `shiwansh_user_token` | Public user login state (`Login`/`Register` swaps to `Logout`; no admin UI is ever shown) |
| **Admin Portal (`/admin`)** | `'admin'` | `shiwansh_admin_token` | Access to `/admin` and `/admin/menus`, plus Bearer auth for `POST/PUT/DELETE /api/menus` and `/api/auth/users` |

- On page reload, `AuthContext.jsx` checks `getStoredToken('user')` and `getStoredToken('admin')` independently and calls `GET /api/auth/me` with `Authorization: Bearer <token>` to confirm the token is still valid and restore the user state.
- If `GET /api/auth/me` returns `401` (expired/invalid token or deleted user), `AuthContext` clears that stored token automatically.

### 5.5 How the Backend Verifies Tokens and Enforces Roles

Every protected route passes through two Express middleware functions in `backend/middleware/authMiddleware.js`:

1. **`authenticate(req, res, next)`**:
   - Reads the `Authorization` header and requires format `Bearer <token>` (otherwise returns `401 Unauthorized`).
   - Calls `verifyAuthToken(token)`:
     - Splits the token into 3 segments (`header`, `payload`, `providedSig`).
     - Recomputes the expected HMAC-SHA256 signature using `JWT_SECRET` and compares using `timingSafeEqual` (any tampering fails immediately).
     - Parses the payload and checks `decoded.exp >= nowSeconds` (expired tokens return `401 Unauthorized`).
   - Sets `req.user = { userId: decoded.sub, email: decoded.email, name: decoded.name, role: decoded.role }`.

2. **`requireRole(...allowedRoles)`**:
   - Checks `allowedRoles.includes(req.user.role)` and returns `403 Forbidden` if the role is insufficient:
     - `POST /api/auth/register`: Public, and **always** hardcodes `role: 'user'` (any `role` sent in the body is ignored).
     - `POST/PUT/DELETE /api/menus`: Requires `requireRole('admin', 'superadmin')`.
     - `GET/POST /api/auth/users`: Requires `requireRole('superadmin')`.

---

## 6. Project Structure

```text
DyanamicMenuDemo/
├── .gitignore                        # Ignores node_modules/, .env, dist/, .DS_Store
├── PLAN.md                           # Architecture & implementation notes
├── README.md                         # This documentation
├── backend/
│   ├── .env.example                  # Environment variable template (copy to .env)
│   ├── .env                          # Your local secrets & config (DO NOT commit)
│   ├── package.json
│   ├── server.js                     # Express entry point, CORS, routes, error handler
│   ├── config/
│   │   └── dynamodb.js               # AWS SDK v3 DynamoDBClient & DocumentClient setup
│   ├── controllers/
│   │   ├── authController.js         # Register, login, profile, Super Admin user creation
│   │   └── menuController.js         # CRUD handlers & payload validation
│   ├── middleware/
│   │   └── authMiddleware.js         # authenticate (JWT) & requireRole(...)
│   ├── routes/
│   │   ├── authRoutes.js             # /api/auth/*
│   │   └── menuRoutes.js             # /api/menus/*
│   ├── scripts/
│   │   └── seedAdmins.js             # CLI script to seed/reset Admin & Super Admin
│   ├── services/
│   │   ├── authService.js            # DynamoDB user queries, auto-table check, seeding
│   │   └── menuService.js            # DynamoDB menu CRUD, hierarchy validation, promotion
│   └── utils/
│       └── authCrypto.js             # scrypt hashing + HS256 JWT sign/verify
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js                # Vite config + /api proxy -> http://localhost:5000
    ├── public/
    │   └── images/                   # Static images (hero-bg.jpg, etc.)
    └── src/
        ├── App.jsx                   # Route definitions for User & Admin portals
        ├── main.jsx
        ├── index.css                 # Tailwind CSS v4 import & base styles
        ├── admin/
        │   ├── AdminDashboard.jsx    # Metrics, team account creation, accounts table
        │   └── MenuManagement.jsx    # Add/Edit/Delete/Hide menus & nested submenus
        ├── api/
        │   ├── apiClient.js          # Fetch wrapper & scoped JWT storage
        │   ├── authApi.js
        │   └── menuApi.js
        ├── components/
        │   ├── AdminSidebar.jsx
        │   ├── AuthModal.jsx         # Login/Register modal for User Portal
        │   ├── MenuIcon.jsx
        │   ├── PasswordInput.jsx
        │   ├── UserFooter.jsx
        │   └── UserHeader.jsx        # Dynamic nav + nested submenu dropdowns
        ├── config/
        │   └── portalThemes.js
        ├── context/
        │   └── AuthContext.jsx       # Separate User & Admin auth contexts
        ├── hooks/
        │   └── useMenus.js           # Fetches menus & refreshes on tab focus
        ├── layouts/
        │   ├── AdminLayout.jsx       # Inline Admin sign-in + protected admin shell
        │   └── UserLayout.jsx
        ├── pages/
        │   ├── Dashboard.jsx         # Home hero page
        │   ├── Students.jsx          # Sample Students directory page
        │   ├── Reports.jsx           # Active menu hierarchy report
        │   └── DynamicFallbackPage.jsx # Renders any new custom route created in Admin
        └── utils/
            └── menuTree.js           # buildMenuTree() and flattenMenuTree()
```

---

## 7. Prerequisites

Install the following on your machine before starting:

1. **Node.js (v20 LTS or v22 LTS recommended; minimum v18.11+)**
   - Backend uses `node --watch` (built into Node v18.11+) and `node:crypto`.
   - Download from [nodejs.org](https://nodejs.org/).
   - Verify in terminal:
     ```bash
     node -v
     npm -v
     ```
2. **Git** (optional, to clone the repository)
3. **An AWS Account** (Free Tier is sufficient; steps below)

---

## 8. Step 1: Create an AWS Account

If you do not already have an AWS account:

1. Visit [https://aws.amazon.com](https://aws.amazon.com) and click **Create an AWS Account**.
2. Enter your **Root user email address** and choose an **AWS account name**, then click **Verify email address** and enter the verification code sent to your email.
3. Set a strong **Root user password**.
4. Choose **Personal – for your own projects** (or Business if setting up for an organization) and fill in your contact details.
5. Enter a valid debit/credit card for identity verification.
   > **Cost Note:** AWS DynamoDB offers an **Always Free Tier** (25 GB of storage and up to 25 WCUs/RCUs of provisioned capacity, or low On-Demand usage covered by free-tier credits for new accounts). A small demo app consumes virtually negligible read/write units when idle. Set up a **Billing Alarm / AWS Budget** of `$1` or `$5` so you are alerted immediately if anything unexpected runs.
6. Complete phone verification via SMS or voice call.
7. Select the **Basic support – Free** plan and click **Complete sign up**.
8. Sign in to the **AWS Management Console** as the **Root user**.
9. **Recommended Security Step:** Go to **IAM** -> **Dashboard** -> Enable **MFA (Multi-Factor Authentication)** on your Root user, and never use Root user keys inside code.
10. **Select Your AWS Region:** In the top-right bar of the AWS Console, select the region closest to you—for example, **Asia Pacific (Mumbai) `ap-south-1`** (the default in `backend/.env.example`) or **Asia Pacific (Sydney) `ap-southeast-2`**.
    > **Important:** Remember the exact region code (e.g., `ap-south-1`). You must create both DynamoDB tables in this **exact same region** and set `AWS_REGION` to this exact code in `backend/.env`.

---

## 9. Step 2: Create the DynamoDB Tables

This application uses **two** DynamoDB tables:
1. **`Menu`** — stores all navigation links and submenus.
2. **`users`** — stores registered users, admins, and superadmins.

> **Important:** DynamoDB table names and attribute names are **case-sensitive**. Match the names and key types below exactly.

### Table 1: Create the `Menu` Table

1. In the AWS Console search bar, type **DynamoDB** and open the **DynamoDB** service.
2. Verify the top-right region matches your chosen region (e.g., `ap-south-1`).
3. Click **Tables** in the left sidebar -> click **Create table**.
4. Configure the table:
   - **Table name:** `Menu`
   - **Partition key:** `menuId` — Type: **String**
   - **Sort key:** *(Leave empty)*
5. Under **Table settings**, select **Customize settings**:
   - **Capacity mode:** Choose **On-demand** (simplest for demos and unpredictable traffic—you only pay per request, $0 when idle) OR **Provisioned** with Read/Write capacity units within the Always Free Tier (e.g., `5` RCU / `5` WCU with Auto Scaling off).
6. Keep all other defaults and click **Create table**.
7. Wait a few seconds until the status changes from *Creating* to **Active**.

### Table 2: Create the `users` Table

1. Click **Create table** again.
2. Configure the table:
   - **Table name:** `users`
   - **Partition key:** `email` — Type: **String**
   - **Sort key:** *(Leave empty)*
3. Under **Table settings**, choose **Customize settings** -> **On-demand** (or Provisioned within Free Tier, matching Table 1).
4. Click **Create table** and wait until status is **Active**.

> **Note:** On startup, the backend (`backend/services/authService.js`) also checks if the `users` table exists and can auto-create it if the IAM user has `CreateTable` permissions. Creating both tables manually up front is still recommended so you can restrict IAM permissions cleanly and verify both tables exist in the right region.

*(Optional)* **Copy your Table ARNs** for the next step:
Click each table name -> expand **Additional info** -> copy the **Amazon Resource Name (ARN)** (it looks like `arn:aws:dynamodb:ap-south-1:123456789012:table/Menu`).

---

## 10. Step 3: Create an IAM User and Least-Privilege Policy

Never use your AWS Root account credentials in your application. Instead, create a dedicated **IAM User** with permissions limited strictly to DynamoDB on those two tables.

### 10.1 Create the IAM Policy (Recommended: Least Privilege)

1. In the AWS Console search bar, open **IAM**.
2. In the left sidebar, click **Policies** -> **Create policy**.
3. Switch the Policy editor from *Visual* to **JSON**.
4. Paste the following policy, replacing `YOUR_REGION` (e.g., `ap-south-1`) and `YOUR_ACCOUNT_ID` (your 12-digit AWS Account ID shown in the top-right profile menu):

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "DynamicMenuDynamoDBAccess",
      "Effect": "Allow",
      "Action": [
        "dynamodb:GetItem",
        "dynamodb:PutItem",
        "dynamodb:UpdateItem",
        "dynamodb:DeleteItem",
        "dynamodb:Scan",
        "dynamodb:DescribeTable",
        "dynamodb:CreateTable"
      ],
      "Resource": [
        "arn:aws:dynamodb:YOUR_REGION:YOUR_ACCOUNT_ID:table/Menu",
        "arn:aws:dynamodb:YOUR_REGION:YOUR_ACCOUNT_ID:table/users"
      ]
    }
  ]
}
```

> If you named your Menu table `Menus` instead of `Menu`, update the ARN in the JSON above accordingly.

5. Click **Next**.
6. Set **Policy name** to `DynamicMenuDynamoDBPolicy` (and an optional description), then click **Create policy**.

### 10.2 Create the IAM User and Attach the Policy

1. In **IAM**, go to **Users** -> click **Create user**.
2. **User name:** `dynamic-menu-app` (or `dynamic-menu-dev`).
3. Leave **Provide user access to the AWS Management Console** **unchecked** (this user only needs programmatic API/SDK access). Click **Next**.
4. On **Set permissions**:
   - Select **Attach policies directly**.
   - Search for `DynamicMenuDynamoDBPolicy` and check its box.
   - *(Alternative for quick sandbox testing only: you could attach `AmazonDynamoDBFullAccess`, though least-privilege `DynamicMenuDynamoDBPolicy` is strongly recommended).*
5. Click **Next** -> review -> click **Create user**.

---

## 11. Step 4: Generate Access Key and Secret Key

Now generate the programmatic credentials (`AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`) for the IAM user:

1. In **IAM -> Users**, click on **`dynamic-menu-app`**.
2. Open the **Security credentials** tab.
3. Scroll down to **Access keys** and click **Create access key**.
4. For **Access key best practices & alternatives**, select **Application running outside AWS** (or **Local code**).
5. Check the confirmation checkbox at the bottom and click **Next**.
6. *(Optional)* Add a description tag like `Local development for DynamicMenuDemo` and click **Create access key**.
7. You will now see:
   - **Access key** (starts with `AKIA...`) -> this is your **`AWS_ACCESS_KEY_ID`**
   - **Secret access key** -> this is your **`AWS_SECRET_ACCESS_KEY`**
8. **Copy both values immediately** (or click **Download .csv file** and save it somewhere private outside the project folder).
   > **Warning:** AWS displays the **Secret access key** **only once**. If you close this screen without saving it, you cannot view it again—you will have to delete the key and create a new one.

---

## 12. Step 5: Where and How to Store AWS Credentials Safely

How and where you store your keys depends on whether you are running locally or deploying to production:

### A. Local Development (Recommended for This Project): `backend/.env`

Store your keys in **`backend/.env`** (never in `frontend/`!).

1. Copy `backend/.env.example` to `backend/.env`:
   ```bash
   # PowerShell (Windows)
   Copy-Item backend\.env.example backend\.env

   # macOS / Linux / Git Bash
   cp backend/.env.example backend/.env
   ```
2. Open `backend/.env` and fill in `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, and `AWS_REGION`.
3. Why is this safe locally?
   - The root `.gitignore` explicitly excludes `.env` so Git will not track or push `backend/.env`.
   - `backend/server.js` and `backend/config/dynamodb.js` load `backend/.env` on the server side using `import 'dotenv/config'`.
   - The browser (`frontend/`) only talks to `/api/*` and **never** sees AWS credentials.

### B. Alternative Local Option: AWS CLI Profile (`~/.aws/credentials`)

Because `backend/config/dynamodb.js` uses the standard AWS SDK v3 `DynamoDBClient`, it automatically searches the standard AWS credential chain. If you do not want to put keys inside `backend/.env`:

1. Remove or comment out `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` in `backend/.env`.
2. Install AWS CLI and run:
   ```bash
   aws configure
   ```
3. Enter your Access Key ID, Secret Access Key, and default region (e.g., `ap-south-1`). AWS CLI saves them in:
   - **Windows:** `C:\Users\<YourUsername>\.aws\credentials`
   - **macOS / Linux:** `~/.aws/credentials`

### C. Production Hosting Best Practices

- **On AWS (EC2, ECS, Lambda, Elastic Beanstalk, App Runner):** **Do not use static access keys at all.** Attach an **IAM Role** with `DynamicMenuDynamoDBPolicy` directly to your compute resource—AWS SDK v3 picks it up automatically.
- **Outside AWS (Render, Railway, Fly.io, Heroku, VPS):** Store `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, and `JWT_SECRET` in the hosting provider's encrypted **Environment Variables / Secrets** dashboard.

### Rules You Must Always Follow

- **NEVER** put `AWS_ACCESS_KEY_ID` or `AWS_SECRET_ACCESS_KEY` in `frontend/` code or `VITE_*` variables (anything in React/Vite is bundled into public JavaScript visible in the browser).
- **NEVER** commit `.env` or downloaded AWS `.csv` files to GitHub/Git.
- **Delete or rotate keys** in **IAM -> Users -> Security credentials** if they are ever exposed or when you finish testing the project.

---

## 13. Step 6: Local Project Installation and Configuration

### 13.1 Clone or Open the Project

```bash
git clone <your-repo-url>
cd DyanamicMenuDemo
```

### 13.2 Install Backend Dependencies

```bash
cd backend
npm install
```

### 13.3 Install Frontend Dependencies

Open a terminal (or return to root first) and install frontend packages:

```bash
cd ../frontend
npm install
```

### 13.4 Configure `backend/.env`

Return to `backend/`, copy `.env.example` to `.env` if you haven't already, and edit `backend/.env`:

```env
# Server Configuration
PORT=5000
CORS_ORIGIN=http://localhost:5173

# AWS DynamoDB Configuration
AWS_REGION=ap-south-1
DYNAMODB_TABLE_NAME=Menu
DYNAMODB_USERS_TABLE_NAME=users

# Auth Token Secret (replace with a long random string!)
JWT_SECRET=replace_this_with_a_long_random_secret_string_at_least_32_chars

# Provisioned Admin & Super Admin Credentials (never exposed in public Register)
ADMIN_NAME=Shiwansh Admin
ADMIN_EMAIL=admin@shiwanshsolution.com
ADMIN_PASSWORD=Admin@123
SUPERADMIN_NAME=Shiwansh Super Admin
SUPERADMIN_EMAIL=superadmin@shiwanshsolution.com
SUPERADMIN_PASSWORD=SuperAdmin@123

# AWS Credentials (from Step 4 — leave out only if using ~/.aws/credentials or an IAM role)
AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE
AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY

# Optional: Only needed if running DynamoDB Local instead of AWS Cloud
# DYNAMODB_ENDPOINT=http://localhost:8000
```

> **Important Configuration Check:**
> - Notice `backend/config/dynamodb.js` falls back to `'Menus'` if `DYNAMODB_TABLE_NAME` is not set, whereas `.env.example` sets `DYNAMODB_TABLE_NAME=Menu`. Always set `DYNAMODB_TABLE_NAME` explicitly in `backend/.env` to match the **exact case-sensitive name** of the table you created in AWS DynamoDB.
> - Generate a strong `JWT_SECRET` (for example, run `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`).
> - Change `ADMIN_PASSWORD` and `SUPERADMIN_PASSWORD` to strong passwords if deploying beyond local testing.

---

## 14. Step 7: Seed Admin and Super Admin Accounts

From the `backend/` folder, run the seeder script to insert the default `admin` and `superadmin` accounts into your DynamoDB `users` table:

```bash
cd backend
npm run seed:admins
```

What this does:
- Reads `ADMIN_*` and `SUPERADMIN_*` from `backend/.env`.
- Hashes passwords with `scrypt` (random 16-byte salt per user).
- Inserts both users into the `users` table in DynamoDB (without overwriting if they already exist).
- *(Note: If you later change `ADMIN_PASSWORD` or `SUPERADMIN_PASSWORD` in `backend/.env` and want to update existing accounts in DynamoDB, run `npm run seed:admins -- --reset`.)*

*(The backend server also automatically runs `seedPrivilegedAccounts({ overwrite: false })` on startup, so running the script ahead of time is great for confirming your AWS DynamoDB connection works right away.)*

---

## 15. Step 8: Run and Verify the Application

You need **two terminals** running side by side.

### Terminal 1 — Start the Backend (`http://localhost:5000`)

```bash
cd backend
npm run dev
```

*(Use `npm start` for non-watch mode).*

Expected terminal output:
```text
Backend server running on http://localhost:5000 (DynamoDB tables: Menu, users)
```

Verify the backend health endpoint in a browser or terminal:
```bash
curl http://localhost:5000/api/health
```
Expected response:
```json
{
  "success": true,
  "status": "ok",
  "service": "dynamic-menu-backend",
  "region": "ap-south-1",
  "table": "Menu",
  "usersTable": "users"
}
```

### Terminal 2 — Start the Frontend (`http://localhost:5173`)

```bash
cd frontend
npm run dev
```

Vite starts on **`http://localhost:5173`** and automatically proxies all `/api/*` requests to **`http://localhost:5000`** (configured in `frontend/vite.config.js`).

### Production Frontend Build (Optional)

To test a production bundle of the frontend:
```bash
cd frontend
npm run build
npm run preview
```

---

## 16. Step 9: How to Use and Test Every Feature

Once both servers are running, open **`http://localhost:5173`** in your browser:

### 1. Public User Portal (`http://localhost:5173/`)
- Initially, if the `Menu` table is empty, the header displays a default **Home** link.
- Click **Login** or **Register** in the header (or hero card) to register a standard `user` account. This writes a new record with `role: "user"` into the DynamoDB `users` table and stores a JWT in `shiwansh_user_token`.

### 2. Admin & Super Admin Portal (`http://localhost:5173/admin`)
1. Open **`http://localhost:5173/admin`**.
2. Sign in with your configured **Admin** or **Super Admin** credentials from `backend/.env` (defaults in `.env.example`: `superadmin@shiwanshsolution.com` / `SuperAdmin@123`, or `admin@shiwanshsolution.com` / `Admin@123`).
   - Standard `user` accounts are rejected at `/admin`.
   - Admin tokens are stored in `shiwansh_admin_token`, keeping the public User Portal logged out unless a public user explicitly signs in.
3. **Create Top-Level Menus**:
   - Click **Menu Management** in the sidebar (`/admin/menus`).
   - Click **Load Default Home Link** (optional) or fill out the form:
     - **Label:** e.g. `Services`
     - **Route Path:** e.g. `/services`
     - **Parent Menu:** `None (Top-level Header Menu)`
     - **Icon:** choose from `dashboard`, `students`, `reports`, `book`, `calendar`, `settings`, `circle`
     - **Order:** `2`
     - **Active in Header:** checked
   - Click **Add Menu Item**.
   - Built-in React pages exist for `/` (Home), `/students` (Students directory), and `/reports` (active menu hierarchy report). Any other custom path (like `/services` or `/about`) automatically renders via `DynamicFallbackPage`!
4. **Create Nested Submenus**:
   - On any main menu row in the table, click **`+ Submenu`** (or choose a parent in the **Parent Menu** dropdown).
   - Add e.g. Label `Web Development`, Route Path `/services/web-development`, Order `1`, then click **Add Submenu**.
5. **Verify Live Updates on User Portal**:
   - Click **View Website** (or go back to `http://localhost:5173/`).
   - Hover over or click the arrow on **Services** in the header to see the **Web Development** dropdown submenu.
   - Open the **Menu** table in the AWS DynamoDB Console (**Explore table items**) to inspect the live records stored in the cloud!
6. **Test Hide & Delete Behavior**:
   - Clicking **Hide** on a parent menu hides both the parent and its submenus on the public site.
   - Clicking **Delete** on a parent menu removes the parent and promotes its submenus to top-level (`parentId: null`) so no child menus are accidentally lost.
7. **Super Admin Team Management (`/admin`)**:
   - When signed in as `superadmin`, the Overview page displays **Create Team Account** (create `admin`, `superadmin`, or `user` accounts) and the **Accounts** table listing all users from DynamoDB.

---

## 17. Database Schema and API Reference

### DynamoDB Table Schemas

#### Table 1: `Menu` (`DYNAMODB_TABLE_NAME`)
- **Partition Key:** `menuId` (`String`, UUID generated by backend)
- **Attributes:**
  - `menuId` (String) — Primary key
  - `label` (String) — Display label in header/footer
  - `path` (String) — Route path (auto-normalized to start with `/`)
  - `icon` (String) — Icon key (`dashboard`, `students`, `reports`, `book`, `calendar`, `settings`, `circle`)
  - `order` (Number) — Sort order ascending within sibling group
  - `isActive` (Boolean) — Controls visibility on public User Portal
  - `parentId` (String | null) — `menuId` of parent menu, or `null` for top-level
  - `createdAt` (String, ISO-8601)
  - `updatedAt` (String, ISO-8601)

#### Table 2: `users` (`DYNAMODB_USERS_TABLE_NAME`)
- **Partition Key:** `email` (`String`, lowercased & trimmed)
- **Attributes:**
  - `email` (String) — Primary key
  - `userId` (String, UUID)
  - `name` (String)
  - `passwordHash` (String, `salt:scryptHash`)
  - `role` (String: `"user"` | `"admin"` | `"superadmin"`)
  - `createdAt` (String, ISO-8601)
  - `updatedAt` (String, ISO-8601)

### Backend REST API Endpoints

| Method | Endpoint | Auth / Role | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Health check showing region and DynamoDB table names |
| `POST` | `/api/auth/register` | Public | Registers a standard `user` account (ignores any injected role) and returns JWT |
| `POST` | `/api/auth/login` | Public | Authenticates user/admin/superadmin and returns 24h HS256 JWT |
| `GET` | `/api/auth/me` | Bearer JWT | Verifies JWT and returns current authenticated user profile |
| `GET` | `/api/auth/users` | `superadmin` | Lists all accounts (sanitized, without `passwordHash`) |
| `POST` | `/api/auth/users` | `superadmin` | Provisions a new `admin`, `superadmin`, or `user` account |
| `GET` | `/api/menus` | Public | Lists menus sorted by `order` (pass `?activeOnly=true` to filter active hierarchy) |
| `GET` | `/api/menus/:id` | Public | Fetches a single menu item by `menuId` |
| `POST` | `/api/menus` | `admin`, `superadmin` | Creates a new menu item or submenu |
| `PUT` | `/api/menus/:id` | `admin`, `superadmin` | Updates menu fields and validates `parentId` hierarchy |
| `DELETE` | `/api/menus/:id` | `admin`, `superadmin` | Deletes menu item and promotes direct child submenus (`parentId: null`) |

---

## 18. Troubleshooting

| Error / Symptom | Likely Cause | Fix |
| :--- | :--- | :--- |
| `503: DynamoDB table "Menu" (partition key "menuId" (String)) was not found in region "..."` | Table doesn't exist in that region, or table name case mismatch (`Menu` vs `Menus` vs `menu`). | Create the table in AWS DynamoDB in the exact same region as `AWS_REGION`, and match `DYNAMODB_TABLE_NAME` / `DYNAMODB_USERS_TABLE_NAME` in `backend/.env` (case-sensitive). |
| `CredentialsProviderError` | Missing AWS credentials. | Ensure `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` are set in `backend/.env` (or configured via `aws configure` in `~/.aws/credentials`). |
| `UnrecognizedClientException` or `InvalidSignatureException` | Wrong/typo in Access Key ID or Secret Access Key, or key was deleted/deactivated in IAM. | Verify keys in `backend/.env` with no extra spaces or quotes, or generate a fresh IAM access key. |
| `AccessDeniedException` | IAM policy does not allow DynamoDB actions or specifies a different region/account ID/table name in `Resource` ARN. | Verify `DynamicMenuDynamoDBPolicy` includes your exact Region, 12-digit AWS Account ID, and exact table names. |
| `401: Session expired or invalid token` | JWT expired after 24 hours, token tampered with, or `JWT_SECRET` changed between restarts. | Log in again to obtain a fresh 24-hour JWT token. |
| CORS error in browser | Frontend running on a different port/origin than `CORS_ORIGIN`. | Update `CORS_ORIGIN` in `backend/.env` (supports comma-separated origins, default `http://localhost:5173`). |
| Login fails with `This email is not registered yet` for Admin | `seed:admins` failed or hasn't seeded due to AWS permission/table issue. | Fix DynamoDB/IAM setup and run `npm run seed:admins` in `backend/` (check terminal output for errors). |
