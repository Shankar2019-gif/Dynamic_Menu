import { Link, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import AdminLayout from './layouts/AdminLayout.jsx';
import UserLayout from './layouts/UserLayout.jsx';
import AdminDashboard from './admin/AdminDashboard.jsx';
import MenuManagement from './admin/MenuManagement.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Students from './pages/Students.jsx';
import Reports from './pages/Reports.jsx';
import DynamicFallbackPage from './pages/DynamicFallbackPage.jsx';

function AdminNotFound() {
  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-xs">
      <h2 className="text-lg font-bold text-stone-900">Page Not Found</h2>
      <p className="mt-2 text-sm text-stone-600">
        The page you are looking for does not exist.
      </p>
      <Link
        to="/admin"
        className="mt-4 inline-flex rounded-xl border border-[#8e9760] bg-[#A2AB73] px-4 py-2 text-sm font-semibold text-stone-950 transition hover:bg-[#919a63]"
      >
        Back to Overview
      </Link>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminDashboard />} />
          <Route path="menus" element={<MenuManagement />} />
          <Route path="*" element={<AdminNotFound />} />
        </Route>

        <Route path="/" element={<UserLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="students" element={<Students />} />
          <Route path="reports" element={<Reports />} />
          <Route path="*" element={<DynamicFallbackPage />} />
        </Route>
      </Routes>
    </AuthProvider>
  );
}
