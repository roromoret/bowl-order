'use client';

import { useState } from 'react';

export default function CreditsBadge() {
  const [open, setOpen] = useState(false);

  return (
    <div className="fixed bottom-3 right-3 z-50 flex flex-col items-end gap-2">
      {open && (
        <div className="max-w-xs rounded-2xl bg-white border border-peach-dark shadow-lg px-4 py-3 text-xs text-ink space-y-1.5">
          <div className="flex items-center justify-between gap-4">
            <span className="font-display font-semibold text-cocoa">Crédits</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-muted hover:text-cocoa font-bold text-sm leading-none"
              aria-label="Fermer"
            >
              ×
            </button>
          </div>
          <p className="text-muted leading-relaxed">
            Icône :{' '}
            <a
              href="https://www.flaticon.com/free-icons/poke-bowl"
              target="_blank"
              rel="noopener noreferrer"
              title="poke bowl icons"
              className="underline underline-offset-2 text-cocoa hover:text-caramel transition"
            >
              Poke bowl icons created by Magnific - Flaticon
            </a>
          </p>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Informations et crédits"
        className="h-6 w-6 rounded-full bg-white/20 hover:bg-white/35 text-white border border-white/30 text-[11px] font-serif italic font-semibold flex items-center justify-center backdrop-blur-sm transition shadow-sm"
      >
        i
      </button>
    </div>
  );
}