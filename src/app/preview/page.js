import ProductBuilder from '@/components/ProductBuilder';
export const metadata = { title: 'Modifier une fiche · DropX' };
export default async function Page({ searchParams }) {
  const { id, manual } = await searchParams;
  const draftId = typeof id === 'string' ? id : '';
  return <ProductBuilder key={draftId} draftId={draftId} manual={manual === '1'} editor={true} />;
}
