import { Suspense } from 'react';
import { cookies } from 'next/headers';
import AdminDashboard from './AdminDashboard';
import LoginForm from './LoginForm';

async function AdminAuthGate() {
  const cookieStore = await cookies();
  const isAuthenticated = cookieStore.get('admin_auth')?.value === 'authenticated';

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