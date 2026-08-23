import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(req: Request) {
  try {
    const { seatId, userId } = await req.json();

    if (!seatId) {
      return NextResponse.json({ error: 'seatId required' }, { status: 400 });
    }

    // Block organisers and admins from holding/booking seats
    if (userId) {
      const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
      if (user && (user.role === 'ORGANISER' || user.role === 'ADMIN')) {
        return NextResponse.json({ error: 'Organisers and Admins cannot book seats. Use a customer account.' }, { status: 403 });
      }
    }

    const TTL_MINUTES = 10;
    const holdExpiresAt = new Date();
    holdExpiresAt.setMinutes(holdExpiresAt.getMinutes() + TTL_MINUTES);

    // Atomic update: only update if AVAILABLE or if existing hold is expired
    const result = await prisma.eventSeat.updateMany({
      where: {
        id: seatId,
        OR: [
          { status: 'AVAILABLE' },
          { status: 'HELD', heldByUserId: userId }, // allow re-holding your own seat
          { status: 'HELD', holdExpiresAt: { lt: new Date() } } // expired hold
        ]
      },
      data: {
        status: 'HELD',
        heldByUserId: userId || null,
        holdExpiresAt
      }
    });

    if (result.count === 0) {
      return NextResponse.json({ error: 'Seat is no longer available. Someone else got it first!' }, { status: 409 });
    }

    return NextResponse.json({ success: true, holdExpiresAt, ttlMinutes: TTL_MINUTES });
  } catch (error) {
    console.error('Hold error:', error);
    return NextResponse.json({ error: 'Failed to hold seat' }, { status: 500 });
  }
}
