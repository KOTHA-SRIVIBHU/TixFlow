import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(req: Request) {
  try {
    const { userId } = await req.json();

    if (!userId) {
      return NextResponse.json({ error: 'userId required' }, { status: 400 });
    }

    const bookings = await prisma.booking.findMany({
      where: { userId },
      include: {
        event: { include: { venue: true } },
        seats: {
          include: {
            eventSeat: {
              include: {
                seat: { include: { category: true } }
              }
            }
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    return NextResponse.json(bookings);
  } catch (error) {
    console.error('History error:', error);
    return NextResponse.json({ error: 'Failed to fetch booking history' }, { status: 500 });
  }
}
