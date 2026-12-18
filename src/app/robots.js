export default function robots() {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/api/',
        '/settings',
        '/orders',
        '/analytics',
        '/stores',
        '/preview',
        '/analyzer',
        '/ads',
        '/social',
        '/store-design',
        '/shopify',
        '/generate',
      ],
    },
  };
}
