import nodemailer from 'nodemailer';
import { randomInt } from 'node:crypto';
import { allow, emailOf, digest } from '@/lib/identity';
import { prisma } from '@/lib/prisma';
export async function POST(request) {
  try {
    const email = emailOf((await request.json()).email);
    if (!email) return Response.json({ error: 'Adresse invalide.' }, { status: 400 });
    if (
      !(await allow('mail:' + email, 1, 60)) ||
      !(await allow('mail-hour:' + email, 6)) ||
      !(await allow('mail-total', 150))
    )
      return Response.json({ error: 'Trop de demandes. Réessaie plus tard.' }, { status: 429 });
    const code = String(randomInt(100000, 1000000));
    const record = {
      email,
      digest: digest(email, code),
      expires: new Date(Date.now() + 600000),
      attempts: 0,
    };
    await prisma.verification.upsert({ where: { email }, create: record, update: record });
    try {
      const sender = process.env.EMAIL_SERVER_USER;
      const mail = nodemailer.createTransport(
        process.env.EMAIL_SERVER_URL || {
          service: 'gmail',
          auth: { user: sender, pass: process.env.EMAIL_SERVER_PASSWORD },
        },
      );
      await mail.sendMail({
        from: 'DropX <' + sender + '>',
        to: email,
        subject: 'Ton code DropX',
        text:
          'Code de connexion DropX : ' +
          code +
          '. Il expire dans 10 minutes. Ne le partage avec personne.',
      });
    } catch {
      await prisma.verification.deleteMany({ where: { email, digest: record.digest } });
      throw Error('mail');
    }
    return Response.json({ success: true });
  } catch {
    return Response.json({ error: 'Envoi impossible pour le moment.' }, { status: 503 });
  }
}
