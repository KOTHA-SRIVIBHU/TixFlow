import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

// Release (deselect) a single held seat back to AVAILABLE
export async function POST(req: Request) {
  try {
    const { seatId, userId } = await req.json();

    if (!seatId || !userId) {
      return NextResponse.json({ error: 'seatId and userId required' }, { status: 400 });
    }

    // Only release if this user holds the seat and it's not booked
    const result = await prisma.eventSeat.updateMany({
      where: {
        id: seatId,
        status: 'HELD',
        heldByUserId: userId
      },
      data: {
        status: 'AVAILABLE',
        heldByUserId: null,
        holdExpiresAt: null
      }
    });

    if (result.count === 0) {
      return NextResponse.json({ error: 'Seat is not held by you or is already released.' }, { status: 409 });
    }

    return NextResponse.json({ success: true, message: 'Seat released successfully.' });
  } catch (error) {
    console.error('Release error:', error);
    return NextResponse.json({ error: 'Failed to release seat' }, { status: 500 });
  }
}
