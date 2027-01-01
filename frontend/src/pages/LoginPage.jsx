import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import EpfoFooter from '../components/EpfoFooter.jsx';
import EpfoHeader from '../components/EpfoHeader.jsx';
import PortalLoginScreen from '../components/PortalLoginScreen.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function LoginPage() {
  const { isAuthenticated, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && isAuthenticated) {
      navigate('/dashboard', { replace: true });
    }
  }, [isAuthenticated, loading, navigate]);

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F6FC]">
      <EpfoHeader />
      <main
        id="main-content"
        className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6 lg:px-8"
      >
        <PortalLoginScreen loading={loading} redirectTo="/dashboard" />
      </main>
      <EpfoFooter />
    </div>
  );
}
