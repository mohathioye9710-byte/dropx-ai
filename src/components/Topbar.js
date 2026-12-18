'use client';
import { useSession, signOut } from 'next-auth/react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { request } from '@/lib/client';
export default function Topbar() {
  const { data } = useSession(),
    path = usePathname();
  const [prefs, set] = useState({}),
    [n, count] = useState(0);
  useEffect(() => {
    request('/api/profile')
      .then((r) => {
        set(r.preferences || {});
        if (r.preferences?.orders !== false)
          return request('/api/orders/cod?status=NOUVEAU').then((d) => count(d.count));
      })
      .catch(() => {});
  }, [path]);
  return (
    <header className="top">
      <Link href="/">DropX</Link>
      {prefs.orders !== false && n > 0 && <Link href="/orders">{n} à confirmer</Link>}
      <Link
        href="/settings"
        aria-label="Paramètres"
        className="monogram"
        style={{ background: { bleu: '#b5d9ff', rose: '#ffbdd5' }[prefs.avatar] || '#9df9c4' }}
      >
        {data?.user?.name?.[0]?.toUpperCase() || 'D'}
      </Link>
      <button onClick={() => signOut({ callbackUrl: '/' })}>Déconnexion</button>
    </header>
  );
}
