'use client';
import Link from 'next/link';
import { signIn } from 'next-auth/react';
import { useState } from 'react';
function destination() {
  const raw = new URLSearchParams(location.search).get('next');
  const url = new URL(raw || '/', location.origin);
  return url.origin === location.origin ? url.href : location.origin + '/';
}
export default function AccessForm({ register = false }) {
  const [sent, setSent] = useState(false),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState('');
  const [email, setEmail] = useState(''),
    [name, setName] = useState('');
  async function submit(e) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setMessage('');
    try {
      if (!sent || e.nativeEvent.submitter?.name === 'resend') {
        const res = await fetch('/api/auth/send-code', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email }),
        });
        if (!res.ok) throw Error((await res.json()).error);
        setSent(true);
        setMessage('Code envoyé. Il est valable 10 minutes.');
      } else {
        const result = await signIn('credentials', {
          email,
          name,
          code: form.get('code'),
          redirect: false,
        });
        if (!result?.ok || result.error) throw Error('Code incorrect ou expiré.');
        location.assign(destination());
      }
    } catch (err) {
      setMessage(err.message || 'Connexion impossible. Réessaie.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="dx authBox">
      <form className="panel stack" onSubmit={submit}>
        <Link href="/">← DropX</Link>
        <h1>{register ? 'Créer mon compte' : 'Me connecter'}</h1>
        <p>Un code unique par e-mail suffit. Tu peux aussi utiliser Google.</p>
        {register && (
          <label>
            Prénom
            <input
              autoComplete="given-name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
            />
          </label>
        )}
        <label>
          Adresse e-mail
          <input
            type="email"
            required
            autoComplete="email"
            readOnly={sent}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        {sent && (
          <label>
            Code à 6 chiffres
            <input
              name="code"
              inputMode="numeric"
              required
              pattern="[0-9]{6}"
              autoComplete="one-time-code"
              maxLength={6}
            />
          </label>
        )}
        <p role="status">{message}</p>
        <button className="primary" disabled={busy}>
          {busy ? 'Un instant…' : sent ? 'Valider le code' : 'Recevoir mon code'}
        </button>
        {sent && (
          <>
            <button name="resend" formNoValidate disabled={busy}>
              Renvoyer le code
            </button>
            <button
              type="button"
              onClick={() => {
                setSent(false);
                setMessage('');
              }}
            >
              Modifier mon adresse
            </button>
          </>
        )}
        <button type="button" onClick={() => signIn('google', { callbackUrl: destination() })}>
          Continuer avec Google
        </button>
        <Link href={register ? '/login' : '/register'}>
          {register ? 'Déjà inscrit ? Me connecter' : 'Créer mon compte'}
        </Link>
      </form>
    </main>
  );
}
