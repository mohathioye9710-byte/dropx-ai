import './globals.css';
import Sidebar from '@/components/Sidebar';
import Topbar from '@/components/Topbar';
import { Providers } from '@/components/Providers';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';

export const metadata = {
  title: 'DropX AI | Vente en ligne au Sénégal',
  description:
    'Prépare tes fiches Shopify et tes publicités avec l’IA. Suis les commandes à la livraison et les coûts en FCFA.',
  icons: {
    icon: [
      { url: '/logo.png', sizes: 'any' },
      { url: '/logo.png', type: 'image/png' },
    ],
    shortcut: '/logo.png',
    apple: '/logo.png',
  },
};

export default async function RootLayout({ children }) {
  const session = await getServerSession(authOptions);

  return (
    <html lang="fr-SN">
      <body>
        <div className="dropmagic-grid"></div>
        <Providers session={session}>
          {session ? (
            <div className="app-container">
              <Sidebar />
              <main className="main-content">
                <Topbar />
                <div className="page-content animate-fade-in">{children}</div>
              </main>
            </div>
          ) : (
            <div
              className="public-content"
              style={{ minHeight: '100vh', position: 'relative', zIndex: 1 }}
            >
              {children}
            </div>
          )}
        </Providers>
      </body>
    </html>
  );
}
