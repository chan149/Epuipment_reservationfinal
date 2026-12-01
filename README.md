# Campus Lab Hardware Reservation System (UI prototype)

Front-end prototype for the Institute of Computing capstone, Davao del Norte State College.
It covers the user interface only. There is no database, no backend, and no server-side code.
All records are sample data held in memory, so a page refresh restores the originals.

## Run it

Open `index.html` in Chrome or Firefox. No XAMPP, PHP, or MySQL is needed.
Google Fonts load when online; the page falls back to system fonts offline.

## Sample accounts (any password works)

| Role | Accounts |
|---|---|
| Student | Ana Dizon, Mark Villanueva, Joy Patalinghug |
| Faculty / Adviser | Prof. Ramon Santos, Prof. Liza Abad |
| Lab Administrator / Staff | Carla Reyes (IT), Dennis Cruz (Science), Hanna Lim (Food Tech), Eric Gomez (Fisheries) |

Use the account menu (top right) to switch roles without signing out.

## Suggested demo walkthrough

1. Student (Ana): search the catalog, reserve a laptop, watch the checklist flag a too-large quantity or a lead-time problem.
2. Adviser (Prof. Santos): open Requests and endorse Ana's analytical balance request.
3. Staff (Ms. Reyes): approve or reject requests, open QR verification, simulate a scan, record a release, then a return.
4. Staff: check Transactions, Reports (six tabs), Audit trail, Accounts, and Lab rules.

## Where the paper's requirements live

| Requirement | Screen |
|---|---|
| FR1 account management | Accounts |
| FR2 login and role-based permissions | Sign in, role-based menus |
| FR3 categories and equipment details | Equipment, Categories |
| NFR 10 add categories or laboratories | Equipment > Categories, Lab rules > Add laboratory |
| FR4 searchable catalog and availability | Equipment |
| FR5 reservation form | New reservation |
| FR6 availability and overlap warning | Request checklist on New reservation |
| FR7 approve, reject, record decision | Requests (and adviser endorsement) |
| FR8 QR code per approved reservation | My reservations > Details |
| FR9 verify QR at release and return | QR verification |
| FR10 to FR12 release, return, updated availability | QR verification forms |
| FR13 notifications of decisions and due dates | Notifications, bell icon (due-soon and overdue notices are generated automatically) |
| Ch. 2 schedule and calendar view | Schedule (week view with laboratory and equipment filters) |
| FR14 reports | Reports |
| FR15 audit trail | Audit trail |

## Files

- `index.html` page shell
- `css/style.css` styles and light/dark theme tokens
- `js/data.js` sample data (labs, equipment, accounts, reservations)
- `js/app.js` all screens and the simulated behavior
- `assets/equipment/` one picture per equipment item (`<code>.svg`), plus `_generic.svg` shown when an item has no picture
- `assets/` Bootstrap 5.3.3, Bootstrap Icons 1.11.3, qrcode-generator (bundled so it works offline)

## Not implemented (by design)

Saving data, real authentication, server-side validation, real notifications, report exports,
and camera QR scanning. These need a backend and are outside this capstone's scope.

## Equipment pictures

Every item shows a picture on the dashboards, Equipment catalog, My reservations, Requests, Transactions,
reservation details, and the New reservation panel. The pictures are drawn illustrations, so they work offline.

To use a real photo instead, copy it into `assets/equipment/` and add `img` to the item in `js/data.js`,
for example `eq('ITL-001', ...)` becomes an object with `img: 'assets/equipment/laptop.jpg'`. Square photos look best.
Items without a picture (such as new equipment added in the app) show the generic box icon.

## Violations, warnings, suspension, deactivation

Students earn violation points when staff record a return. Points are set in `POLICY` at the top of the violations
section in `js/app.js`.

| Offense | Points |
|---|---|
| Late return, up to 3 days late (15-minute grace) | +1 |
| Late return, more than 3 days late | +2 |
| Returned needing repair | +3 |
| Returned damaged | +5 |
| Units not returned | +3 |

| Total points | Result |
|---|---|
| 1 or more | Warning notification |
| 3 or more | Suspended for 7 days: cannot reserve, adviser is notified |
| 5 or more | Account deactivated until a lab administrator reviews it |

Also: a student holding overdue equipment cannot make a new reservation. Faculty are not scored.
Staff see the points a return will add before they press Record return. Staff can waive a violation (reason required),
lift a suspension, or reactivate an account on the Violations page. Every action is written to the audit trail.

Demo: sign in as Mark (2 points, overdue Arduino kit), then as Ms. Reyes record its return and watch him get suspended.
Return Ana's laptop as Damaged to see a deactivation.

## Schedule

The Schedule is built around one question: what is happening on this day, and is the equipment free?

1. Choose a week, then pick a day in the strip. Each day shows how many bookings it has and colored dots for their status.
2. "Booked on <day>" lists every booking in plain words: time, item, borrower, and what the status means.
3. "Equipment availability" shows, per lab, how many units can still be borrowed that day (counted at the busiest hour).
   Only Approved and on-loan bookings hold equipment; requests still waiting for approval do not.
4. Reserve on an item opens the New reservation form with that item and day filled in. Days that are too soon for the
   lab's notice rule show "Needs N days notice" instead.

Students and faculty can tick "Only my bookings". Details open only for your own bookings (staff can open all).
