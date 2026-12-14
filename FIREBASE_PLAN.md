# La Heista '27 — Cloud admin & database plan

**Decision:** move the production scoreboard to **Firebase** (Firestore + Authentication + Hosting, free Spark plan), and keep **registration + payments on Google Forms + Sheets** for now.

The current `scoreboard/` prototype stays as the demo/fallback. The production version gets a separate public board and a separate admin console.

---

## 1. The split

```
PUBLIC                          ADMIN
index.html                      admin.html
read-only board                 Google sign-in
no admin code loaded            scores, teams, events, settings
        │                              │
        └──────────┬───────────────────┘
                   ▼
              Firestore
        config / teams / events / results
                   ▲
                   │
          Google Forms + Sheets
          registrations + payment proof
          (kept separate for now)
```

- **Public board** reads only. No login. No write code.
- **Admin console** is a separate page. Google sign-in. Only allowlisted accounts get in.
- **Firestore** is the shared live database. Public reads published results; admins read/write everything.
- **Registration/payments** continue in Google Forms → Sheets. Payment screenshots stay in Drive. We can add a verification tab later without moving money data into Firestore.

---

## 2. Security model

A password hidden in JavaScript is not security. The browser can always read it. The only safe boundary is server-side rules.

| Layer | What we use |
|---|---|
| Admin login | Firebase Authentication, **Google provider only** (email/password and anonymous disabled) |
| Admin identity | Allowlist collection `admins/{uid}` — a Google account can sign in but cannot write unless its UID is in that collection |
| Server-side enforcement | Firestore security rules check `isAdmin()` on every write |
| Public access | Read-only; results readable only when `published == true` |
| 2FA | Inherited from the admin's Google account |
| Abuse protection | Firebase App Check with reCAPTCHA v3 (free) — recommended after basic flow works |
| Accountability | `audit/{logId}` entry for every admin action (who, what, when) |
| Backups | Admin "Export JSON" button + periodic manual export |
| Transport | Firebase Hosting gives HTTPS; no mixed content |
| Secrets | Firebase web config is public by design. The security is in the rules, not the config. |

This is appropriate security for a college fest: Google-grade login, server-enforced write access, no shared admin password, and an audit trail. It is not a bank, and it does not need to be.

---

## 3. Data model

```
config/main
  fest: "La Heista"
  edition: "'27"
  subtitle: "Management Fest · Live Standings"
  points: { "1": 10, "2": 6, "3": 3 }
  ticker: ["...", "..."]
  demo: false
  updatedAt: "2027-01-25T..."

teams/{teamId}
  name, short, color, order

events/{eventId}
  name, time ("09:30"), venue, category,
  status ("upcoming" | "live" | "completed"), order

results/{eventId}__p{position}   ← ID is the slot; duplicates are impossible
  eventId, teamId, position (1–3), names, score,
  points (optional override), published, at

admins/{uid}
  email, name, addedAt          ← created manually in Firebase Console

audit/{logId}
  action, target, details, uid, email, at
```

A result document looks like:

```json
{
  "eventId": "e-best-manager",
  "teamId": "t-christ",
  "position": 1,
  "names": "Anna, Rahul",
  "score": "88 pts",
  "published": true,
  "at": "2027-01-25T09:45:00.000Z"
}
```

Stored at path `results/e-best-manager__p1`. The ID is derived, so there is exactly
one slot per event-position. Saving a result means overwriting that slot; clearing a
result means deleting it. See `cloud/results.js` for the client helper.

---

## 4. Admin login flow

1. Open `admin.html`.
2. Tap **Sign in with Google**.
3. Firebase returns the Google account.
4. App reads `admins/{uid}`.
5. If missing → “This account is not on the admin list” + sign out. No data shown.
6. If present → the control room loads.
7. Every write goes to Firestore; rules re-check the admin UID on the server.
8. Every write appends an audit entry.
9. Sign out clears the session.

The first admin is added manually:

1. Sign in once with the admin Google account on `admin.html`.
2. Copy the UID from Firebase Console → Authentication → Users.
3. Firestore → `admins` → create document with that UID.
4. Refresh. Access granted.

No admin password exists in the codebase.

---

## 5. Public board flow

- `index.html` signs in anonymously? **No.** Public reads are allowed by rules.
- It listens to Firestore with `onSnapshot`, so results appear on the projector without a refresh.
- Queries:
  - `config/main`
  - `teams` ordered by `order`
  - `events` ordered by `time`
  - `results` where `published == true` ordered by `at`
- If Firebase is unreachable, show the last cached data and a small “offline” note. Keep the JSON backup as the disaster fallback.

---

## 6. Registration + payments (phase 2)

Keep the current Google Forms → Sheets flow. It is free, handles file uploads, and participants already understand it.

Later, the admin console can get a **Registrations** tab that reads the Sheet through an Apps Script endpoint:

- list pending payments
- open the screenshot link
- mark Confirmed / Rejected
- send the registration ID / QR pass
- check-in search by ID or QR

Do **not** move payment screenshots into Firestore. Keep them in Drive and store only the link/transaction ID.

---

## 7. Free-tier check

Firebase Spark plan, no card:

| Resource | Free allowance | Fest usage |
|---|---|---|
| Firestore reads | 50,000/day | ~20 docs per board load; even 100 reloads = 2,000 |
| Firestore writes | 20,000/day | a few hundred results/edits |
| Firestore storage | 1 GiB | text only, tiny |
| Authentication | free | a handful of admins |
| Hosting | 10 GB/month | a few MB |
| App Check | free | reCAPTCHA v3 |

Well inside the free tier. No Cloud Functions, so no Blaze plan needed.

---

## 8. Setup checklist (you do this once)

1. Go to <https://console.firebase.google.com> and create a project named `la-heista-27`. Disable Google Analytics if asked.
2. Add a **Web app** (`</>`), nickname `La Heista Board`. Copy the `firebaseConfig` object.
3. **Authentication → Sign-in method → Google**: enable it. Set a support email.
4. **Authentication → Settings → Authorized domains**: add the Hosting domain (and `localhost` for local testing).
5. **Firestore Database → Create database → Production mode → `asia-south1`** (Mumbai).
6. **Hosting → Get started** (optional; we can also host on GitHub Pages and add that domain to Auth).
7. Send me:
   - the `firebaseConfig` object (safe to share — it is public)
   - the Gmail address(es) that should be admin
   - whether you want registration to stay on Google Forms (recommended) or move to Firebase too

I will then wire the app and give you the exact rules to paste.

---

## 9. Build order

| Step | Deliverable |
|---|---|
| 1 | `admin.html` login screen + Google auth + allowlist gate |
| 2 | Firestore data adapter + security rules |
| 3 | Public `index.html` reads live data; no admin code |
| 4 | Admin console writes results/teams/events/settings + audit log |
| 5 | Seed the real teams/events/results; test on two devices |
| 6 | Registration/payment verification tab (Sheets) |
| 7 | Check-in QR + dry run + offline backup |

Target: auth + live scoreboard working by **31 December**, registration/payment dashboard by **10 January**, dry run **mid-January**.

---

## 10. What I need from you

1. **Firebase project config** — create the project, copy the web config.
2. **Admin Gmail(s)** — who is allowed to enter scores.
3. **Registration path** — stay on Google Forms/Sheets (recommended) or move it into Firebase.
4. **Admin URL** — do you want `admin.html` on the same Firebase Hosting site, or a separate subdomain? Same site is fine.

Until those arrive, the current local prototype remains the demo. Nothing is lost.
