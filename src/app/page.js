import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import Link from 'next/link';
import LandingPage from '@/components/LandingPage';
import { prisma } from '@/lib/prisma';
export default async function Dashboard() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return <LandingPage />;
  const userId = session.user.id;
  const drafts = await prisma.activity.findMany({
    where: { userId, type: 'DRAFT' },
    orderBy: { createdAt: 'desc' },
    take: 4,
  });
  return (
    <div className="dx stack">
      <small>ESPACE VENDEUR</small>
      <h1>Bienvenue, {session.user.name}</h1>
      <div className="grid">
        {[
          ['Préparer une fiche', 'Importer un produit ou partir de zéro', '/analyzer'],
          ['Connecter Shopify', 'Autoriser la publication en FCFA', '/settings#shopify'],
          ['Studio vidéo', 'Préparer une publicité', '/ads'],
          ['Livraisons', 'Confirmer les commandes et les encaissements', '/orders'],
        ].map(([title, desc, url]) => (
          <Link key={url} href={url} className="panel stack">
            <h2>{title} ↗</h2>
            <p>{desc}</p>
          </Link>
        ))}
      </div>
      <h2>Fiches récentes</h2>
      {drafts.map((d) => (
        <Link key={d.id} className="panel" href={'/preview?id=' + d.id}>
          {d.description} →
        </Link>
      ))}
      <Link href="/stores">Toutes mes fiches →</Link>
    </div>
  );
}
