import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    // Auto-release expired holds first
    await prisma.eventSeat.updateMany({
      where: {
        eventId: id,
        status: 'HELD',
        holdExpiresAt: { lt: new Date() }
      },
      data: { status: 'AVAILABLE', heldByUserId: null, holdExpiresAt: null }
    });

    const event = await prisma.event.findUnique({
      where: { id },
      include: {
        venue: true,
        prices: { include: { category: true } }
      }
    });

    if (!event) return NextResponse.json({ error: 'Event not found' }, { status: 404 });

    const seats = await prisma.eventSeat.findMany({
      where: { eventId: id },
      include: { seat: { include: { category: true } } },
      orderBy: [{ seat: { row: 'asc' } }, { seat: { column: 'asc' } }]
    });

    return NextResponse.json({ event, seats });
  } catch (error) {
    console.error('Seats fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch seats' }, { status: 500 });
  }
}
