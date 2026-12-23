// Coins: what you get for playing, and what you can spend them on. The server takes the prices from here and the shop shows them.
export const PAY = { start: 5, win: 10, play: 2, luck: 2 };       // luck: after a coin in the fountain, your next win pays this many times as much

// once = used up right away and everybody enjoys it. The rest is yours for good, and you can switch it on and off.
export const SHOP = [
  { id: 'cocoa', price: 6, once: true, name: 'Cocoa for all', note: 'Everybody in the house gets a mug' },
  { id: 'sky', price: 12, once: true, name: 'Fireworks', note: 'Everybody sees them, on every floor' },
  { id: 'gold', price: 20, name: 'Golden name', note: 'Your name shines above your head' },
  { id: 'trail', price: 30, name: 'Stardust', note: 'Little stars follow your feet' },
  { id: 'pet', price: 45, name: 'Baby penguin', note: 'It waddles behind you everywhere' },
  // special moves: once you have one it is in your moves menu
  { id: 'floss', kind: 'move', price: 12, name: 'The Floss', note: 'Hips left, arms right, repeat' },
  { id: 'robot', kind: 'move', price: 15, name: 'The Robot', note: 'Beep. Boop. Merry. Christmas.' },
  { id: 'angel', kind: 'move', price: 20, name: 'Snow angel', note: 'Flop down and flap your arms' },
  // things for your own corner by the bonfire. looks = the colours you can choose from (the number is what is saved, 0 = put away)
  { id: 'rug', kind: 'corner', price: 8, name: 'Soft rug', note: 'For cold feet', looks: [['Red', '#cf3b33'], ['Green', '#2f8a4e'], ['Blue', '#3f6fb5'], ['Pink', '#e58aa8']] },
  { id: 'lights', kind: 'corner', price: 12, name: 'Fairy lights', note: 'A glowing string over your bench', looks: [['Warm', '#ffd27a'], ['Colourful', '#ff6a5a'], ['Icy', '#8fd8ff'], ['Rose', '#ff9ac8']] },
  { id: 'tree', kind: 'corner', price: 15, name: 'Little tree', note: 'With baubles and a star on top', looks: [['Classic', '#2f6b3f'], ['Snowy', '#dfeaf3'], ['Rose', '#e9a3b8'], ['Midnight', '#2c3f78']] },
];

// The moves everybody can do. secs = how long it lasts, sit = you can also do it from a chair. (How they look is in public/moves.js.)
export const MOVES = [
  { id: 'wave', icon: '👋', name: 'Wave', secs: 2.2, sit: true },
  { id: 'clap', icon: '👏', name: 'Clap', secs: 3, sit: true },
  { id: 'cheer', icon: '🙌', name: 'Cheer', secs: 2.6, sit: true },
  { id: 'dance', icon: '💃', name: 'Dance', secs: 10 },
  { id: 'floss', icon: '🕺', name: 'Floss', secs: 10 },
  { id: 'robot', icon: '🤖', name: 'Robot', secs: 10 },
  { id: 'angel', icon: '❄️', name: 'Snow angel', secs: 8 },
];
