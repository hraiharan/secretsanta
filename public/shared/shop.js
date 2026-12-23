// Coins: what you get for playing, and what you can spend them on. The server takes the prices from here and the shop shows them.
export const PAY = { start: 5, win: 10, play: 2, luck: 2 };       // luck: after a coin in the fountain, your next win pays this many times as much

// once = used up right away and everybody enjoys it. The rest is yours for good, and you can switch it on and off.
export const SHOP = [
  { id: 'cocoa', price: 6, once: true, name: 'Cocoa for all', note: 'Everybody in the house gets a mug' },
  { id: 'sky', price: 12, once: true, name: 'Fireworks', note: 'Everybody sees them, on every floor' },
  { id: 'gold', price: 20, name: 'Golden name', note: 'Your name shines above your head' },
  { id: 'trail', price: 30, name: 'Stardust', note: 'Little stars follow your feet' },
  { id: 'pet', price: 45, name: 'Baby penguin', note: 'It waddles behind you everywhere' },
];
