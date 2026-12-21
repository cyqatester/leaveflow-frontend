import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import axios from 'axios';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import { AppLayout, ProtectedRoute } from './components/AppLayout';
import { ApplyLeavePage } from './pages/ApplyLeavePage';
import { DashboardPage } from './pages/DashboardPage';
import { DirectoryPage } from './pages/DirectoryPage';
import { DepartmentsPage } from './pages/DepartmentsPage';
import { ChangePasswordPage } from './pages/ChangePasswordPage';
import { LoginPage } from './pages/LoginPage';
import { PlaceholderPage } from './pages/PlaceholderPage';
import { RequestsPage } from './pages/RequestsPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      retry: (failureCount, error) => {
        // Authentication, authorization, validation, and other 4xx errors are not transient.
        if (axios.isAxiosError(error) && error.response && error.response.status < 500) return false;
        return failureCount < 1;
      },
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,
    },
    mutations: { retry: false },
  },
});

export default function App() {
  return <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
            <Route index element={<DashboardPage />} />
            <Route path="apply-leave" element={<ApplyLeavePage />} />
            <Route path="account/password" element={<ChangePasswordPage />} />
            <Route path="requests" element={<RequestsPage />} />
            <Route path="my-requests" element={<RequestsPage myOnly />} />
            <Route path="team" element={<DirectoryPage type="team" />} />
            <Route path="employees" element={<DirectoryPage type="employees" />} />
            <Route path="administrators" element={<DirectoryPage type="administrators" />} />
            <Route path="departments" element={<DepartmentsPage />} />
            <Route path="reports" element={<PlaceholderPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  </QueryClientProvider>;
}
