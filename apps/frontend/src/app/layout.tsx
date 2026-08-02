/**
 * @file app/layout.tsx
 * @description Root layout with IITH branding, fonts, and providers.
 */

import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { Providers } from '@/components/Providers';

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});

export const metadata: Metadata = {
  title: {
    template: '%s | IITH Yenagoa Fees Portal',
    default: 'IITH Yenagoa Fees Payment Portal',
  },
  description:
    'Official fees payment portal for the International Institute of Tourism and Hospitality, Yenagoa, Bayelsa State, Nigeria.',
  keywords: ['IITH', 'Yenagoa', 'fees', 'payment', 'tourism', 'hospitality', 'Bayelsa'],
  authors: [{ name: 'International Institute of Tourism and Hospitality, Yenagoa' }],
  robots: 'noindex, nofollow', // Payment portal should not be indexed
  icons: {
    icon: '/favicon.ico',
    apple: '/apple-touch-icon.png',
  },
  openGraph: {
    title: 'IITH Yenagoa Fees Payment Portal',
    description: 'Pay your school fees securely online.',
    siteName: 'IITH Yenagoa',
    locale: 'en_NG',
    type: 'website',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <body className="min-h-screen bg-background font-sans antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
