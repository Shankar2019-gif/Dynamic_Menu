# Shiwansh Solution (DynamicMenuDemo) — Project Notes & Resume Plan

**Conversation ID to resume:** `5a856c25-23c2-4aed-8639-cad914bc97f1`

## 1. Tech Stack & Design Guidelines
- **Frontend:** React + Vite + React Router v6 + Tailwind CSS v4 (`@tailwindcss/vite`) (`frontend/`)
- **Backend:** Node.js + Express + AWS SDK v3 (`backend/`)
- **Database:** AWS DynamoDB (`ap-southeast-2`)
  - **`menu` table** (partition key: `menuId` String) — stores header items and nested submenus (`parentId`)
  - **`users` table** (partition key: `email` String) — stores registered & provisioned accounts (`user`, `admin`, `superadmin`)
- **UI Palette (Unified Across User, Admin & Super Admin Portals):**
  - Page / workspace background: `#FFF7EB`
  - Header / Footer / Admin Sidebar / Modal header: `#F9F0E0`
  - Hover highlights, primary buttons & Login/Register emphasis: `#A2AB73`
  - Hero background image: `frontend/public/images/hero-bg.jpg` (used in Home hero card)
- **Teaching style:** Explain every file and design decision clearly before/after making changes.

## 2. What Is Built & Verified

### Backend (`backend/`)
- **`config/dynamodb.js`**: AWS SDK v3 `DynamoDBClient` (`dynamoClient`) + `DynamoDBDocumentClient` (`docClient`), exporting `TABLE_NAME` (`menu`) and `USERS_TABLE_NAME` (`users`).
- **`utils/authCrypto.js`**: `scrypt` password hashing (`16`-byte salt + `timingSafeEqual`) and HS256 JWT signing/verification (`signAuthToken`, `verifyAuthToken`, 24h TTL).
- **`middleware/authMiddleware.js`**: `authenticate` (Bearer JWT verification) and `requireRole(...allowedRoles)`.
- **`services/authService.js`**, **`controllers/authController.js`**, **`routes/authRoutes.js`**:
  - `POST /api/auth/register`: Public self-registration strictly creates `role: 'user'` accounts (ignores any role injected in request body).
  - `POST /api/auth/login`: Authenticates against DynamoDB `users` and returns signed JWT (`USER_NOT_REGISTERED` error code if unregistered). Lazily ensures default `admin` and `superadmin` accounts are seeded on first login if needed.
  - `GET /api/auth/me`: Validates JWT and returns current user profile.
  - `GET /api/auth/users` & `POST /api/auth/users`: Protected by `requireRole('superadmin')` to list accounts and provision `admin`, `superadmin`, or `user` credentials.
- **`scripts/seedAdmins.js`**: CLI seeder (`npm run seed:admins`, or `npm run seed:admins -- --reset`) to create/update `admin` and `superadmin` accounts in DynamoDB.
- **`services/menuService.js`**, **`controllers/menuController.js`**, **`routes/menuRoutes.js`**:
  - Public `GET /api/menus` (`?activeOnly=true`) and `GET /api/menus/:id`; JWT `admin`/`superadmin` protected `POST`, `PUT`, `DELETE`.
  - **Submenu support (`parentId`)**:
    - Validates `parentId` exists and rejects self-parenting or circular chains (`400`).
    - When `activeOnly=true`, hiding a parent menu automatically excludes its child submenus.
    - When deleting a main menu, direct child submenus are promoted to top-level (`parentId: null`) instead of deleted (`promotedCount` returned), allowing them to stay top-level or be reassigned under another `menuId`.
- **`server.js`**: Express + CORS + `/api/health` + `/api/menus` + `/api/auth` + DynamoDB error handling + auto-seed on startup (`seedPrivilegedAccounts({ overwrite: false })`).

### Frontend (`frontend/src/`)
- **API & Auth State:**
  - `api/apiClient.js`: Scoped JWT storage separating **User Portal** (`shiwansh_user_token`) from **Admin Portal** (`shiwansh_admin_token`), so logging into `/admin` as `admin` or `superadmin` never displays a logged-in name, role, or Admin link on the User Portal.
  - `api/menuApi.js` & `api/authApi.js`: Public reads and `authScope: 'admin'` mutations.
  - `context/AuthContext.jsx`: Separate `user`/`login`/`register`/`logout` and `adminUser`/`loginAdmin`/`logoutAdmin` flows.
  - `hooks/useMenus.js`: Fetches menus with `activeOnly` support, deduplicates in-flight requests, ignores out-of-order responses, and refreshes silently on browser `focus` / `visibilitychange`.
  - `utils/menuTree.js`: `buildMenuTree()` and `flattenMenuTree()` helpers.
- **User Portal (`/*` via `layouts/UserLayout.jsx`):**
  - `components/UserHeader.jsx`: `#F9F0E0` sticky header with **Shiwansh Solution** brand, dynamic top-level navigation (defaulting to **Home** when empty) with nested `#F9F0E0` dropdown submenus and `#A2AB73` hover effects, plus highlighted **Login** / **Register** buttons (swaps to **Logout** when logged in without displaying any name or admin link).
  - `components/UserFooter.jsx`: `#F9F0E0` footer with **Shiwansh Solution** copy and top-level dynamic links.
  - `components/AuthModal.jsx` & `components/PasswordInput.jsx`: Login & user-only Register modal popups (fixed drag-select backdrop close bug with `mouseDownOnBackdropRef`, plus Show/Hide password toggle).
  - Pages: `pages/Dashboard.jsx` (clean hero card with `/images/hero-bg.jpg`), `pages/Students.jsx`, `pages/Reports.jsx` (hierarchical sections table), `pages/DynamicFallbackPage.jsx`.
- **Admin & Super Admin Portal (`/admin/*` via `layouts/AdminLayout.jsx`):**
  - Direct inline **Admin Sign In** form at `/admin` (rejects `user` accounts inline; opens Overview + Menu Management immediately for `admin` and `superadmin`).
  - `config/portalThemes.js` & `components/AdminSidebar.jsx`: Unified `#FFF7EB` / `#F9F0E0` / `#A2AB73` application styling.
  - `admin/AdminDashboard.jsx`: Menu metrics, quick actions, and (for `superadmin` only) **Create Team Account** form + **Accounts** table.
  - `admin/MenuManagement.jsx`: Add/Edit form with **Parent Menu** selector (`menuId`), **`+ Submenu`** quick-add button on main menu rows, indented hierarchy (`↳`), smart sibling ordering, and parent-delete confirmation warning that submenus move to top-level.

### Verified Checks (Completed in This Session)
- Backend `node --check` on all backend modules.
- Unit checks (`verify-auth.mjs`): `scrypt` hashing, HS256 JWT claims & tamper rejection, `authenticate` / `requireRole` (`401`/`403`/`200`).
- Live AWS DynamoDB checks:
  - `seedAdmins.js` created `admin@shiwanshsolution.com` and `superadmin@shiwanshsolution.com` in `users`, and live `loginUser()` verified both.
  - Live `menuService` round-trip (`verify-submenus.mjs`) verified submenu creation, hide-cascading, delete-promotion (`parentId: null`), and re-assignment under a new parent `menuId`.
- Frontend SSR checks (`verify-portals.mjs`) and `npm run build` (`vite build`, 52 modules, Tailwind CSS bundle).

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
- **Seed / Reset Admin Credentials (optional):**
  ```powershell
  cd backend
  npm run seed:admins
  ```
- **Default Provisioned Credentials (override in `backend/.env`):**
  - **Admin:** `admin@shiwanshsolution.com` / `Admin@123`
  - **Super Admin:** `superadmin@shiwanshsolution.com` / `SuperAdmin@123`

## 4. Next Steps When Resuming Later
1. **Browser QA:** Test adding submenus, hovering/clicking header dropdowns (desktop & mobile), deleting a main menu (confirming submenus promote to top-level), and re-attaching them under a new parent menu ID in `/admin/menus`.
2. **Optional Enhancements:**
   - Remove unused `frontend/public/images/admin-bg.jpg` and `superadmin-bg.jpg` if no longer needed.
   - Add page-content editing (CMS fields per menu route) or Super Admin account edit/delete actions.
   - Set custom `JWT_SECRET`, `ADMIN_PASSWORD`, and `SUPERADMIN_PASSWORD` in `backend/.env`.

> Security reminder: `backend/.env` holds temporary IAM keys (`dynamic-menu-dev`) and is ignored by `.gitignore`. Delete/rotate those keys in AWS IAM once you finish this project.
