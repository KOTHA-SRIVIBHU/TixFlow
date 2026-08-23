import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(req: Request) {
  try {
    const { userId, eventId, categoryId } = await req.json();

    if (!userId || !eventId || !categoryId) {
      return NextResponse.json({ error: 'userId, eventId, and categoryId required' }, { status: 400 });
    }

    // Check if seats are actually AVAILABLE for this category first
    const availableSeats = await prisma.eventSeat.count({
      where: {
        eventId,
        status: 'AVAILABLE',
        seat: { categoryId }
      }
    });

    if (availableSeats > 0) {
      return NextResponse.json({
        error: `There are ${availableSeats} seats still available in this category! You don't need the waitlist — go book directly.`,
        availableSeats
      }, { status: 400 });
    }

    // Check if user already on waitlist for this category
    const existing = await prisma.waitlist.findFirst({
      where: { userId, eventId, categoryId, status: { in: ['WAITING', 'OFFERED'] } }
    });

    if (existing) {
      return NextResponse.json({ error: 'You are already on the waitlist for this category.' }, { status: 400 });
    }

    const entry = await prisma.waitlist.create({
      data: { userId, eventId, categoryId, status: 'WAITING' }
    });

    // Get position in queue
    const position = await prisma.waitlist.count({
      where: { eventId, categoryId, status: 'WAITING', createdAt: { lte: entry.createdAt } }
    });

    console.log(`[WAITLIST] User ${userId} joined queue at position ${position} for event ${eventId}, category ${categoryId}`);

    return NextResponse.json({ success: true, entry, position });
  } catch (error) {
    console.error('Waitlist error:', error);
    return NextResponse.json({ error: 'Failed to join waitlist' }, { status: 500 });
  }
}
