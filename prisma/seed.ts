import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  console.log('Seeding database...')

  // Clean up in correct FK order
  await prisma.bookingSeat.deleteMany()
  await prisma.booking.deleteMany()
  await prisma.waitlist.deleteMany()
  await prisma.eventSeat.deleteMany()
  await prisma.eventSeatCategoryPrice.deleteMany()
  await prisma.event.deleteMany()
  await prisma.seat.deleteMany()
  await prisma.seatCategory.deleteMany()
  await prisma.venue.deleteMany()
  await prisma.user.deleteMany()

  console.log('Creating users...')

  const adminHash = await bcrypt.hash('admin', 10)
  const admin = await prisma.user.create({
    data: { email: 'admin@tixflow.com', passwordHash: adminHash, role: 'ADMIN' }
  })

  const orgHash = await bcrypt.hash('organiser123', 10)
  const organiser = await prisma.user.create({
    data: { email: 'organiser@tixflow.com', passwordHash: orgHash, role: 'ORGANISER' }
  })

  const custHash = await bcrypt.hash('customer123', 10)
  await prisma.user.create({
    data: { email: 'customer@tixflow.com', passwordHash: custHash, role: 'CUSTOMER' }
  })

  console.log('Creating venues and events...')

  // Venue 1: Neon Arena
  const venue1 = await prisma.venue.create({
    data: { name: 'Neon Arena', location: 'Sydney, NSW', adminId: admin.id }
  })

  const vip1 = await prisma.seatCategory.create({ data: { name: 'VIP', venueId: venue1.id } })
  const premium1 = await prisma.seatCategory.create({ data: { name: 'Premium', venueId: venue1.id } })
  const standard1 = await prisma.seatCategory.create({ data: { name: 'Standard', venueId: venue1.id } })

  // Seats for venue 1
  const seats1: any[] = []
  const catMapping: [string, any][] = [
    ['A', vip1], ['B', vip1],
    ['C', premium1], ['D', premium1], ['E', premium1],
    ['F', standard1], ['G', standard1], ['H', standard1], ['I', standard1], ['J', standard1]
  ]
  for (const [row, cat] of catMapping) {
    for (let c = 1; c <= 12; c++) {
      seats1.push({ venueId: venue1.id, categoryId: cat.id, identifier: `${row}${c}`, row, column: c })
    }
  }
  await prisma.seat.createMany({ data: seats1 })

  // Event 1
  const event1 = await prisma.event.create({
    data: {
      title: 'Neon Nights Festival 2026',
      description: 'The biggest synthwave and electronic music festival of the year. Featuring 12 artists across 3 stages.',
      date: new Date('2026-10-24T18:00:00Z'),
      time: '18:00',
      venueId: venue1.id,
      organiserId: organiser.id
    }
  })

  const allSeats1 = await prisma.seat.findMany({ where: { venueId: venue1.id } })
  await prisma.eventSeatCategoryPrice.createMany({
    data: [
      { eventId: event1.id, categoryId: vip1.id, price: 250 },
      { eventId: event1.id, categoryId: premium1.id, price: 150 },
      { eventId: event1.id, categoryId: standard1.id, price: 85 }
    ]
  })
  await prisma.eventSeat.createMany({
    data: allSeats1.map(s => ({ eventId: event1.id, seatId: s.id, status: 'AVAILABLE' }))
  })

  // Venue 2: Grand Theatre
  const venue2 = await prisma.venue.create({
    data: { name: 'Grand Theatre', location: 'Melbourne, VIC', adminId: admin.id }
  })
  const front2 = await prisma.seatCategory.create({ data: { name: 'Front Row', venueId: venue2.id } })
  const mid2 = await prisma.seatCategory.create({ data: { name: 'Mezzanine', venueId: venue2.id } })
  const back2 = await prisma.seatCategory.create({ data: { name: 'Balcony', venueId: venue2.id } })

  const seats2: any[] = []
  const catMapping2: [string, any][] = [
    ['A', front2], ['B', front2],
    ['C', mid2], ['D', mid2], ['E', mid2], ['F', mid2],
    ['G', back2], ['H', back2], ['I', back2], ['J', back2], ['K', back2]
  ]
  for (const [row, cat] of catMapping2) {
    for (let c = 1; c <= 15; c++) {
      seats2.push({ venueId: venue2.id, categoryId: cat.id, identifier: `${row}${c}`, row, column: c })
    }
  }
  await prisma.seat.createMany({ data: seats2 })

  const event2 = await prisma.event.create({
    data: {
      title: 'Hamilton - The Musical',
      description: 'The award-winning Broadway sensation comes to Melbourne. An unforgettable night of theatre.',
      date: new Date('2026-11-15T19:30:00Z'),
      time: '19:30',
      venueId: venue2.id,
      organiserId: organiser.id
    }
  })

  const allSeats2 = await prisma.seat.findMany({ where: { venueId: venue2.id } })
  await prisma.eventSeatCategoryPrice.createMany({
    data: [
      { eventId: event2.id, categoryId: front2.id, price: 320 },
      { eventId: event2.id, categoryId: mid2.id, price: 180 },
      { eventId: event2.id, categoryId: back2.id, price: 95 }
    ]
  })
  await prisma.eventSeat.createMany({
    data: allSeats2.map(s => ({ eventId: event2.id, seatId: s.id, status: 'AVAILABLE' }))
  })

  console.log('✓ Database seeded successfully!')
  console.log('─────────────────────────────────────')
  console.log('Test Accounts:')
  console.log('  Admin:     admin@tixflow.com     / admin')
  console.log('  Organiser: organiser@tixflow.com / organiser123')
  console.log('  Customer:  customer@tixflow.com  / customer123')
  console.log('─────────────────────────────────────')
  console.log(`Event 1 ID: ${event1.id}`)
  console.log(`Event 2 ID: ${event2.id}`)
}

main()
  .catch((e) => { console.error(e); process.exit(1) })
  .finally(async () => { await prisma.$disconnect() })
