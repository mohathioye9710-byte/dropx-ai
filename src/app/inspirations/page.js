import Link from 'next/link';
import Checkout from '@/components/Checkout';
export const metadata = { title: 'Exemple de fiche · DropX' };
export default function Demo() {
  return (
    <main className="checkoutWrap stack">
      <Link href="/">← DropX</Link>
      <Checkout
        catalog={{
          title: 'Mini-hachoir de cuisine',
          description:
            'Exemple fictif. Choisis une offre et une zone pour tester le montant à la livraison.',
          storeName: 'Démonstration',
          price: 12500,
          stock: 10,
          images: ['/avatars/aminata_kitchen.jpg'],
          color: '#155c49',
        }}
      />
      <Link href="/analyzer">Créer ma fiche →</Link>
    </main>
  );
}
