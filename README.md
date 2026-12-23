# Secret Santa House

A playable Secret Santa game: a snowy two-storey house built in code (Three.js), where up to 10 friends walk around as
little characters. The host signs in with Google, builds a house and shares one link. Everyone picks or designs a
character, chats on the garden bench, writes a wishlist on their stocking, and leaves hints and tasks for their giftee in
the house or the garden (up to 3 tasks each, hints have no limit). A poster board in the garden lists them all. The host presses **Draw names**; each person secretly gets one giftee. On reveal day night falls, the tree lights
up and every Santa walks over to their giftee.

Outside the garden gate there is a plaza with a huge wishing fountain, and next to it the tower: a cosy **common room** on the
ground floor and eight floors of games above it. The **lift** (the round button at the bottom right) goes to any floor.

| Floor | Games (people) |
|---|---|
| Ground: Common Room | No games: fireplace, piano, cat, cocoa bar, notice board, and a big TV that shows who is playing what; tap it to watch a game live without leaving the room |
| 1 Game Hall | Jingle Cards (2-10), Bluff (3-10), Memory Pairs (2-10), Snowman Dash (2-4) |
| 2 Party Arena | Floor Is Lava (2-10), Wacky Race (2-10), Musical Chairs (3-10), Snowball Showdown (2-10) |
| 3 Art Studio | Draw & Guess (3-10), Build It Together (2-8). The best builds hang on the wall |
| 4 Mystery Lounge | Secret Traitor (4-10), Undercover (4-10), Murder Mystery (4-10), Who Am I? (3-10) |
| 5 Brain Lab | Quiz Royale (2-10), Puzzle Rush (2-6), Escape Room (2-6) |
| 6 Sports Deck | Snow Golf (2-8), Table Tennis (2-8, a knockout from 3), Snow Soccer (2-10) |
| 7 Team Floor | Christmas Kitchen (2-6), Snowman Rescue (2-8), Bomb Squad (2-4), Tower Defense (2-4) |
| 8 Rooftop Classics | Snakes & Ladders (2-4), Tic-Tac-Toe (2-8) |

**Coins:** everybody starts with 5. A finished game gives 2, winning gives 10. Tap your coins to spend them in the little shop
(cocoa for everyone, fireworks, a golden name, a stardust trail, a pet penguin), or throw one into the fountain for good luck:
your next win then pays double.

The birthday game this came from is kept in `versions/birthday-final/`.

## How it works
- **Cloudflare Worker** (`src/worker.js`) serves `public/`, signs people in and hands each house's live connection to a
  **Durable Object**.
- **HouseRoom** (`src/house-room.js`), one per house: members, chat, Santa mail, the draw, hints and tasks, all in its
  own SQLite storage. It sends each player only what they may see. The full Santa list never leaves it, so even the host
  can't see it.
- **The games** (`src/games/`): one file of plain rules per game, plus `tables.js` for sitting, turns and time limits. The house
  runs them, saves each table and sends every player only what they may see. In turn games a turn lasts 45 seconds (12 if
  that person is offline). In the action games a phone moves its own player and sends the position as a small fast message;
  the house checks what matters (hits, goals, points). Code that phones and server share is in `public/shared/`.
- **A new game** needs `src/games/ID.js` (rules), `public/play/ID.js` (screen), `test/play/ID.mjs` (checks and a simulated
  player), one line in `src/games/tables.js` and an entry in `public/content.js`. Its files only load when somebody opens it.
- **The buildings** are made in code, without model files. `public/arch.js` has the parts (steel frames, glass, sofas, lamps, plants),
  `surfaces.js` paints the wood, stone and fabric, and `kit3d.js` joins hundreds of parts into a few big ones so that phones
  can draw them quickly. Use these parts for anything new, so it matches the main house.
- **UserDir** (`src/user-dir.js`), one per Google user: their list of houses and their saved character.
- **The draw** (`src/draw.js`) shuffles everyone into one big circle, so nobody gets themselves and there are no
  two-person swaps.
- **Sign-in**: Google for hosts (and anyone else who wants it). Guests use the invite link plus a name and a 4-digit PIN.
  The PIN is how they get back into their own seat after the 20-day cookie runs out. The cookie is signed with
  `SESSION_SECRET`.

| Page | File |
|---|---|
| Home: sign in, your houses, build a house | `public/index.html`, `home.js`, `home.css` |
| The house game | `public/house.html`, `house.js` (3D + game), `ui.js` (panels), `people.js` (the characters in five styles: Storybook, Anime, Clay film, Folded paper, Knitted doll), `plaza.js` (fountain), `annex.js` (the common room building and the games tower, seen from the garden), `lounge.js` and `tv.js` (inside the common room), `stargaze.js` and `aurora.js` (the star deck next to the upstairs terrace, its night sky and the northern lights), `tower.js`, `floors.js` and `lift.js` (the eight floors), `arch.js`, `surfaces.js` and `kit3d.js` (the building kit), `games.js` (game panel), `stage.js` (engine for the 3D games), `play/` (one screen per game), `house.css`, `content.js` (text + characters) |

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

    npm test             # the draw and game rules tests, plus the full protocol test (needs npm run dev running)

## Put it online (one time)
1. `npx wrangler login` opens a browser to sign in to Cloudflare (free account is fine).
2. In Google Cloud Console → APIs & Services → Credentials, create an **OAuth client ID** of type **Web application**.
   Add these **Authorized JavaScript origins**: `https://secret-santa-house.<your-subdomain>.workers.dev` and
   `http://localhost:8787`. Paste the client ID into `GOOGLE_CLIENT_ID` in `wrangler.jsonc` (it is not a secret).
3. `npx wrangler secret put SESSION_SECRET` and paste a long random string (`openssl rand -hex 32`).
4. `npm run deploy`

The live site never has `DEV_LOGIN`, so the test sign-in doesn't exist there.

## Costs
It fits Cloudflare's free plan for a group of friends. The limits that matter are per day and start again at 00:00 UTC
(5:30 am in India): 100,000 requests to the houses, where 20 incoming WebSocket messages count as one request, and 100,000
written database rows. A calculated example: ten people playing for three hours use about 22,000 requests, so roughly a fifth of a
day. On the free plan nothing is charged when a limit is reached: the house just stops answering until the next day.

## Phones
The game is built for phones first: joystick plus tap to walk, ✋ button to use things, and bottom sheets that stay above
the keyboard. If the phone struggles, it lowers the resolution and shadows by itself and remembers that for next time.

## Android app
`android/` builds a standalone Android app that connects to the live Worker. It's a native WebView, with Google
sign-in, share and copy done natively. See `android/README.md`. People download it from the website: the home page and the
sign-in screen of a house link to `public/SecretSantaHouse.apk`.
