# TixFlow — Ticket Booking System

A production-grade event ticket booking platform with real-time seat maps, seat hold TTL, concurrency protection, waitlist auto-assignment, and QR code tickets.

---

## Quick Start

```bash
cd ticket-booking
npm install
npx prisma generate
npx prisma db push
echo y | npx tsx prisma/seed.ts
npm run dev
```

Visit: http://localhost:3000

---

## Test Accounts

| Role      | Email                       | Password      |
|-----------|-----------------------------|---------------|
| Admin     | admin@tixflow.com           | admin         |
| Organiser | organiser@tixflow.com       | organiser123  |
| Customer  | customer@tixflow.com        | customer123   |

---

## .env.example

```env
DATABASE_URL="postgresql://postgres.[YOUR-PROJECT-REF]:[YOUR-PASSWORD]@aws-0-[REGION].pooler.supabase.com:6543/postgres?pgbouncer=true"
JWT_SECRET="your_super_secret_jwt_key_here"
```

---

## API Reference

### Auth
| Method | Endpoint              | Body                          | Description |
|--------|-----------------------|-------------------------------|-------------|
| POST   | /api/auth/register    | `{ email, password, role }`   | Register user (CUSTOMER / ORGANISER) |
| POST   | /api/auth/login       | `{ email, password }`         | Login, returns JWT token |

### Events
| Method | Endpoint                        | Description |
|--------|---------------------------------|-------------|
| GET    | /api/events                     | List all events with availability badges |
| GET    | /api/events/[id]/seats          | Get event details + seat map (auto-releases expired holds) |
| POST   | /api/events/create-with-venue   | Create event + venue + seats atomically |
| PUT    | /api/events/edit                | Edit event title, date, time, venue, prices |

### Seats
| Method | Endpoint        | Body                    | Description |
|--------|-----------------|-------------------------|-------------|
| POST   | /api/seats/hold | `{ seatId, userId }`    | Place 10-min TTL hold on a seat (atomic, concurrency-safe) |

### Bookings
| Method | Endpoint                  | Body              | Description |
|--------|---------------------------|-------------------|-------------|
| POST   | /api/bookings/create      | `{ userId, eventId }` | Confirm all held seats → booking + QR code |
| POST   | /api/bookings/cancel      | `{ bookingId }`   | Cancel booking, release seats, trigger waitlist |
| POST   | /api/bookings/history     | `{ userId }`      | Get all bookings for a user |

### Waitlist
| Method | Endpoint             | Body                              | Description |
|--------|----------------------|-----------------------------------|-------------|
| POST   | /api/waitlist/join   | `{ userId, eventId, categoryId }` | Join waitlist queue for a category |

### Venues
| Method | Endpoint     | Description |
|--------|--------------|-------------|
| GET    | /api/venues  | List all venues |

---

## Database Schema

```
User          { id, email, passwordHash, role (ADMIN/ORGANISER/CUSTOMER) }
Venue         { id, name, location, adminId }
SeatCategory  { id, name, venueId }
Seat          { id, venueId, categoryId, row, column, identifier }
Event         { id, title, description, date, time, venueId, organiserId }
EventSeat     { id, eventId, seatId, status (AVAILABLE/HELD/BOOKED), heldByUserId, holdExpiresAt }
EventSeatCategoryPrice { id, eventId, categoryId, price }
Booking       { id, userId, eventId, totalAmount, qrCodeUrl, status (CONFIRMED/CANCELLED) }
BookingSeat   { id, bookingId, eventSeatId }
Waitlist      { id, userId, eventId, categoryId, status (WAITING/OFFERED/EXPIRED), offeredAt, expiresAt }
```

---

## System Design (800 words)

### Seat Hold TTL Mechanism

When a customer clicks a seat on the visual map, the frontend calls `POST /api/seats/hold` with `{ seatId, userId }`. The backend calculates `holdExpiresAt = now + 10 minutes` (configurable via `TTL_MINUTES`).

The hold is written via a single `prisma.eventSeat.updateMany()` with an atomic WHERE clause — this ensures that only seats in AVAILABLE status (or seats whose hold has already expired) can be transitioned to HELD. The `holdExpiresAt` timestamp is stored in the database row.

On every call to `GET /api/events/[id]/seats`, the first operation is a bulk `updateMany` that sets all HELD seats with `holdExpiresAt < now` back to AVAILABLE. This ensures the seat map always reflects reality — no timer process needed.

### Concurrency Protection

The key insight is using `updateMany` as an optimistic locking mechanism. The WHERE clause is:
```sql
WHERE id = :seatId AND (status = 'AVAILABLE' OR (status = 'HELD' AND holdExpiresAt < NOW()))
```

If two requests arrive simultaneously for the same seat, the database executes both atomically but only the first one finds a matching row. The second finds `count = 0` and returns a 409 Conflict immediately. This prevents two customers from holding or booking the same seat — no application-level locking, transactions, or queuing required.

### Waitlist Auto-Assignment Flow

When a booking is cancelled via `POST /api/bookings/cancel`:

1. The booking status is set to CANCELLED and all associated EventSeats are returned to AVAILABLE in a single Prisma `$transaction`.

2. After the transaction commits, for each unique `{eventId, categoryId}` of released seats, the system queries `Waitlist` for the earliest `WAITING` entry (ordered by `createdAt ASC`).

3. The matched waitlist entry is transitioned from `WAITING` → `OFFERED` and `offeredAt` and `expiresAt` (offeredAt + 2 hours) are written.

4. A mock email notification is logged. In production, this would fire a SendGrid/Resend API call with a time-limited deep-link.

If the offered customer doesn't complete their booking within 2 hours, their entry remains `OFFERED` with a past `expiresAt`. A periodic cleanup job (or another cancellation event) would advance the queue to the next `WAITING` entry.

### Time-Limited Offer Handling

The waitlist offer expiry (`expiresAt`) mirrors the same seat-hold TTL pattern. When a customer clicks the waitlist link, the system would re-evaluate whether their offer is still valid (`offeredAt + 2h > now`) before allowing a seat hold. If expired, the system marks that waitlist entry as `EXPIRED` and offers to the next in queue.

### QR Code Generation

On booking confirmation, the system generates a unique booking reference: `TF-{timestamp}-{random6}`. This reference is encoded as a QR code data URL using the `qrcode` npm package and stored in `Booking.qrCodeUrl`. The QR is displayed inline on the booking page and stored in booking history for retrieval. In production, the email would embed this image inline.

---

## Features

- ✅ Role-based auth (Admin / Organiser / Customer) with JWT
- ✅ Real-time seat map (polled every 5 seconds, colour-coded by category)
- ✅ 10-minute seat hold TTL with auto-release on poll
- ✅ Atomic concurrency protection via optimistic database locking
- ✅ Multi-category seat layout (VIP / Premium / Standard etc.)
- ✅ Organiser event creation with custom venue builder and seat grid designer
- ✅ Category price editing and event detail editing
- ✅ QR code ticket generation on booking confirmation
- ✅ Waitlist queue with FIFO ordering and auto-assignment on cancellation
- ✅ Booking history with cancel functionality
- ✅ Available / Selling Fast / Sold Out badges (real-time from DB)
- ✅ Event search and filter
- ✅ Sign out / logout page
