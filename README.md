# Secret Santa House

A playable Secret Santa game, and a house for playing games with friends all year: a snowy two-storey house built in code (Three.js), where up to 10 friends walk around as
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

**Vetti Pechu:** the yellow 😜 button in a game opens a chat of its own for the people in that round, with funny ready-made lines (many in
Tamil slang, with a small translation). Nobody else in the house sees it, and the next round starts with an empty one.

**Voice call:** the microphone button in a game starts or joins a call with the people in that round. The sound goes straight from phone to
phone, never through the house. Nobody is put into a call automatically, one tap mutes, and leaving the game ends it.

**Coins:** everybody starts with 5. A finished game gives 2, winning gives 10. Tap your coins to spend them in the little shop
(cocoa for everyone, fireworks, a golden name, a stardust trail, a pet penguin, three special moves, things for your corner), or
throw one into the fountain for good luck: your next win then pays double.

**The bonfire camp** is in the snow next to the fountain. Everybody has a corner there with a bench and their name on it. A rug,
fairy lights and a little tree come from the shop, in four colours each.

**Moves:** the dancer button (or G) opens wave, clap, cheer and dance, plus the special moves you bought. People who dance at the
same time dance to the same beat.

**New Year's Eve:** a clock on the rooftop (floor 8) counts down, and at midnight in the host's time zone there are three minutes of
fireworks. Put `?newyear=40` behind the link of a house to see it 40 seconds from now, only on your own screen.

## Two kinds of house
When you build a house you choose **Secret Santa** or **Games with friends**. A games house has no draw, wishlists, budget, dates
or Santa mail. It is for playing, all year round, and new people can join at any time (up to 10).

- **Changing a house:** 🏠 → Host controls → **Turn into a games house** (or back into a Secret Santa house). It asks first.
  People, characters, PINs, coins, wins and chat stay. Wishlists, budget and dates are only hidden. This doesn't work while names
  are drawn: reveal or cancel the draw first. After a reveal, the list of who had whom and the old Santa mail are deleted.
- **Two looks:** snowy without Christmas, or a green summer garden. The host switches in the settings, and everybody in the
  garden sees the snow melt or come back. In the green garden you throw water balloons instead of snowballs.
- **Game night:** the host picks 2 to 8 games or presses **Surprise me**, and everybody is called to one game after the other. A
  win gives 3 points, playing to the end gives 1. The champion gets a crown, fireworks and a place on the trophy shelf.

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
- **Game night** (`src/night.js`) is plain rules too: which games, whose turn it is, the points. The house counts a round where it
  also pays the coins, so a new game takes part by itself. The screens are in `public/night.js`.
- **The looks of a games house** (`public/looks.js`) are the same house with parts shown, hidden and recoloured. A part that belongs
  to one kind or look gets `{ only: 'santa' | 'play' | 'snow' | 'green' }` in `kit3d.js`, and a snow material gets
  `userData.snow = true`. `garden.js` grows the grass, trees and flowers, and `thaw.js` melts the snow in patches.
- **Voice calls** (`public/voice.js`): WebRTC, one direct connection between every two people in the call. The house keeps the list of who is
  in it and passes on the notes with which two phones find each other (`talking out loud` in `src/house-room.js`).
- **A new game** needs `src/games/ID.js` (rules), `public/play/ID.js` (screen), `test/play/ID.mjs` (checks and a simulated
  player), one line in `src/games/tables.js`, an entry in `public/content.js` and two or three lines for the talk in `public/shared/banter.js`. Its files only load when somebody opens it.
- **The buildings** are made in code, without model files. `public/arch.js` has the parts (steel frames, glass, sofas, lamps, plants),
  `surfaces.js` paints the wood, stone and fabric, and `kit3d.js` joins hundreds of parts into a few big ones so that phones
  can draw them quickly. Use these parts for anything new, so it matches the main house.
- **UserDir** (`src/user-dir.js`), one per Google user: their list of houses and their saved character.
- **The draw** (`src/draw.js`) shuffles everyone into one big circle, so nobody gets themselves and there are no
  two-person swaps.
- **Last seen**: off in a new house. The host can switch it on under 🏠 → Host controls; then everyone sees when people who
  are offline were last here. While it is off, the server sends no times to anyone.
- **Sign-in**: Google for hosts (and anyone else who wants it). Guests use the invite link plus a name and a 4-digit PIN.
  The PIN is how they get back into their own seat after the 20-day cookie runs out. The cookie is signed with
  `SESSION_SECRET`.
- **A forgotten PIN**: the host presses **New PIN** next to a guest in the house panel and passes it on. It works once, then
  the guest chooses their own. The others see that the host did this.
- **Deleting a house**: the host presses **Delete** next to it on the home page and confirms. Everything in it is gone for good,
  everybody inside is told, and the invite link stops working.
- **A shared link** shows a picture (`public/invite.jpg`, or `invite-games.jpg` and `invite-garden.jpg` for games houses), the name
  of the house, the budget and the day. The Worker writes these
  into the page (`preview` in `src/worker.js`).
- **The "How it works" film** (`public/how-it-works.mp4`) is on the home page, on the sign-in screen and in the house panel. The
  Worker sends it in pieces, because iPhones only play a film that comes like that.

| Page | File |
|---|---|
| Home: sign in, your houses, build a house | `public/index.html`, `home.js`, `home.css` |
| The house game | `public/house.html`, `house.js` (3D + game), `ui.js` (panels), `people.js` (the characters in five styles: Storybook, Anime, Clay film, Folded paper, Knitted doll), `moves.js` (waving and dancing), `plaza.js` (fountain), `camp.js` (the bonfire and everybody's corner), `newyear.js` (the rooftop clock, the countdown and the fireworks), `annex.js` (the common room building and the games tower, seen from the garden), `lounge.js` and `tv.js` (inside the common room), `stargaze.js` and `aurora.js` (the star deck next to the upstairs terrace, its night sky and the northern lights), `tower.js`, `floors.js` and `lift.js` (the eight floors), `arch.js`, `surfaces.js` and `kit3d.js` (the building kit), `games.js` (game panel), `stage.js` (engine for the 3D games), `play/` (one screen per game), `house.css`, `content.js` (text + characters) |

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

    npm test             # the draw and game rules tests, plus the tests that talk to a running server (needs npm run dev running)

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

## Voice calls on difficult networks (optional)
Two phones usually find a direct way to each other. Some mobile networks don't allow that, and then those two hear nothing. A relay fixes it:

1. Cloudflare dashboard → Realtime → TURN Server → create a TURN key.
2. `npx wrangler secret put TURN_KEY_ID` and paste the key ID, then `npx wrangler secret put TURN_KEY_API_TOKEN` and paste the secret.

Without a key, calls work as before, only without the detour. Relayed sound is free up to 1,000 GB a month, then $0.05 per GB (December 2026).
Voice needs https (or localhost), so it does not work over `./start.sh phone`.

## Android app
`android/` builds a standalone Android app that connects to the live Worker. It's a native WebView, with Google
sign-in, share and copy done natively. See `android/README.md`. People download it from the website: the home page and the
sign-in screen of a house link to `public/SecretSantaHouse.apk`.
