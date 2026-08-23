import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(req: Request) {
  try {
    const { title, description, date, time, venueName, location, organiserId, categories } = await req.json();

    if (!title || !date || !time || !venueName || !location || !organiserId || !categories?.length) {
      return NextResponse.json({ error: 'All fields required' }, { status: 400 });
    }

    const rowLabels = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

    const result = await prisma.$transaction(async (tx) => {
      // 1. Create Venue
      const venue = await tx.venue.create({
        data: { name: venueName, location, adminId: organiserId }
      });

      // 2. Create Event
      const event = await tx.event.create({
        data: {
          title,
          description: description || '',
          date: new Date(date),
          time,
          venueId: venue.id,
          organiserId
        }
      });

      let currentRowIndex = 0;
      const allSeatIds: string[] = [];

      // 3. For each category, create category, seats, and pricing
      for (const cat of categories) {
        const rows = parseInt(cat.rows) || 1;
        const cols = parseInt(cat.cols) || 1;
        const price = parseFloat(cat.price) || 0;

        const seatCategory = await tx.seatCategory.create({
          data: { name: cat.name, venueId: venue.id }
        });

        await tx.eventSeatCategoryPrice.create({
          data: { eventId: event.id, categoryId: seatCategory.id, price }
        });

        // Create seats row by row
        for (let r = 0; r < rows; r++) {
          const rowLabel = currentRowIndex < 26 ? rowLabels[currentRowIndex] : `R${currentRowIndex}`;
          currentRowIndex++;

          for (let c = 1; c <= cols; c++) {
            const seat = await tx.seat.create({
              data: {
                venueId: venue.id,
                categoryId: seatCategory.id,
                identifier: `${rowLabel}${c}`,
                row: rowLabel,
                column: c
              }
            });
            allSeatIds.push(seat.id);
          }
        }
      }

      // 4. Create EventSeat records for all seats
      if (allSeatIds.length > 0) {
        await tx.eventSeat.createMany({
          data: allSeatIds.map(seatId => ({
            eventId: event.id,
            seatId,
            status: 'AVAILABLE'
          }))
        });
      }

      return { event, venue, seatCount: allSeatIds.length };
    });

    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error('Create event error:', error);
    return NextResponse.json({ error: 'Failed to create event. Please try again.' }, { status: 500 });
  }
}
