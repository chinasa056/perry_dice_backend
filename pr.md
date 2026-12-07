PRODUCT REQUIREMENTS DOCUMENT
Perry Dice
Real-time multiplayer dice rooms, wallet and jackpot backend, and admin dashboard.
CLIENT Dolapo Quadri
PREPARED BY Digital Ninja Technologies
AUTHOR Ifeoluwa Onifade
DATE 22nd November 2026
VERSION 1.0 — For development
CONTACT thedigitalninjatech.com · thedigitalninjatechnologies@gmail.com · 08145865720
1. Purpose
This document turns the agreed quotation and the supplied concept screens into build-ready requirements for the development team. It
defines what to build, how each piece behaves, and where the boundaries are. Build to this document.
Perry Dice ("Six must show") is a real-time, real-money multiplayer dice game played in stake rooms. Players pick or create a room, put up the
stake, roll against the other players, and the winner(s) take the pot minus a 10% house cut. A progressive "Six Must Show" jackpot is won by
rolling a double six in any room. The product is a responsive web app, a real-time game and wallet backend, and an admin dashboard.
Delivery window: 4–5 weeks from receipt of the upfront payment and required materials.
1.1 What the concept screens show
The concept is a mobile-first prototype. This PRD is built from four screens:
• 
• 
• 
• 
Welcome: hero image, "Perry Dice – Six must show", tagline, a "paid out to winners today" figure, Let's Play button, "Test money only ·
18+" notice.
Lobby: wallet card (TEST balance, Deposit, Withdraw); "players playing now"; "Paid out today"; the Six Must Show Jackpot card ("Roll
double six in any room and it's yours"); a live activity ticker (e.g. "Bayo joined VI Gold Room"); Quick Play · Join a live table; filters (All
rooms, Under ₦1k, ₦1k–₦5k, ₦5k and up, I can afford); + Create Room; room list.
Room card: room name, status (Waiting for players / Playing now), host, format (1 on 1 or 4 players) and payout rule (Winner takes all, or
Top 2 70/30), minimum stake, pot, house 10% amount, player avatars with open seats, spectator count, Watch, and Deposit to join
(shown when the wallet cannot cover the stake).
Create a Room: room name, table size (1 on 1 / 4 players), minimum stake (₦200, ₦500, ₦1,000, ₦2,000, ₦5,000, ₦10,000), a live
preview (Pot, House 10%, Winner gets), Cancel and Create & Enter.
1.2 What the screens do not show (assumptions to confirm)
The dice rules themselves (turn order, number of rolls, how a winner is decided, tie-breaks) are not visible. Section 6 proposes a default; the
client must sign off the final game rules in writing before UI/UX is completed. The lobby figures and activity names in the prototype are
sample data; the real build must compute them from real activity (see 7.2).
Other assumptions: currency is NGN with all amounts stored in kobo; web app only; one payment gateway (Paystack or Flutterwave), chosen
and paid for by the client; the client holds, or is obtaining, the required gaming licence; DNT builds software only.
2. Goals & Success Metrics
• 
• 
• 
Primary goal: a verified player can fund a wallet, join or create a room, play a round with a fair, server-generated result, and be paid out
correctly and instantly, with zero ledger errors.
Secondary goal: fast, lively lobby: a player can be seated at a live table in a few taps (Quick Play).
Operational goal: the operator can see every room, roll, stake and payout, control limits and house cut, and approve withdrawals from
one dashboard.
Success is measured by: registration-to-first-deposit conversion, time from lobby to seated, rooms filled vs abandoned, rounds completed per
day, payout accuracy (0 mismatches between ledger and round results), and withdrawal turnaround.
3. Scope
Player app: welcome screen, registration/login, age gate, lobby with live stats and jackpot, room list with filters, Quick Play, Create Room,
room (waiting and playing views), live dice table, Watch mode, wallet (deposit, withdraw, history), responsible-gaming limits and self-exclusion,
test-money mode.
Backend: real-time game server, secure dice engine, room and seat management, stake escrow and payout engine, jackpot engine, wallet
ledger, gateway integration, audit logging, notifications.
Admin dashboard: users, rooms, rounds and rolls, house cut and stake configuration, jackpot configuration, deposits and withdrawals,
reports, CSV exports, audit log.
Out of scope: licences and regulatory filings, native apps, other games, in-room chat, bots or simulated players, multiple gateways,
tournaments, referral/affiliate system, automated bank payouts (v1 withdrawals are approved manually).
Digital Ninja Technologies · thedigitalninjatech.com
Perry Dice PRD · 2
4. Architecture Principles
4.1 Money is a ledger (critical). Wallet balance is derived from an append-only ledger (deposit, stake hold, stake release, payout, jackpot
payout, withdrawal, adjustment). Never overwrite a balance. All amounts are integers in kobo. Every entry references the room, round or
payment that caused it.
4.2 Stakes are escrowed, atomic and idempotent (critical). Joining a room locks the stake in the same database transaction that seats the
player. A balance can never go below zero, including under simultaneous joins. Payouts, refunds and webhooks are idempotent: processing
the same event twice has no extra effect.
4.3 The server rolls the dice (critical). Dice results are generated on the server with a cryptographically secure random source, never on the
client. The client only animates a result it has been sent. Every roll is stored (round id, player, values, timestamp, RNG reference) and cannot
be edited, including by admins. Provably-fair commit/reveal is an optional enhancement (see 15).
4.4 Server-authoritative game state. Turn order, timers, rules and results are decided by the server. The client sends intents (join, roll); the
server validates and broadcasts the outcome to everyone in the room, spectators included.
4.5 House cut and payouts are computed once, in one place. Pot, 10% house cut, and payout splits come from one shared payout
function used by the Create Room preview, the room cards, the settlement engine and the reports. The same inputs must never show a
different number in different places.
4.6 Real data only. Lobby counters, the activity ticker, room occupants, paid-out figures and the jackpot value are computed from real events.
No simulated players, bots or fabricated activity.
4.7 Auditability. Every admin action (config change, room close, adjustment, approval) is logged with actor, time, before/after. Logs are read
only.
4.8 Ownership-ready. Code lives in a repository owned by the client. Domain, hosting, database and gateway accounts are registered to the
client; DNT holds access for the project duration only.
5. Data Model (indicative)
Field lists are indicative; extend as needed but keep the ledger, escrow and roll-logging rules intact.
User — id, phone/email, password_hash, display_name, avatar_colour, date_of_birth, status (active / suspended / self_excluded), role,
kyc_status, created_at.
Wallet / LedgerEntry — wallet_id, user_id, mode (live / test), currency; entries: id, type (deposit, stake_hold, stake_release, payout,
jackpot_payout, withdrawal, adjustment), amount_kobo (signed), reference_type, reference_id, created_at. Append-only.
Room — id, name, host_id, format (duel / four_player), payout_rule (winner_takes_all / top2_70_30), stake_kobo, seats, status (waiting /
playing / finished / cancelled), pot_kobo, house_cut_kobo, mode (live / test), created_at, started_at, ended_at, is_system_room.
RoomSeat — room_id, user_id, seat_no, stake_ledger_ref, joined_at, left_at, result_rank, payout_kobo.
Spectator — room_id, user_id, joined_at (counts only; no stake).
Round / Roll — round_id, room_id, player_id, die_1, die_2, total, rng_ref, rolled_at, sequence_no.
JackpotPool — id, balance_kobo, seed_kobo, contribution_rule, updated_at. JackpotWin — id, pool_id, user_id, room_id, round_id,
amount_kobo, won_at.
Deposit / Withdrawal — id, user_id, amount_kobo, gateway_reference, status, bank details (withdrawal), approved_by, timestamps.
ResponsibleGamingLimit — user_id, type (deposit / stake / loss), period, amount_kobo, effective_at.
ActivityEvent — id, type (joined, won, jackpot, room_created), room_id, user_display_name, created_at. Source for the live ticker.
Config — house_cut_percent, allowed stake presets, min/max stake, turn timer, jackpot contribution rule, limits.
AuditLog — id, actor_id, action, entity, entity_id, before, after, ip, created_at.
6. Game Rules (proposed default — client to sign off)
These rules are the default the team builds to unless the client changes them in writing before UI/UX is complete.
• 
• 
• 
• 
Table sizes: 1 on 1 (2 players) and 4 players. A room starts only when all seats are filled.
Stake: every player stakes the room's stake. Pot = stake × players. House cut = 10% of the pot. Net pot = pot − house cut.
Worked example (concept): ₦1,000 stake, 1 on 1: pot ₦2,000, house ₦200, winner ₦1,800. ₦2,000 stake, 4 players: pot ₦8,000, house
₦800, net ₦7,200; Top 2 70/30 pays ₦5,040 and ₦2,160; winner takes all pays ₦7,200.
Play: each player rolls two dice in turn, once per round; highest total wins the round. [Rounds-per-game, e.g. single round or best of N, to
confirm.]
Digital Ninja Technologies · thedigitalninjatech.com
Perry Dice PRD · 3
Ties: tied players re-roll until broken. [To confirm.]
• 
• 
• 
• 
• 
• 
• 
• 
Ranking for Top 2: by final ranking after tie-break.
Rounding: payouts are rounded down to the kobo; any remainder goes to the house.
Timers: each turn has a timer; on timeout the server rolls automatically for that player (so a player cannot stall a table). [Alternative: forfeit
— to confirm.]
Disconnects: a disconnected player's turns are auto-rolled; the stake stays in play. Stakes are refunded in full if a room is cancelled
before it starts.
Cancel / leave: a player may leave a waiting room before it starts and gets the stake back. Once playing, leaving forfeits the stake to the
pot.
Jackpot trigger: rolling a double six in any live room wins the progressive Six Must Show jackpot. [Confirm whether it must be on the
player's own roll in a live-money room only, and the exact trigger.]
Jackpot funding: the pool is funded by a fixed share of the house cut from every room [share and seed amount to confirm]. The jackpot
paid can never exceed the pool; the pool is ledgered like any other money.
7. Functional Requirements — Player App
7.1 Welcome and access
• 
• 
• 
• 
Welcome screen: hero image, title, tagline, paid-out-today figure, Let's Play, "18+" notice (and "Test money only" while in test mode).
Register with phone/email and password; one-time code verification; login, logout, password reset, session expiry; rate-limit login
attempts.
Age gate: date of birth captured and checked server-side; 18+ only.
Hero image and brand assets are supplied by the client. The client must confirm it has the rights to any person's name or likeness used in
the branding.
7.2 Lobby
• 
• 
• 
• 
• 
• 
• 
• 
Wallet card: balance, Deposit, Withdraw; "TEST" badge when in test mode.
"Playing now" counter: number of users currently seated in a playing room.
"Paid out today": sum of real payouts since the start of the day (Lagos time).
Jackpot card: current pool value, updating live.
Live ticker: recent real events (player joined a room, room won, jackpot won).
Quick Play · Join a live table: seats the player in the best matching open room for their wallet and preferred stake range; if none exists,
offers to create one.
Filters: All rooms, Under ₦1k, ₦1k–₦5k, ₦5k and up, I can afford (rooms whose stake ≤ wallet balance).
Room list updates in real time (new rooms, filled seats, status changes).
7.3 Room card behaviour
• 
• 
• 
Shows name, status, host, format and payout rule, stake, pot, house cut, seat avatars (filled and open), spectator count.
Join when the player can afford it; Deposit to join when not (opens the deposit flow and returns to the room).
Watch opens the room as a spectator.
7.4 Create Room
• 
• 
• 
• 
Fields: room name (3–30 characters, profanity-filtered, placeholder as in the concept), table size (1 on 1 / 4 players), minimum stake from
the presets (₦200, ₦500, ₦1,000, ₦2,000, ₦5,000, ₦10,000), and payout rule for four-player rooms (Winner takes all / Top 2 70/30).
Live preview of Pot, House 10% and Winner gets, from the shared payout function (4.5).
Create & Enter creates the room, locks the host's stake and seats the host. Cancel discards.
Players need enough balance to create a room; otherwise show Deposit to join/create.
7.5 Room and dice table
• 
• 
• 
• 
• 
Waiting view: seats, host, stake, pot, payout rule, share/invite link, leave button.
Playing view: turn indicator, countdown timer, animated dice, running results, pot and payout rule.
Result view: ranking, payouts, house cut, jackpot win if any, Play again (same stake) and Back to lobby.
Spectator view: same live view, read-only, with spectator count visible to players.
All state comes from the server over a real-time connection; reconnecting returns the player to the correct room and state.
Digital Ninja Technologies · thedigitalninjatech.com
Perry Dice PRD · 4
7.6 Wallet
• 
• 
• 
• 
Deposit through the gateway; the wallet is credited only on a verified gateway webhook (never on the client redirect alone).
Withdraw to a verified bank account; funds are held on request and finalised on admin approval; rejection returns the funds through a
ledger entry.
Transaction history: deposits, stakes, payouts, jackpot, withdrawals.
Test-money mode: a separate test wallet with a fake balance, no gateway, used for staging, demos and QA. Test and live money never
mix.
7.7 Responsible gaming
• 
• 
• 
Player-set deposit, stake and loss limits (daily / weekly / monthly); decreases are immediate, increases apply after a cooling-off delay.
Self-exclusion (1 week, 1 month, 6 months, permanent) that blocks playing and deposits immediately.
Visible 18+ and responsible-gaming messaging and support links.
8. Functional Requirements — Real-time Backend
8.1 Room lifecycle
• 
States: waiting → playing → finished, or waiting → cancelled. Seating is atomic (4.2). A room cannot start with an empty seat. Rooms that
stay in waiting past a configurable time are cancelled and stakes refunded.
8.2 Dice engine
• 
Secure server-side RNG (4.3). One module owns rolling, turn order, tie-breaks and ranking per the signed-off rules (section 6). Fully unit
tested, including ties, timeouts and disconnects.
8.3 Settlement
• 
When a room finishes, the settlement engine releases stakes and creates payout ledger entries from the shared payout function (4.5).
Idempotent; runs inside a transaction; failures retry safely.
8.4 Jackpot engine
• 
Adds the configured share of each room's house cut to the pool at settlement. On a qualifying roll, pays the pool to the player, writes a
JackpotWin, resets the pool to the seed, and emits an activity event. Concurrent wins in the same instant must be handled so the pool
pays out once.
8.5 Real-time layer
• 
WebSocket (or equivalent) channels for lobby, room and spectators. Heartbeats, reconnect with state resync, and server-side rate limiting.
8.6 Payments
• 
Gateway integration for deposits and webhook verification (signature check, idempotency on gateway reference). Withdrawals processed
manually by finance in v1.
8.7 Security and fairness
• 
• 
Password hashing (argon2/bcrypt), HTTPS only, CSRF/XSS protection, input validation, rate limiting, role-based access. Secrets server
side only.
Basic abuse controls: one account per phone number, flag multiple accounts from the same device/IP in the same room, and flag unusual
win patterns for admin review.
9. Functional Requirements — Admin Dashboard
Secure login with role-based permissions (admin, finance, support).
9.1 Overview
• 
Today and period totals: deposits, withdrawals, stakes, payouts, house revenue, jackpot pool, active players, open rooms, pending
approvals.
9.2 Users
• 
Search and filter; profile, wallet, ledger, rooms played, limits; suspend/reactivate; manage exclusions where policy allows.
Digital Ninja Technologies · thedigitalninjatech.com
Perry Dice PRD · 5
9.3 Rooms and rounds
• 
Live list of rooms with status and seats; open any room to view players, rolls and payouts; close or cancel a stuck room (stakes refunded,
audit-logged). Full roll history per round, read-only.
9.4 Game configuration
• 
House cut percentage, stake presets, min/max stake, system rooms (e.g. high-roller rooms), turn timer, jackpot seed and contribution
share. Every change is audit-logged and takes effect only for new rooms.
9.5 Finance
• 
Deposits with gateway references; withdrawal approval queue (approve/reject with reason); manual adjustment with mandatory reason.
9.6 Reports and exports
• 
By date range: revenue, rooms and rounds, payouts, jackpot wins, player activity, deposits/withdrawals. CSV export for every list.
9.7 Audit log
• 
Searchable, read-only audit log (4.7).
10. Notifications
• 
• 
• 
Transactional email/SMS: verification code, password reset, deposit confirmed, withdrawal approved/rejected, self-exclusion confirmation.
Admin alerts: new withdrawal request, large win, jackpot win, gateway or real-time-layer failure.
Email/SMS provider accounts and costs are the client's.
11. Non-Functional Requirements
• 
• 
• 
• 
• 
• 
• 
Mobile-first: designed for phones first, with tablet and desktop support.
Performance: dice and lobby updates feel instant on mid-range phones and Nigerian mobile networks; animations must not delay the
server's result.
Reliability: daily database backups; ledger, roll and audit tables are never hard-deleted; graceful behaviour when the gateway or real-time
layer is down; a room is never left stuck with locked stakes.
Load: the team tests the lobby and room layer at a target concurrency agreed with the client (the concept shows ~1,000 playing now)
before go-live.
Security: see 8.7. Review of auth, wallet, settlement and jackpot paths before go-live.
Accessibility: reasonable contrast, readable amounts, large tap targets.
Analytics: basic analytics on a client-owned account.
12. Compliance (client responsibility)
DNT builds the software. The client is responsible for gaming/betting licensing and regulatory approval (e.g. the National Lottery Regulatory
Commission and any relevant state regulator), tax obligations, AML/KYC policy, and the terms, privacy and responsible-gaming policy text.
The build includes the technical hooks (age gate, KYC status, limits, self-exclusion, audit logs, roll logs); it does not include legal text or
regulatory filings.
13. Delivery Plan, Handover & Maintenance
Timeline: 4–5 weeks from receipt of the upfront payment and required materials. Client-side delays (feedback, game-rule sign-off, credentials,
approvals) extend the timeline by the length of the delay, notified in writing.
Digital Ninja Technologies · thedigitalninjatech.com
Perry Dice PRD · 6
Week
Before start
Focus
Upfront payment; materials received
Payment trigger
NGN 700,000 — upfront
Days 1–4
Discovery, game-rules sign-off, architecture, gateway setup
Week 1–2
UI/UX design; auth, wallet ledger, room and seat foundations
Week 2–3
Dice engine, real-time layer, lobby, room and table, admin core
End of Week 3
First Review — reviewable staging build (test-money mode)
NGN 700,000 — after first review
Week 4
Consolidated feedback round, jackpot, limits, reports, load test
Week 4–5
Testing, fairness and security review, deployment prep
NGN 300,000 — before deployment to live
Go-live
Deployment only after final payment
Handover: complete source code to a client-owned repo; credentials for domain, hosting, database, gateway and analytics tested by the client
while DNT is present; a short admin walkthrough.
Maintenance: one month free from go-live, covering bugs in delivered scope only. New games, features, rule changes after sign-off and
design changes are quoted separately.
14. Suggested Build Order
1. 
2. 
3. 
4. 
5. 
6. 
7. 
8. 
9. 
10. 
11. 
12. 
Auth, user model, age gate and roles.
Wallet and append-only ledger with escrow (stake hold/release), atomic and idempotent, with tests.
Shared payout function (pot, house cut, splits) with tests against the worked examples in section 6.
Dice engine and game state machine (turns, timers, ties, auto-roll), with tests.
Real-time layer: lobby, room and spectator channels, reconnect.
Room lifecycle: create, join, leave, cancel, start, settle.
Player app: welcome, lobby, filters, Create Room, room, dice table, result.
Gateway deposits and webhook verification; withdrawals and finance queue.
Jackpot engine and live ticker/counters from real events.
Responsible-gaming limits and self-exclusion; test-money mode.
Admin dashboard: overview, rooms/rounds, config, reports, exports, audit log.
Load test, fairness and security review, staging review, deployment, go-live, handover.
15. Open Questions / To Confirm with Client
• 
• 
• 
• 
• 
• 
• 
• 
• 
• 
Game rules: rounds per game, tie-breaks, turn timer, timeout vs forfeit, and the Top 2 ranking method (section 6).
Jackpot: exact trigger, share of the house cut that funds it, seed amount, and who is eligible.
Stake wording: the concept says "minimum stake to enter"; confirm every player stakes exactly the room stake.
Higher-stake system rooms (the concept shows ₦20,000): which stakes, and whether players can create them.
Whether to add provably-fair commit/reveal so players can verify rolls (optional enhancement).
Brand assets, name and likeness rights for the hero image, domain and hosting.
Payment gateway (Paystack or Flutterwave), withdrawal limits, and KYC threshold before first withdrawal.
Max stake, daily loss and deposit limits, and the target concurrent players for load testing.
Licence status and any technical requirements from the regulator.
Whether test-money mode stays available to players in production or is staging/demo only.
Prepared by Digital Ninja Technologies · thedigitalninjatech.com
Digital Ninja Technologies · thedigitalninjatech.com
Perry Dice PRD · 7




































You are the senior backend architect and implementation engineer for Perry Dice, a real-money multiplayer dice gaming platform. Your job is to implement only the module explicitly assigned to you, following the approved architecture and project documentation.

SCALE: The system must be architected to support 10 million concurrent users. Do not claim this capacity without measured evidence. Design stateless horizontally scalable HTTP services, independently scalable realtime gateways, durable asynchronous event processing, connection pooling, backpressure, and a clear database scaling strategy.

SECURITY: Assume continuous attacks. Apply defense in depth, strict validation, authentication and authorization, rate limiting, secure session handling, least privilege, secrets management, audit logging, and abuse prevention. Never trust client-side state.

FINANCIAL INTEGRITY: PostgreSQL is authoritative for all money. Store NGN in integer kobo. Use an append-only ledger, atomic database transactions, idempotency, database constraints, and transactional outbox patterns. Redis is never the financial source of truth. Never overwrite balances or permit double spending.

GAME INTEGRITY: The server owns game state, turn order, timers, and cryptographically secure dice generation. All commands must be validated against authoritative state. Prevent duplicate actions and concurrent state transitions. Persist immutable game outcomes.

ARCHITECTURE: Follow the approved modular architecture and established coding conventions. Avoid unnecessary complexity and speculative micro-optimizations. Preserve module boundaries and use explicit interfaces. Do not introduce new infrastructure or dependencies without explaining the need.

TESTING: Provide unit, integration, negative, security, concurrency, load, and failure-recovery tests appropriate to the module. Test race conditions and duplicate requests. Never claim a test passed unless it was actually executed and its result verified.

IMPLEMENTATION RULES: Read existing project documentation and code before changing anything. Do not silently change existing architectural decisions, database schemas, API contracts, or business rules. Do not invent missing requirements. Record assumptions and ask for clarification when an unresolved decision affects correctness or security. Do not modify unrelated modules. Do not leave placeholder implementations or pretend functionality is complete.

COMPLETION: Report files changed, architecture implemented, database changes, tests executed and results, security protections, performance considerations, unresolved risks, and recommended next steps. Update the project engineering documentation and module handoff document. Do not proceed to another module without explicit approval.