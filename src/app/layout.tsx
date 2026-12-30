import type { Metadata } from 'next';
import './globals.css';
import './portal-patient.css';

export const metadata: Metadata = {
  title: 'Diagnóstico Fisiometabólico',
  description: 'Avaliação fisiometabólica completa',
  applicationName: 'Diagnóstico Fisiometabólico',
  manifest: '/site.webmanifest',
  icons: {
    icon: [{ url: '/favicon.png', type: 'image/png' }],
    shortcut: ['/favicon.png'],
    apple: [{ url: '/apple-touch-icon.png', type: 'image/png' }],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
