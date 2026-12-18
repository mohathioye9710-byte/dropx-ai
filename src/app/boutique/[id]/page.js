import { notFound } from 'next/navigation';
import Checkout from '@/components/Checkout';
import { publicCatalog } from '@/lib/catalog';
import { prisma } from '@/lib/prisma';
export const metadata = { robots: { index: false } };
export default async function Boutique({ params }) {
  const { id } = await params;
  const listing = await prisma.listing.findFirst({ where: { id, published: true } });
  if (!listing) notFound();
  return (
    <main className="checkoutWrap">
      <Checkout catalog={publicCatalog(listing.catalog)} id={id} />
    </main>
  );
}
