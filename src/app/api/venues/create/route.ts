import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(req: Request) {
  try {
    const { name, location, rows, cols, adminId } = await req.json();

    const venue = await prisma.venue.create({
      data: { name, location, adminId }
    });

    const standardCategory = await prisma.seatCategory.create({
      data: { name: 'Standard', venueId: venue.id }
    });

    const seatsData = [];
    const rowLabels = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

    for (let r = 0; r < rows; r++) {
      for (let c = 1; c <= cols; c++) {
        seatsData.push({
          venueId: venue.id,
          categoryId: standardCategory.id,
          identifier: `${rowLabels[r] || r}${c}`,
          row: rowLabels[r] || r.toString(),
          column: c,
        });
      }
    }

    await prisma.seat.createMany({ data: seatsData });

    return NextResponse.json({ success: true, venue });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: 'Failed to create arena' }, { status: 500 });
  }
}
