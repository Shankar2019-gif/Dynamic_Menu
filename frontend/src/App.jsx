import { Navigate, Route, Routes } from 'react-router-dom';
import AuditLogsPage from './admin/AuditLogsPage.jsx';
import MenuManagement from './admin/MenuManagement.jsx';
import PermissionManagement from './admin/PermissionManagement.jsx';
import RoleManagement from './admin/RoleManagement.jsx';
import UserManagement from './admin/UserManagement.jsx';
import PortalDashboard from './components/PortalDashboard.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import PortalLayout from './layouts/PortalLayout.jsx';
import DynamicPortalPage from './pages/DynamicPortalPage.jsx';
import EpfoHomePage from './pages/EpfoHomePage.jsx';
import LoginPage from './pages/LoginPage.jsx';

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/" element={<EpfoHomePage />} />
        <Route path="/login" element={<LoginPage />} />

        {/* Protected RBAC ERP Workspace */}
        <Route element={<PortalLayout />}>
          <Route path="/dashboard" element={<PortalDashboard />} />
          <Route path="/menus" element={<Navigate to="/admin/menus" replace />} />
          <Route path="/admin/users" element={<UserManagement />} />
          <Route path="/admin/roles" element={<RoleManagement />} />
          <Route path="/admin/menus" element={<MenuManagement />} />
          <Route path="/admin/permissions" element={<PermissionManagement />} />
          <Route path="/admin/audit-logs" element={<AuditLogsPage />} />
          <Route path="*" element={<DynamicPortalPage />} />
        </Route>

        {/* Legacy Super Admin bookmark convenience */}
        <Route path="/superadmin" element={<PortalLayout defaultRoleHint="superadmin" />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="users" element={<Navigate to="/admin/users" replace />} />
          <Route path="roles" element={<Navigate to="/admin/roles" replace />} />
          <Route path="menus" element={<Navigate to="/admin/menus" replace />} />
          <Route path="permissions" element={<Navigate to="/admin/permissions" replace />} />
          <Route path="audit-logs" element={<Navigate to="/admin/audit-logs" replace />} />
          <Route path="*" element={<DynamicPortalPage />} />
        </Route>
      </Routes>
    </AuthProvider>
  );
}
