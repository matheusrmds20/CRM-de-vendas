import { Navigate, Route, Routes } from 'react-router-dom';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { CompaniesPage } from './pages/CompaniesPage';
import { AdminCompaniesPage } from './pages/AdminCompaniesPage';
import { LeadsPage } from './pages/LeadsPage';
import { ConfigPage } from './pages/ConfigPage';
import { AppLayout } from './components/layout/AppLayout';
import { AuthProvider } from './contexts/AuthContext';
import { useAuth } from './contexts/useAuth';

const LoadingScreen = () => (
  <div className="h-screen w-screen flex items-center justify-center bg-[#FAF6F0]">
    <div className="animate-spin rounded-full h-12 w-12 border-4 border-[#B75828] border-t-transparent" />
  </div>
);

function ProtectedRoutes() {
  const { isAuthenticated, isLoading, user } = useAuth();

  if (isLoading) {
    return <LoadingScreen />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  const isAdmin = user?.role === 'admin';

  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route
          path="/empresas"
          element={isAdmin ? <AdminCompaniesPage /> : <CompaniesPage />}
        />
        <Route path="/leads" element={<LeadsPage />} />
        <Route path="/config" element={<ConfigPage isAdmin={isAdmin} />} />
      </Route>
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

function AppRoutes() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return <LoadingScreen />;
  }

  return (
    <Routes>
      <Route
        path="/login"
        element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <LoginPage />}
      />
      <Route path="*" element={<ProtectedRoutes />} />
    </Routes>
  );
}

function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}

export default App;
