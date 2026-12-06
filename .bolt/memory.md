# Project memory

## Product intent & audience

- **VeuPlay**: mobile-first OTT/streaming web app (Next.js App Router, PWA-installable, later wrappable into an Android APK).
- Audience: Indian viewers paying via UPI; single-device, per-pass rental model (48-hour passes with limited views, no subscriptions).
- Two user surfaces: viewer app (browse, checkout, watch) and admin panel (approve payments, manage catalog, revoke passes).
- Built from a 9-step plan; currently Steps 1–3 built and production build passing. Includes a "Demo Mode" with 6 sample movies so the app runs without Firebase config.

## Brand personality & voice

- Cinematic, premium feel for a small indie OTT; trust-focused around payments.
- Product naming is branded: "Ticket9" checkout flow, "My Passes" section.

## Visual design & UX direction

- **Dark "obsidian" theme** applied globally (dark streaming-app aesthetic).
- Uses default template stack: Tailwind CSS, shadcn/ui, lucide-react icons; no extra UI packages.
- Key UX patterns:
  - Dismissible demo-mode banner explaining no-setup preview.
  - Color-coded order history badges; "remaining views" badges on passes.
  - Live countdowns for 48-hour pass expiry.
  - Mobile-style player gestures (double-tap seek), screen lock, auto-resume.
  - Anti-piracy: moving watermark overlay in the player.
- Checkout UX: QR display with Download QR / Copy UPI ID / Open UPI App actions; strict 12-digit UTR input with duplicate rejection; animated "Verifying Payment" → "Payment Approved — Watch Now" states.
- Player rule: watch time only deducts a view after 10 minutes or 15% watched, preventing refresh double-charges.

## Decisions, constraints & rationale

- HLS streaming for playback; assets served from Cloudflare R2 or Backblaze B2.
- Firebase for auth (email/password + Google) and data; custom **single-device lock** — a new device sign-in forces sign-out of the previous one.
- Manual payment approval: users submit a 12-digit UTR; admin approves in a real-time queue, which auto-creates the pass. Reject requires a reason.
- Real Paytm QR provided either as `/paytm-qr.png` file or uploaded via Admin → Payment Settings.
- Config via `.env.local` (copy from `.env.local.example`): Firebase, R2/B2, admin email, optional Telegram notification keys.
- Cleanup: removed old conflicting `.tsx` entry files and leftover `hooks/use-toast.ts` dependency; Tailwind TS config kept (works with Next without a JS twin).
- Payments settings (UPI ID, QR) are admin-editable at runtime, not hardcoded.

## Open questions & assumptions

- Final Paytm QR image and production UPI ID not yet supplied.
- Telegram notification keys are optional; actual notification behavior unconfirmed.
- Whether remaining steps 4–9 of the plan contain additional features beyond what's built is unknown — the build was reported as "most of the build is already in place," so step boundaries are fuzzy.
- APK wrapping approach (likely via Bubblewrap/PWABuilder) mentioned but not yet executed.