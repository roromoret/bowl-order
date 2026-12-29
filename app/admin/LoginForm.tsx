'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

function setCookie(name: string, value: string, days = 7) {
  if (typeof document === 'undefined') return;
  const maxAge = days * 24 * 60 * 60;
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${maxAge}; SameSite=Lax`;
}

type LoginFormProps = {
  eventKey?: string;
};

export default function LoginForm({ eventKey }: LoginFormProps) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const router = useRouter();

  const homeHref = eventKey ? `/?key=${encodeURIComponent(eventKey)}` : '/';

  useEffect(() => {
    if (eventKey) {
      setCookie('event_key', eventKey, 7);
    }
  }, [eventKey]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const res = await fetch('/api/admin-auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });

    if (res.ok) {
      router.refresh();
    } else {
      setError('Mot de passe incorrect.');
    }
  };

  return (
    <div className="min-h-screen bg-caramel flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm bg-white rounded-3xl shadow-xl p-8 space-y-5 text-ink">
        <div className="text-center space-y-1">
          <span className="inline-block bg-peach text-cocoa font-display font-bold text-lg px-4 py-1 rounded-xl">
            Accès Admin
          </span>
          <p className="text-sm text-muted">Espace réservé à l’organisation.</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-3">
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Mot de passe"
            className="w-full rounded-2xl border-2 border-peach-dark bg-cream px-4 py-3 text-center text-ink placeholder:text-muted/60 focus:border-caramel focus:outline-none"
          />
          <button
            type="submit"
            className="w-full rounded-2xl bg-caramel hover:bg-caramel-dark text-white font-display font-bold py-3 transition shadow-md"
          >
            Se connecter
          </button>
          {error && <p className="text-sm text-red-600 text-center font-medium">{error}</p>}
        </form>

        <div className="pt-3 border-t border-peach-dark text-center">
          <Link
            href={homeHref}
            className="text-sm text-muted hover:text-cocoa underline underline-offset-4"
          >
            ← Retour à l’accueil
          </Link>
        </div>
      </div>
    </div>
  );
}