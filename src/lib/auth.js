import GoogleProvider from 'next-auth/providers/google';
import CredentialsProvider from 'next-auth/providers/credentials';
import { prisma } from './prisma';
import { emailOf, redeem } from './identity';
export const authOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.YOUTUBE_CLIENT_ID,
      clientSecret: process.env.YOUTUBE_CLIENT_SECRET,
    }),
    CredentialsProvider({
      name: 'Code e-mail',
      credentials: { email: { type: 'email' }, code: { type: 'text' }, name: { type: 'text' } },
      async authorize(credentials) {
        const email = emailOf(credentials?.email);
        if (!(await redeem(email, credentials?.code))) return null;
        return {
          id: email,
          email,
          name:
            String(credentials.name || '')
              .trim()
              .slice(0, 80) || email.split('@')[0],
        };
      },
    }),
  ],
  session: { strategy: 'jwt', maxAge: 7 * 86400 },
  pages: { signIn: '/login', error: '/login' },
  callbacks: {
    async signIn({ user, account, profile }) {
      const email = emailOf(user.email);
      if (!email || (account.provider === 'google' && profile?.email_verified !== true)) return false;
      const db = await prisma.user.upsert({
        where: { email },
        update: {},
        create: { email, name: user.name, image: user.image },
      });
      user.id = db.id;
      user.version = db.sessionVersion;
      return true;
    },
    async jwt({ token, user, account }) {
      if (user) {
        token.sub = user.id;
        token.ver = user.version;
        token.provider = account.provider;
      }
      if (!token.sub || !Number.isInteger(token.ver)) return null;
      const current = await prisma.user.findUnique({
        where: { id: token.sub },
        select: { sessionVersion: true, name: true, image: true },
      });
      if (!current || current.sessionVersion !== token.ver) return null;
      return { ...token, name: current.name, picture: current.image };
    },
    async session({ session, token }) {
      session.user.id = token.sub;
      session.user.provider = token.provider;
      return session;
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
};
