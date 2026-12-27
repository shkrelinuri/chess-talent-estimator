# Chess Talent Estimator

Ten checkmate puzzles, then an estimated rating band and a breakdown of what you solved. Built with Next.js, chess.js and Supabase.

**[Play it in your browser](https://shkrelinuri.github.io/chess-quiz/)** (no account needed)

![A puzzle on the board](docs/quiz.webp)

![Results page](docs/result.webp)

The live demo runs without accounts and shows the full breakdown. The full version has Supabase email/password sign-in and a $10 Gumroad license that unlocks the breakdown.

## Requirements

- Node.js 18.17 or newer
- npm
- A Supabase project
- A Gumroad product configured for per-sale license keys

## Run locally

```sh
npm install
```

Copy `.env.example` to `.env.local`, then fill in:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-key
NEXT_PUBLIC_CONTACT_EMAIL=you@example.com
RESEND_API_KEY=re_your_api_key
CONTACT_FROM_EMAIL=Chess Talent Estimator <contact@your-verified-domain.com>
GUMROAD_PRODUCT_PERMALINK=your-gumroad-product-permalink
```

`GUMROAD_PRODUCT_PERMALINK` is the product's Gumroad permalink, not its full URL. It is only used server-side for checkout links and license verification.

In the Supabase SQL Editor, run [`supabase/schema.sql`](supabase/schema.sql). In Supabase Authentication, enable Email auth and configure the site's local and production redirect URLs. For local development, allow `http://localhost:3000/**`.

Email/password is the only sign-in method. New accounts collect a full name and save it to Supabase user metadata. The contact form sends messages through Resend. Set `NEXT_PUBLIC_CONTACT_EMAIL` to the recipient address, add a Resend API key, and use a verified sender address for `CONTACT_FROM_EMAIL`. Keep `RESEND_API_KEY` server-side in `.env.local` and never expose it in client code.

In Gumroad, set the product price to $10 and enable per-sale license keys. Then start the app:

```sh
npm run dev
```

Open http://localhost:3000. Create an account or sign in to start the ten-puzzle quiz.

In local development, the locked results card includes a **Preview breakdown** button for testing. It changes only the current page state and does not create a Gumroad key or persist an unlock; it is omitted from production builds.

## Demo build

```sh
NEXT_PUBLIC_DEMO=true npm run build
```

This writes a static site to `out/`. Files named `*.server.js` need a server and are left out. Set `NEXT_PUBLIC_BASE_PATH` when the site is hosted in a subfolder.

## Checks

```sh
npm run check:puzzles
npm run build
```

`check:puzzles` validates complete solution lines using `chess.js` and checks that every valid checkmate is accepted, not only the recorded one. The bundled collection contains 72 distinct positions from the [Lichess puzzle database](https://database.lichess.org/), released under CC0: 24 mate-in-one (easy), 24 mate-in-two/three (medium), and 24 mate-in-four-or-more (hard). Each ten-question quiz uses a 4 easy / 4 medium / 2 hard mix and avoids repeating the previous round where possible. Puzzles start after the database's triggering opponent move; recorded opponent replies play automatically after each correct move. The board uses a Lichess-inspired brown theme and interaction cues.

## App structure

- `app/page.js`: auth gate, interactive board, scoring, result profile, and key redemption
- `app/api/verify-license/route.server.js`: server-side Gumroad checkout URL and license verification
- `lib/solution.js`: move checking and solution lines
- `lib/puzzles.js`: public puzzle collection export
- `lib/lichess-puzzles.js`: curated, verified CC0 puzzle data and solution lines
- `lib/chess.js`: chess.js engine export
- `lib/supabase.js`: browser Supabase client
- `supabase/schema.sql`: unlock table and row-level policies

## Known limit

The browser writes the unlock row after the license is checked, and row-level security only limits it to the signed-in user's own row. A technical user could unlock their own account without paying. Before selling licenses, move that write to a server route that uses a server-only Supabase key.

## Quiz interpretation

The free result is a qualitative summary of a weighted, speed-adjusted score. The rating band is deliberately directional; a ten-puzzle sample is not a formal chess rating.

## Credits

Chess pieces by Colin M.L. Burnett (CC BY-SA 3.0). Puzzles from the Lichess database (CC0).
