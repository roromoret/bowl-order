import type { Metadata } from 'next';
import { Dancing_Script, Fraunces, Lora } from 'next/font/google';
import CreditsBadge from '@/components/CreditsBadge';
import './globals.css';

const dancingScript = Dancing_Script({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-dancing-script',
});

const fraunces = Fraunces({
  subsets: ['latin'],
  weight: ['600', '700', '800'],
  variable: '--font-fraunces',
});

const lora = Lora({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  style: ['normal', 'italic'],
  variable: '--font-lora',
});

export const metadata: Metadata = {
  title: "Pokebowls d'Elia",
  description: 'Compose ton pokebowl pour le 13 février 2027',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="fr"
      className={`${dancingScript.variable} ${fraunces.variable} ${lora.variable}`}
    >
      <body className="antialiased bg-caramel text-ink min-h-screen">
        {children}
        <CreditsBadge />
      </body>
    </html>
  );
}