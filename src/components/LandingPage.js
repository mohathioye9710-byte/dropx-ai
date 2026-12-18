import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, PackageCheck, Store, Video } from 'lucide-react';
export default function LandingPage() {
  return (
    <div className="marketing">
      <div className="dx">
        <nav className="row">
          <Link className="brand" href="/">
            <b>DX</b>DropX
          </Link>
          <div className="row">
            <Link href="/inspirations">Exemple</Link>
            <a href="#tarifs">Tarifs</a>
            <Link href="/tutoriels">Tutoriels</Link>
            <Link href="/ads">Studio IA</Link>
          </div>
          <Link href="/login" className="action">
            Se connecter
          </Link>
        </nav>
        <main>
          <section className="intro">
            <div>
              <span className="eyebrow">E-COMMERCE · SÉNÉGAL</span>
              <h1>
                Crée ta boutique Shopify pour vendre <em>au Sénégal.</em>
              </h1>
              <p>
                Prépare tes fiches produits avec l’IA, fixe tes prix en FCFA et suis chaque commande
                jusqu’au paiement à la livraison.
              </p>
              <div className="row">
                <Link className="primary" href="/register">
                  Créer ma première fiche <ArrowRight size={18} />
                </Link>
                <Link className="action" href="/inspirations">
                  Voir un exemple
                </Link>
              </div>
              <p style={{ fontSize: 14 }}>Commence gratuitement. Shopify est requis pour publier.</p>
            </div>
            <figure>
              <Image
                src="/avatars/aminata_kitchen.jpg"
                fill
                priority
                sizes="(max-width:600px) 95vw, 480px"
                alt="Démonstration du mini-hachoir dans une cuisine"
              />
              <figcaption>
                <span>FICHE DE DÉMONSTRATION</span>
                <strong>Mini-hachoir de cuisine</strong>
                <div>
                  12 500 FCFA <b>Livraison à Dakar</b>
                </div>
              </figcaption>
            </figure>
          </section>
          <section className="grid">
            {[
              [
                Store,
                'Ta fiche produit',
                'Importe un lien ou commence avec tes propres photos et descriptions.',
              ],
              [
                Video,
                'Ton studio vidéo',
                'Prépare plusieurs scripts et écoute la voix off avant de lancer le rendu.',
              ],
              [
                PackageCheck,
                'Ta caisse',
                'Retrouve les ventes à confirmer, les frais et les versements des livreurs.',
              ],
            ].map(([Icon, title, copy]) => (
              <article key={title} className="panel">
                <Icon color="#9df9c4" />
                <h2 style={{ marginBlock: 14 }}>{title}</h2>
                <p>{copy}</p>
              </article>
            ))}
          </section>
          <section className="stack" id="tarifs">
            <h2>Une boutique · 0 FCFA pour démarrer</h2>
            <p>
              10 opérations IA ou média et une demande de rendu par jour, selon la disponibilité du
              service. Les frais Shopify et de livraison restent à ta charge. Les offres payantes
              disponibles apparaissent dans tes paramètres.
            </p>
            <details>
              <summary>Comment le client règle-t-il sa commande ?</summary>
              <p>
                Il choisit les espèces, Wave ou Orange Money à la livraison. Tu confirmes ensuite le
                montant réellement encaissé.
              </p>
            </details>
            <details>
              <summary>Comment tester une commande ?</summary>
              <p>
                Dans l’éditeur, choisis Aperçu puis Tester la commande. Aucun achat ne sera envoyé à
                Shopify.
              </p>
            </details>
          </section>
        </main>
        <footer className="row">
          <span>© DropX AI</span>
          <Link href="/aide">Assistance et confidentialité</Link>
          <Link href="/tutoriels">Guides pratiques</Link>
        </footer>
      </div>
    </div>
  );
}
