# Secret Santa House

A playable Secret Santa game: a snowy two-storey house built in code (Three.js), where up to 10 friends walk around as
little characters. The host signs in with Google, builds a house and shares one link. Everyone picks or designs a
character, chats on the garden bench, writes a wishlist on their stocking, and leaves hints and tasks anywhere in the
house. The host presses **Draw names**; each person secretly gets one giftee. On reveal day night falls, the tree lights
up and every Santa walks over to their giftee.

The birthday game this came from is kept in `versions/birthday-final/`.

## How it works
- **Cloudflare Worker** (`src/worker.js`) serves `public/`, signs people in and hands each house's live connection to a
  **Durable Object**.
- **HouseRoom** (`src/house-room.js`), one per house: members, chat, Santa mail, the draw, hints and tasks, all in its
  own SQLite storage. It sends each player only what they may see. The full Santa list never leaves it, so even the host
  can't see it.
- **UserDir** (`src/user-dir.js`), one per Google user: their list of houses and their saved character.
- **The draw** (`src/draw.js`) shuffles everyone into one big circle, so nobody gets themselves and there are no
  two-person swaps.
- **Sign-in**: Google for hosts (and anyone else who wants it). Guests use the invite link plus a name and a 4-digit PIN.
  The PIN is how they get back into their own seat after the 20-day cookie runs out. The cookie is signed with
  `SESSION_SECRET`.

| Page | File |
|---|---|
| Home: sign in, your houses, build a house | `public/index.html`, `home.js`, `home.css` |
| The house game | `public/house.html`, `house.js` (3D + game), `ui.js` (panels), `house.css`, `content.js` (text + characters) |

## Run it on your computer
Needs [Node.js](https://nodejs.org) 20 or newer and an internet connection (Three.js and fonts load from a CDN).

| | Mac / Linux | Windows |
|---|---|---|
| This computer only | `./start.sh` | `start.bat` |
| Also phones on the same Wi-Fi | `./start.sh phone` | `start.bat phone` |

It opens http://localhost:8787, and in phone mode it prints the address to type on your phone. Press Ctrl+C to stop.
(`npm run dev` and `npm run dev:phone` do the same without the extras.)

The first run makes `.dev.vars` (never commit it). It holds a random `SESSION_SECRET` and `DEV_LOGIN=1`, which shows a
"Local test sign-in" so you can be the host without Google. To test as several people, use private windows, other
browsers, or phones on the same Wi-Fi.

    npm test             # the draw test, plus the full protocol test (needs npm run dev running)

## Put it online (one time)
1. `npx wrangler login` opens a browser to sign in to Cloudflare (free account is fine).
2. In Google Cloud Console → APIs & Services → Credentials, create an **OAuth client ID** of type **Web application**.
   Add these **Authorized JavaScript origins**: `https://secret-santa-house.<your-subdomain>.workers.dev` and
   `http://localhost:8787`. Paste the client ID into `GOOGLE_CLIENT_ID` in `wrangler.jsonc` (it is not a secret).
3. `npx wrangler secret put SESSION_SECRET` and paste a long random string (`openssl rand -hex 32`).
4. `npm run deploy`

The live site never has `DEV_LOGIN`, so the test sign-in doesn't exist there.

## Costs
It fits Cloudflare's free plan for a group of friends. Durable Objects with SQLite are free up to the daily limits.
WebSocket messages count 20 to 1 toward requests. Positions are sent at most 10 times a second and only while you
move, with a keep-alive every 4 seconds.

## Phones
The game is built for phones first: joystick plus tap to walk, ✋ button to use things, and bottom sheets that stay above
the keyboard. If the phone struggles, it lowers the resolution and shadows by itself and remembers that for next time.
