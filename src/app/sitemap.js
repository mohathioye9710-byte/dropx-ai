export default function sitemap() {
  const base = process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL;
  return base
    ? ['/', '/inspirations', '/tutoriels', '/aide'].map((path) => ({ url: new URL(path, base).href }))
    : [];
}
