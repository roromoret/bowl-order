'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function LoginForm() {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const router = useRouter();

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
    <main className="max-w-sm mx-auto p-8 space-y-4">
      <h1 className="text-xl font-bold">Accès Admin</h1>
      <form onSubmit={handleLogin} className="space-y-3">
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Mot de passe"
          className="border px-3 py-2 w-full rounded"
        />
        <button type="submit" className="border px-4 py-2 rounded bg-black text-white w-full">
          Se connecter
        </button>
        {error && <p className="text-sm text-red-500">{error}</p>}
      </form>
    </main>
  );
}