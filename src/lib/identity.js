import { createHmac, createHash, randomInt } from 'node:crypto';
import { prisma } from './prisma';
export function emailOf(raw) {
  const email = String(raw || '')
    .trim()
    .toLowerCase();
  return email.length <= 254 && /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email) ? email : null;
}
export function digest(email, code) {
  return createHmac('sha256', process.env.NEXTAUTH_SECRET)
    .update('otp:' + email + ':' + code)
    .digest('hex');
}
export async function allow(key, limit, seconds = 3600) {
  const slot = Math.floor(Date.now() / (seconds * 1000));
  const id = createHash('sha256')
    .update(key + ':' + slot)
    .digest('hex');
  const expires = new Date((slot + 1) * seconds * 1000);
  const bucket = await prisma.usageBucket.upsert({
    where: { id },
    create: { id, count: 1, expires },
    update: { count: { increment: 1 } },
  });
  if (randomInt(100) === 0)
    await prisma.usageBucket.deleteMany({ where: { expires: { lt: new Date() } } });
  return bucket.count <= limit;
}
export async function redeem(email, code) {
  if (!email || !/^\d{6}$/.test(code)) return false;
  const valid = { email, expires: { gt: new Date() }, attempts: { lt: 5 } };
  const result = await prisma.verification.deleteMany({
    where: { ...valid, digest: digest(email, code) },
  });
  if (result.count === 1) return true;
  await prisma.verification.updateMany({ where: valid, data: { attempts: { increment: 1 } } });
  return false;
}
