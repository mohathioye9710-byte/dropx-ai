'use client';
import { useState, useEffect } from 'react';
import { useSession, signOut } from 'next-auth/react';
import { request } from '@/lib/client';
export default function Settings() {
  const { data } = useSession();
  const [info, show] = useState(null),
    [message, set] = useState(''),
    [busy, lock] = useState(false),
    [closing, close] = useState(false);
  useEffect(() => {
    Promise.all(['/api/profile', '/api/integrations', '/api/stripe/checkout'].map((p) => request(p)))
      .then(([user, shop, billing]) => {
        show({ user, shop, billing });
        const params = new URLSearchParams(location.search);
        if (params.has('error')) set('Connexion refusée. Vérifie les autorisations et la devise XOF.');
        if (params.has('payment'))
          set('Retour de Stripe. Les droits seront actualisés après confirmation du règlement.');
      })
      .catch(() => set('Chargement impossible. Réessaie.'));
  }, []);
  if (!info) return <p>{message || 'Chargement…'}</p>;
  const { user, shop, billing } = info;
  async function run(fn) {
    lock(true);
    set('');
    try {
      await fn();
    } catch (e) {
      set(e.message);
    } finally {
      lock(false);
    }
  }
  return (
    <div className="dx narrow stack">
      <h1>Paramètres</h1>
      {message && (
        <p className="panel toolbar" role="status">
          {message}
        </p>
      )}
      <form
        className="panel stack"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          run(async () => {
            await request(
              '/api/profile',
              { name: f.get('name'), avatar: f.get('avatar'), orders: f.has('orders') },
              'PATCH',
            );
            location.reload();
          });
        }}
      >
        <h2>Profil et sécurité</h2>
        <p>
          {user.email} · Connexion par{' '}
          {data?.user?.provider === 'google' ? 'Google' : 'code à usage unique'}
        </p>
        <label>
          Nom
          <input required defaultValue={user.name} name="name" maxLength={80} />
        </label>
        <label>
          Couleur de mon avatar
          <select defaultValue={user.preferences?.avatar} name="avatar">
            <option value="vert">Vert</option>
            <option value="bleu">Bleu</option>
            <option value="rose">Rose</option>
          </select>
        </label>
        <label>
          <input type="checkbox" defaultChecked={user.preferences?.orders ?? true} name="orders" />{' '}
          Afficher les commandes à confirmer dans la barre de navigation
        </label>
        <button className="primary" disabled={busy}>
          Enregistrer les modifications
        </button>
      </form>
      <section className="panel stack" id="shopify">
        <h2>Shopify</h2>
        {shop.connected ? (
          <>
            <p>{shop.domain} · Connectée</p>
            <button
              disabled={busy}
              onClick={() => {
                if (
                  confirm(
                    'Retirer la connexion et désactiver les fiches DropX publiées ? Les produits restent sur Shopify.',
                  )
                )
                  run(async () => {
                    await request('/api/integrations', {}, 'DELETE');
                    location.reload();
                  });
              }}
            >
              Déconnecter la boutique
            </button>
            <p>Pour révoquer aussi l’autorisation côté Shopify, désinstalle DropX dans Shopify.</p>
          </>
        ) : (
          <form action="/api/shopify/auth" className="stack">
            <label>
              Domaine Shopify en XOF
              <input required name="shop" placeholder="ma-boutique.myshopify.com" />
            </label>
            <button>Autoriser la connexion</button>
          </form>
        )}
      </section>
      <section className="panel stack">
        <h2>DropX {user.admin ? 'Administrateur' : user.pro ? 'Pro' : 'Gratuit'}</h2>
        <p>
          Une boutique · {user.admin ? 1000 : user.pro ? 100 : 10} opérations IA ou média et{' '}
          {user.admin ? 25 : user.pro ? 5 : 1} demande(s) vidéo par jour. Le rendu nécessite un service
          vidéo actif.
        </p>
        {billing.price && (
          <p>Pro · {billing.price} · Renouvellement automatique. Gestion et résiliation via Stripe.</p>
        )}
        {billing.price || user.subscription ? (
          <button
            disabled={busy}
            onClick={() =>
              run(async () => {
                const r = await request('/api/stripe/checkout', { price: billing.price });
                location.assign(r.url);
              })
            }
          >
            {user.subscription ? 'Gérer ou résilier' : 'Souscrire à Pro'}
          </button>
        ) : (
          <p>Les nouvelles souscriptions Pro sont suspendues.</p>
        )}
      </section>
      <details className="panel">
        <summary>Fermer mon compte</summary>
        <p>
          Cette action supprime définitivement le profil, les fiches, les commandes et le suivi dans
          DropX. Les produits Shopify restent sur Shopify.
        </p>
        {!closing ? (
          <button
            disabled={busy}
            onClick={() =>
              run(async () => {
                await request('/api/auth/send-code', { email: user.email });
                close(true);
              })
            }
          >
            Obtenir un code de confirmation
          </button>
        ) : (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const f = Object.fromEntries(new FormData(e.currentTarget));
              run(async () => {
                await request('/api/profile', f, 'DELETE');
                await signOut({ callbackUrl: '/' });
              });
            }}
          >
            <label>
              Code reçu
              <input required name="code" />
            </label>
            <label>
              Écris SUPPRIMER
              <input required name="confirm" />
            </label>
            <button disabled={busy}>Supprimer définitivement</button>
          </form>
        )}
      </details>
    </div>
  );
}
