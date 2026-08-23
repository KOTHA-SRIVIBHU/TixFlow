import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

// Cancel a single seat from a confirmed booking
// If all seats in the booking are cancelled, the whole booking becomes CANCELLED
export async function POST(req: Request) {
  try {
    const { bookingSeatId, userId } = await req.json();

    if (!bookingSeatId || !userId) {
      return NextResponse.json({ error: 'bookingSeatId and userId required' }, { status: 400 });
    }

    // Find the booking seat record
    const bookingSeat = await prisma.bookingSeat.findUnique({
      where: { id: bookingSeatId },
      include: {
        booking: {
          include: {
            seats: true
          }
        },
        eventSeat: {
          include: {
            seat: { include: { category: true } }
          }
        }
      }
    });

    if (!bookingSeat) {
      return NextResponse.json({ error: 'Booking seat not found' }, { status: 404 });
    }

    // Verify this booking belongs to this user
    if (bookingSeat.booking.userId !== userId) {
      return NextResponse.json({ error: 'Unauthorized: this booking does not belong to you' }, { status: 403 });
    }

    if (bookingSeat.booking.status === 'CANCELLED') {
      return NextResponse.json({ error: 'Booking is already cancelled' }, { status: 400 });
    }

    const eventId = bookingSeat.eventSeat.eventId;
    const categoryId = bookingSeat.eventSeat.seat.categoryId;

    // Get price for this seat's category
    const priceRecord = await prisma.eventSeatCategoryPrice.findFirst({
      where: { eventId, categoryId }
    });
    const seatPrice = priceRecord?.price || 0;

    const totalSeatsInBooking = bookingSeat.booking.seats.length;
    const isLastSeat = totalSeatsInBooking === 1;

    await prisma.$transaction(async (tx) => {
      // Release the seat
      await tx.eventSeat.update({
        where: { id: bookingSeat.eventSeatId },
        data: { status: 'AVAILABLE', heldByUserId: null, holdExpiresAt: null }
      });

      // Remove from BookingSeat
      await tx.bookingSeat.delete({ where: { id: bookingSeatId } });

      // Deduct seat price from booking total
      await tx.booking.update({
        where: { id: bookingSeat.bookingId },
        data: {
          totalAmount: { decrement: seatPrice },
          // Mark whole booking as cancelled if this was the last seat
          ...(isLastSeat ? { status: 'CANCELLED' } : {})
        }
      });
    });

    // Process waitlist for this category
    const nextInLine = await prisma.waitlist.findFirst({
      where: { eventId, categoryId, status: 'WAITING' },
      orderBy: { createdAt: 'asc' }
    });

    if (nextInLine) {
      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + 2);
      await prisma.waitlist.update({
        where: { id: nextInLine.id },
        data: { status: 'OFFERED', offeredAt: new Date(), expiresAt }
      });
      console.log(`[WAITLIST] Seat offered to user ${nextInLine.userId} after single-seat cancellation`);
    }

    return NextResponse.json({
      success: true,
      message: isLastSeat ? 'Last seat cancelled — booking fully cancelled.' : `Seat cancelled. $${seatPrice} refunded from booking total.`,
      bookingCancelled: isLastSeat,
      refundAmount: seatPrice
    });
  } catch (error) {
    console.error('Seat cancel error:', error);
    return NextResponse.json({ error: 'Failed to cancel seat' }, { status: 500 });
  }
}
