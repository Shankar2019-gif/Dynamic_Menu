# Shiwansh Solution (DynamicMenuDemo) — Project Notes & Resume Plan

## 1. Tech Stack & Design Guidelines
- **Frontend:** React + Vite + React Router v6 + Tailwind CSS v4 (`@tailwindcss/vite`) (`frontend/`)
- **Backend:** Node.js + Express + AWS SDK v3 (`backend/`)
- **Database:** AWS DynamoDB (`ap-southeast-2` or configured `AWS_REGION`)
  - **`menu` table** (partition key: `menuId` String) — stores portal-scoped menus and nested submenus (`portal`: `'user' | 'admin' | 'superadmin'`, `parentId`)
  - **`users` table** (partition key: `email` String) — stores Employee (`user`), `admin`, and `superadmin` accounts
- **UI Palette (Unified Across Employee, Admin & Super Admin Portals):**
  - Page / workspace background: `#FFF7EB`
  - Sidebar / Topbar / Card header: `#F9F0E0`
  - Hover highlights, primary buttons & Sign-In emphasis: `#A2AB73`
  - Hero background image: `frontend/public/images/hero-bg.jpg` (used in Employee Workspace overview)

## 2. Role-Isolated Portals Architecture

### Backend (`backend/`)
- **`config/dynamodb.js`**: AWS SDK v3 `DynamoDBClient` (`dynamoClient`) + `DynamoDBDocumentClient` (`docClient`), exporting `TABLE_NAME` and `USERS_TABLE_NAME`.
- **`utils/authCrypto.js`**: `scrypt` password hashing (`16`-byte salt + `timingSafeEqual`) and HS256 JWT signing/verification (`signAuthToken`, `verifyAuthToken`, 24h TTL).
- **`middleware/authMiddleware.js`**: `authenticate` (Bearer JWT verification) and `requireRole(...allowedRoles)`.
- **`services/authService.js`**, **`controllers/authController.js`**, **`routes/authRoutes.js`**:
  - `POST /api/auth/register`: Public self-registration strictly creates `role: 'user'` (Employee) accounts.
  - `POST /api/auth/login`: Authenticates against DynamoDB `users`, supports optional `portal` role validation (`403 ROLE_MISMATCH` if signing into another role's portal), and lazily ensures default Employee (`user`), `admin`, and `superadmin` demo accounts exist on first login.
  - `GET /api/auth/me`: Validates JWT and returns current user profile.
  - `GET /api/auth/users` & `POST /api/auth/users`: Protected by `requireRole('superadmin')` to list accounts and provision `user`, `admin`, or `superadmin` credentials.
- **`scripts/seedAdmins.js`**: CLI seeder (`npm run seed:accounts` or `npm run seed:admins`, plus `--reset`) to create/update Employee (`user`), `admin`, and `superadmin` accounts in DynamoDB.
- **`services/menuService.js`**, **`controllers/menuController.js`**, **`routes/menuRoutes.js`**:
  - All `/api/menus` routes (`GET`, `GET /:id`, `POST`, `PUT`, `DELETE`) require `authenticate` and `requireRole('user', 'admin', 'superadmin')`.
  - **Strict portal isolation:** `portal` is always derived from `req.user.role` (ignoring any client-supplied `portal` parameter). Legacy items without `portal` resolve to `'user'`.
  - Cross-portal reads/edits/deletes return `403 Forbidden`; parent assignments validate that the parent belongs to the same portal (`400`).
  - Deleting a main menu promotes only its direct child submenus in the same portal (`parentId: null`).

### Frontend (`frontend/src/`)
- **API & Auth State:**
  - `api/apiClient.js`: Scoped JWT storage (`shiwansh_user_token`, `shiwansh_admin_token`, `shiwansh_superadmin_token`) so Employee, Admin, and Super Admin sessions never collide.
  - `context/AuthContext.jsx`: Role-scoped sessions (`loginToPortal`, `registerEmployee`, `logoutFromPortal`, `getPortalSession`).
  - `config/portalThemes.js`: Unified `PORTAL_CONFIGS` (`user`, `admin`, `superadmin`) with `resolvePortalRoute()` and portal-specific starter menus.
  - `hooks/useMenus.js` & `api/menuApi.js`: Portal-scoped authenticated CRUD via `authScope` (`'user' | 'admin' | 'superadmin'`).
- **3 Separate Portal Routes (`App.jsx` + `layouts/PortalLayout.jsx`):**
  - **Employee Portal (`/`)**: Role-checked login & Employee registration (`PortalLoginScreen.jsx`), Employee Overview (`PortalDashboard.jsx`), Menu Management (`/menus`), and isolated Employee sidebar menus/submenus (`PortalSidebar.jsx`).
  - **Admin Portal (`/admin`)**: Role-checked Admin login, Admin Overview, Menu Management (`/admin/menus`), and isolated Admin sidebar menus/submenus.
  - **Super Admin Portal (`/superadmin`)**: Role-checked Super Admin login, Super Admin Overview (including **Create Portal Account** & **Accounts** table), Menu Management (`/superadmin/menus`), and isolated Super Admin sidebar menus/submenus.

## 3. How to Run Locally
- **Terminal 1 (Backend, `http://localhost:5000`):**
  ```powershell
  cd backend
  npm run dev
  ```
- **Terminal 2 (Frontend, `http://localhost:5173`):**
  ```powershell
  cd frontend
  npm run dev
  ```
- **Seed / Reset All 3 Default Portal Accounts (optional; backend also auto-seeds on startup):**
  ```powershell
  cd backend
  npm run seed:accounts
  ```
- **Default Provisioned Credentials (override in `backend/.env`):**
  - **Employee (`user`):** `employee@shiwanshsolution.com` / `Employee@123`
  - **Admin (`admin`):** `admin@shiwanshsolution.com` / `Admin@123`
  - **Super Admin (`superadmin`):** `superadmin@shiwanshsolution.com` / `SuperAdmin@123`
