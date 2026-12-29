import { Suspense } from 'react';
import { cookies } from 'next/headers';
import AdminDashboard from './AdminDashboard';
import LoginForm from './LoginForm';
import { getAdminToken } from '@/lib/auth';

type PageProps = {
  searchParams: Promise<{ key?: string }>;
};

async function AdminAuthGate({ searchParams }: PageProps) {
  const params = await searchParams;
  const cookieStore = await cookies();
  const requiredKey = process.env.EVENT_KEY;

  const isAuthenticated =
    Boolean(process.env.ADMIN_PASSWORD) &&
    cookieStore.get('admin_auth')?.value === getAdminToken();

  if (isAuthenticated) {
    return <AdminDashboard eventKey={requiredKey} />;
  }

  if (requiredKey) {
    const keyFromUrl = params.key;
    const keyFromCookie = cookieStore.get('event_key')?.value;

    if (keyFromUrl !== requiredKey && keyFromCookie !== requiredKey) {
      return (
        <div className="min-h-screen bg-caramel flex flex-col items-center justify-center px-4 py-10">
          <main className="w-full max-w-sm bg-white rounded-3xl shadow-xl p-8 space-y-3 text-center text-ink">
            <span className="inline-block bg-peach text-cocoa font-display font-bold text-lg px-4 py-1 rounded-xl">
              Accès privé
            </span>
            <p className="text-sm text-muted">
              Utilise le lien d’invitation partagé dans le groupe pour accéder au site.
            </p>
          </main>
        </div>
      );
    }
  }

  return <LoginForm eventKey={requiredKey} />;
}

export default function AdminPage(props: PageProps) {
  return (
    <Suspense fallback={<main className="p-8 text-white">Chargement...</main>}>
      <AdminAuthGate searchParams={props.searchParams} />
    </Suspense>
  );
}