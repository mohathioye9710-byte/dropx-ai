import { prisma } from '@/lib/prisma';
async function permitted(id, userId) {
  return (
    typeof id === 'string' &&
    (!id.startsWith('custom-') ||
      !!(await prisma.mediaJob.findFirst({ where: { id, userId, status: 'music' } })))
  );
}
import { guard } from '@/lib/access';
import { NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { resolveMusicPath, isValidMusicId, getMusicDefaultOffset } from '@/lib/musicLibrary.mjs';
export async function POST(req) {
  const current = await guard(req);
  if (current.error) return current.error;
  if (
    !(await prisma.usageBucket.findFirst({
      where: { id: 'video-service', expires: { gt: new Date() } },
    }))
  )
    return Response.json({ error: 'Service vidéo hors ligne.' }, { status: 503 });
  const access = await guard(req, 'ai');
  if (access.error) return access.error;

  try {
    const { videoId, musicId = 'none', musicVolume = 0.18, startOffset } = await req.json();

    if (!videoId || !/^[a-f0-9]{6,32}$/.test(videoId)) {
      return NextResponse.json({ error: 'Identifiant vidéo invalide' }, { status: 400 });
    }

    if (
      !(await permitted(musicId, access.id)) ||
      !(await prisma.mediaJob.findFirst({ where: { userId: access.id, status: 'done', id: videoId } }))
    )
      return new Response(null, { status: 404 });

    if (musicId !== 'none' && (!isValidMusicId(musicId) || !resolveMusicPath(musicId)))
      return NextResponse.json({ error: 'Piste indisponible.' }, { status: 400 });
    const id = crypto.randomBytes(12).toString('hex');
    const payload = {
      remix: videoId,
      musicId,
      musicVolume: Number.isFinite(musicVolume) ? Math.max(0, Math.min(musicVolume, 1)) : 0.18,
      startOffset: Number.isFinite(startOffset)
        ? Math.max(0, Math.min(startOffset, 600))
        : getMusicDefaultOffset(musicId),
    };
    await prisma.mediaJob.create({
      data: { id, userId: access.id, status: 'queued', payload, result: { step: 'Mixage en attente' } },
    });
    return Response.json({ id }, { status: 202 });
  } catch {
    return NextResponse.json({ error: 'Échec de la préparation du mixage.' }, { status: 500 });
  }
}
