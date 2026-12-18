import { prisma } from '@/lib/prisma';
async function permitted(id, userId) {
  return (
    typeof id === 'string' &&
    (!id.startsWith('custom-') ||
      !!(await prisma.mediaJob.findFirst({ where: { id, userId, status: 'music' } })))
  );
}
import { NextResponse } from 'next/server';
import { guard, merchant, denied } from '@/lib/access';
import crypto from 'node:crypto';
const AVATAR_FILES = {
  aminata: 'aminata_ems.jpg',
  moussa: 'moussa.jpg',
  aminata_kitchen: 'aminata_kitchen.jpg',
  moussa_living: 'moussa_living.jpg',
};

export async function GET(req) {
  const userId = await merchant();
  if (!userId) return denied();
  const id = new URL(req.url).searchParams.get('id');
  const rows = await prisma.mediaJob.findMany({
    where: { userId, status: { not: 'music' }, ...(id ? { id } : {}) },
    orderBy: { createdAt: 'desc' },
    take: 20,
  });
  const jobs = rows.map((r) => ({ ...r.result, id: r.id, status: r.status, createdAt: r.createdAt }));
  if (!id) return Response.json({ jobs });
  return jobs.length
    ? Response.json(jobs[0])
    : Response.json({ error: 'Rendu introuvable.' }, { status: 404 });
}
export async function POST(req) {
  try {
    if (!(await merchant())) return denied();
    if (
      !(await prisma.usageBucket.findFirst({
        where: { id: 'video-service', expires: { gt: new Date() } },
      }))
    )
      return Response.json(
        { error: 'Service vidéo hors ligne. Les scripts restent disponibles.' },
        { status: 503 },
      );
    const access = await guard(req, 'video');
    if (access.error) return access.error;
    const {
      avatarId = 'aminata',
      text,
      language = 'fr',
      voice = 'victoria',
      quality = 'std',
      price,
      badgeText,
      ctaText,
      musicId = 'none',
      startOffset,
      musicVolume = 0.25,
    } = await req.json();

    if (
      !['fr', 'wo'].includes(language) ||
      !(await permitted(musicId, access.id)) ||
      !Object.hasOwn(AVATAR_FILES, avatarId) ||
      !['std', 'pro'].includes(quality)
    ) {
      return NextResponse.json({ error: 'Avatar inconnu' }, { status: 400 });
    }
    const cleanText = String(text || '')
      .replace(/[*#_~`]+/g, '')
      .trim()
      .slice(0, 900);
    if (cleanText.length < 10) {
      return NextResponse.json({ error: 'Texte de voix off trop court' }, { status: 400 });
    }

    const job = {
      id: crypto.randomBytes(6).toString('hex'),
      status: 'queued',
      step: 'En file d’attente…',
      progress: 2,
    };

    const params = {
      avatarId,
      text: cleanText,
      language,
      voice,
      quality,
      badgeText: badgeText || 'PAIEMENT À LA LIVRAISON  •  SÉNÉGAL',
      ctaText: ctaText || (price ? `COMMANDER  •  ${price}` : 'COMMANDER MAINTENANT'),
      musicId,
      startOffset: Number.isFinite(startOffset) ? Math.max(0, Math.min(600, startOffset)) : 0,
      musicVolume: Number.isFinite(musicVolume) ? Math.max(0, Math.min(1, musicVolume)) : 0.25,
    };

    await prisma.mediaJob.create({
      data: { id: job.id, userId: access.id, status: 'queued', payload: params, result: job },
    });
    return NextResponse.json(job);
  } catch (error) {
    console.error('Avatar Video error:', error);
    return NextResponse.json({ error: 'Rendu indisponible' }, { status: 500 });
  }
}
