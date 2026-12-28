import { Suspense } from 'react';
import { cookies } from 'next/headers';
import AdminDashboard from './AdminDashboard';
import LoginForm from './LoginForm';
import { getAdminToken } from '@/lib/auth';

async function AdminAuthGate() {
  const cookieStore = await cookies();
  const isAuthenticated =
    Boolean(process.env.ADMIN_PASSWORD) &&
    cookieStore.get('admin_auth')?.value === getAdminToken();

  if (!isAuthenticated) {
    return <LoginForm />;
  }

  return <AdminDashboard />;
}

export default function AdminPage() {
  return (
    <Suspense fallback={<main className="p-8">Chargement...</main>}>
      <AdminAuthGate />
    </Suspense>
  );
}