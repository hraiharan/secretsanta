# A little house — birthday game

A two-storey modern house on a garden base, built entirely in code (Three.js, no images), played like a little RPG.
Two characters live in it. Walk around the garden, the ground floor and upstairs, and interact with things to find
9 hidden messages. After all 9, night falls, a cake appears on the deck, you blow out the candles, and a letter opens.
Floors fade away when you walk under them, so you can always see inside (like a dollhouse).

## Run it
    ./start.sh          # opens http://localhost:8770

With Node.js installed, `start.sh` runs `server.js`, which also enables **Play together**. Without Node it falls back to
a plain static server (solo only). Three.js and fonts load from a CDN, so it needs internet.

## Three ways to play
- **Play solo** — you lead one character, the other follows you like a party member (Q switches who you control).
- **2 players · same screen** — both characters move independently, like a couch co-op game.
  Player 1: **WASD** + **E**. Player 2: **arrow keys** + **Enter**. On a tablet: left joystick and right joystick.
  The camera keeps both players in view; each gets their own interact prompt.
- **Play together** — each person on their own phone or laptop (below).

## Different laptops, different places (over the internet)
    ./start.sh online

This starts the game server **and** a free Cloudflare quick tunnel (no account; needs `cloudflared`, already on this
laptop). It prints one link like `https://something.trycloudflare.com/?room=birthday&key=ab12cd34`. Send it to the
other player; your own browser opens automatically. Both type a name and press **Play together**.
- Keep the terminal open the whole time; Ctrl+C ends the game and the link stops working.
- The link is new every time you start. The `key=` part is a random join key: without it nobody can take a player
  spot, but anyone with the address can still *see* the page (including the messages in `content.js`), so only
  share it with the person it's for.
- Your laptop must stay awake and online while you play.

## Play together (same Wi-Fi)
1. Run `./start.sh` on the laptop. It prints a `Same Wi-Fi: http://192.168.x.x:8770` address.
2. Both players open that address (the laptop can use `localhost`), tap **Play together**, type a name and the
   **same room code**, and pick a character. Or one player joins, then taps the green chip at the top to copy an
   invite link (`/?room=yourcode`) and sends it.
3. Each person controls their own character from their own screen. Things one player finds count for both
   (the other gets a "tap to read" note), and either player can blow out the candles at the end.

Notes: max 2 players per room; a third gets "room full". Room progress lives in the server's memory, so a player
who reloads rejoins where they were, but restarting `server.js` resets it. Over the internet (not the same Wi-Fi)
you'd need a tunnel such as `cloudflared tunnel --url http://localhost:8770`.

## Controls
| | Computer | Phone |
|---|---|---|
| Walk | WASD / arrow keys, or click the floor | on-screen joystick, or tap the floor |
| Interact | **E** (or Space/Enter) when the prompt shows | tap the floating ✋ prompt, or tap the object |
| Switch character (solo only) | **Q** or the "Playing as" button | the "Playing as" button |
| Player 2 on the same screen | arrow keys + **Enter** | right joystick + its ✋ prompt |
| Next line of dialogue | E / Space / Enter | tap Continue |
| Turn / zoom | drag / scroll | drag / pinch |

## Make it yours — edit `content.js` only
- `to` / `from` — names (`to` is also spelled on the bunting along the side of the house; keep it short).
- `characters` — skin, hair, hairStyle (`long` / `short` / `bun` / `curly`), shirt and pants colours, what they say.
- `spots` — the message for each thing: tv, frames, lamp, sofa, table (ground floor), plant (garden),
  window, gift, balloons (upstairs). Optional `action: "..."` changes the prompt; `photo: "photos/x.jpg"` adds a picture.
- `photos: ["photos/1.jpg", ...]` (optional, add it yourself) — real photos in the 3 frames by the TV.
- `candles`, `finale.letter`, `finale.sign` — the ending.

The previous single-room version is kept in `versions/room-v1/`.
Testing shortcut (browser console): `__room.finale()` jumps to the cake.
