import Link from 'next/link';
export default function Page() {
  return (
    <main className="dx authBox">
      <div className="panel stack">
        <h1>Partenariats</h1>
        <p>Les inscriptions au programme sont fermées.</p>
        <Link href="/">Retour à DropX</Link>
      </div>
    </main>
  );
}
