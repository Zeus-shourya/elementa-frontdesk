# Elementa Farms · Front Desk

Reception system for Elementa Farms' 12 rooms (2 Super Deluxe with jacuzzi, 10 Deluxe).
The usual check-in and check-out time is 11 AM (changeable in Settings). Every booking can have its own times.

Live at https://zeus-shourya.github.io/elementa-frontdesk/ (repo Zeus-shourya/elementa-frontdesk, Pages from main /docs).

## Open it

- On this laptop: `powershell -ExecutionPolicy Bypass -File serve.ps1`, then open http://localhost:4671/
  (or in the Claude app: preview "elementa-hotel").
- The app is plain files in `docs/` (no build step), so it can also be hosted on any web address.
- Reception login: ID `FRONT DESK` (capitals or small letters) and a password set by the owner (only its SHA-256 is in the code).
  Change the ID or password in Settings > Login on each computer that uses the front desk.

## What it does

| Screen | |
|---|---|
| Rooms | One box per room, coloured by status: Free, Arriving, In house, Leaving today, Late check-out (red, 30 min after the booking's check-out time), Cleaning, Blocked. Side lists: arrivals, departures, guests who did not arrive, rooms to clean. Any date can be viewed. |
| Calendar | Rooms down the side, 2 weeks or a month across; each stay is a bar. Click an empty square to book it. |
| Bookings | Search by name, mobile, room, booking ID or ID number; filters for upcoming, arriving today, in house, balance due, checked out, cancelled. |
| Guests | Every guest grouped by mobile number: details, address, ID proof, stays, nights, money paid, balance. Returning guests are filled in automatically when their number is typed. |
| Payments | Every payment and refund with date, time, method (Cash, UPI, Card, Bank transfer, Paid on booking site) and note; totals per method; balances still to collect; Excel. |
| Reports | Occupancy, room revenue, average rate, money received by method, by room type, by room, by booking source, nightly bars, stays list; Excel with 6 sheets. |
| Settings | Room numbers and types, rates, check-in/out time, GST (not shown / included / added), bill details, PIN, backup and restore, daily copies, sample data. |

Each booking holds the guest's details and ID, the stay, room charges, extra charges (food, extra bed, late check-out...),
discount, every payment with its method, and a printable bill or invoice. Bills and booking confirmations can be
sent on WhatsApp from the booking.

## Rules built in

- A room can't be booked twice for the same night, or while it is blocked.
- A stay from 19 Dec to 21 Dec is 2 nights (19 Dec 11 AM to 21 Dec 11 AM).
- New booking has a check-in time and a check-out time beside the dates, filled with the usual time. They show on the room boxes, arrivals, calendar, bill, WhatsApp message and Excel. They do not change the price: nights are counted by date. If a guest arrives before the previous one leaves the same room, the form warns but still saves.
- Prices include 5% GST: the bill total is the price itself and shows the GST inside it (Settings > GST). Bills already closed keep the GST they were given with.
- The check-out date and time can be edited while checking out, and later with "Edit check-out time" on the booking. The nights billed follow the check-out date, at least one; it can't be in the future or before check-in.
- Arriving a day late: the stay is charged from the day of check-in.
- Check-in needs a photo ID number. The guest's address can be written next to it (optional); it shows on the booking, the guest page, the invoice and the Excel report.
- "Erase booking" (on every booking) removes a false entry with its payments for good; Settings > Recent activity keeps one line about it. Booking numbers are not reused.
- Back-dated stays: pick a past check-in date in New booking (or click a past square in the calendar or a past date on Rooms), then say if the guest has left or is still staying. The bill, reports and payments use the real dates; the booking says "Entered on ... (back-dated)". A past night another guest slept in can't be used twice.
- "Edit booking" works on every booking, closed and cancelled ones too: guest name, mobile, address, ID, room, dates, times, rate. Settings > Recent activity lists what was changed.
- A payment can be given an older date when it is recorded.
- After check-out the room shows "Cleaning" until someone marks it clean.

## Where the data lives

In this browser on this computer (IndexedDB), never online. A copy is kept each day for 14 days
(Settings > Daily copies). Download a backup file every few days (the app reminds you) and keep it on a pen drive or
Google Drive. Use Chrome or Edge, not a private window; clearing the browser's site data deletes the bookings.

To use it on more than one device at once, it needs a small private server (not built yet).

## Room numbers

Super Deluxe: 109, 111. Deluxe: 101, 102, 103, 104, 105, 106, 107, 108, 110, 112 (client, 2026-12-20).
They can be changed in Settings > Rooms; bookings follow the room, not the number.
