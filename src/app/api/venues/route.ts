import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const venues = await prisma.venue.findMany({
      include: {
        categories: true,
        _count: { select: { seats: true, events: true } }
      },
      orderBy: { createdAt: 'desc' }
    });
    return NextResponse.json(venues);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch venues' }, { status: 500 });
  }
}
