# La Heista '27 — tech build

**Fest:** La Heista (management fest) · **Date:** 25 January 2027
**Owner:** one student, solo · **Budget:** ₹0

## Scope

Two systems, both built on Google Workspace so there is nothing to pay for and nothing to host:

1. **Live scoreboard** — coordinators enter results, standings appear on the projector and on phones.
2. **Registration + payments** — Google Forms → Sheets with registration IDs, payment verification, status lookup and fest-day check-in.

## Status

| Piece | Status | Where |
|---|---|---|
| Scoreboard prototype (demo data) | **Built** | `scoreboard/index.html` |
| Cloud admin + Firestore auth | Planned — setup needed | `FIREBASE_PLAN.md` |
| Scoreboard on Google Sheets + Apps Script | Fallback | `apps-script/` |
| Registration form — field checklist | Drafted below | this file |
| Payment verification dashboard | Planned | — |
| Check-in app | Planned | — |

## Scoreboard

Open `scoreboard/index.html` in a browser. It ships with eight sample colleges and six events.

- Big-screen dashboard: podium, championship table, latest results, event status, ticker.
- Admin "control room": add results, edit events/teams, set points, publish/unpublish, export a backup.
- Admin opens with `?admin=1` in the URL, or `Ctrl + Shift + A`.
- Data in the prototype is stored in the browser (localStorage). The production version reads and writes a Google Sheet instead.

**Default points:** 1st = 10, 2nd = 6, 3rd = 3 (editable in Setup). Ties break on golds → silvers → bronzes.

## Registration — what the form should collect

The form is not the system; the system is what happens after submit. Recommended flow:

1. Student fills the form (one per event is easiest to verify and to give coordinators their lists).
2. They pay by UPI and paste the transaction ID **or** upload the screenshot.
3. The coordinator opens a verification dashboard and marks the payment.
4. Status page (`Look up my registration`) shows Pending / Confirmed / Waitlisted and, once confirmed, a check-in QR pass.
5. At the venue, a check-in page searches the ID or scans the QR and marks attendance.

### Fields — individual events

- Full name
- College
- Course and year
- Email
- WhatsApp number
- Event (or a hidden event field if you use one form per event)
- Category, if UG/PG are scored separately
- UPI transaction ID
- Payment screenshot (or a Drive link)
- Consent checkbox for contact

### Fields — team events

- Team name
- Captain: name, email, WhatsApp, college, course
- Member 2 … N: name, email, WhatsApp
- Event
- UPI transaction ID + screenshot

### Rules to decide before the form goes live

- Fee per event and per team
- Last date to register
- Capacity per event
- Whether spot registrations are allowed
- Refund policy (write it in the form description)
- The UPI ID / QR that participants pay to

## Timeline

| Dates | Deliverable |
|---|---|
| 13–20 Dec | Scoreboard prototype approved; teams and events finalised |
| 20–31 Dec | Scoreboard wired to Google Sheets; admin tested on phones |
| 1–10 Jan | Registration automation: IDs, payment verification, status lookup |
| 11–17 Jan | Check-in tool; coordinator dry run |
| 18–24 Jan | Freeze data, offline backup, second dry run, print fallbacks |
| 25 Jan | Fest day |

## What I need from you

1. Team/college list (and how many are expected)
2. Event list with times, venues and whether each is individual or team
3. Points system, if it is not 10 / 6 / 3
4. UPI ID, fees, registration deadline
5. Current Google Form: paste its questions (or share screenshots) so I can complete it
6. Whether the venue has a projector + Wi-Fi, and what laptop/browser will run the board
