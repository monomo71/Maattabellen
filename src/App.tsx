import { Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { DashboardPage } from './pages/DashboardPage';
import { ProductsPage } from './pages/ProductsPage';
import { GroupsPage } from './pages/GroupsPage';
import { SettingsPage } from './pages/SettingsPage';
import { PdfTextSettingsPage } from './pages/PdfTextSettingsPage';
import { PngTextSettingsPage } from './pages/PngTextSettingsPage';
import { UsersPage } from './pages/UsersPage';
import { ExportsPage } from './pages/ExportsPage';
import { MediaPage } from './pages/MediaPage';
import { ImportPage } from './pages/ImportPage';
import { LoginPage } from './pages/LoginPage';
import { useAuth } from './auth/AuthContext';

export default function App() {
  const { auth } = useAuth();

  if (!auth) {
    return (
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <Layout>
      <Routes>
        <Route path="/login" element={<Navigate to="/" replace />} />
        <Route path="/" element={<DashboardPage />} />
        <Route path="/products" element={<ProductsPage />} />
        <Route path="/import" element={<ImportPage />} />
        <Route path="/groups" element={<GroupsPage />} />
        <Route path="/exports" element={<ExportsPage />} />
        <Route path="/media" element={<MediaPage />} />
        <Route path="/users" element={<UsersPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/settings/png-texts" element={<PngTextSettingsPage />} />
        <Route path="/settings/pdf-texts" element={<PdfTextSettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}
