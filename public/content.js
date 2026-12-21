// ─────────────────────────────────────────────────────────────
//  Words and ready-made characters for the Secret Santa house.
//  {house} becomes the house name.
// ─────────────────────────────────────────────────────────────
window.SANTA = {
  // 10 ready-made characters. Two people can't pick the same one, but anyone can make their own.
  // costume: tiger | bunny | bear | cat (animal hoodies) · reindeer (antler hoodie) · elf (pointy hat)
  //          bob (bob haircut + sweater + boots) · tropical (sunglasses, party shirt) · office (shirt + tie)
  presets: [
    { preset: 'reindeer', label: 'Rudy the Reindeer', costume: 'reindeer', hairStyle: 'short', skin: '#e9b48f', hair: '#4a2e1e', shirt: '#9a6a45', pants: '#5b3a26', shoes: '#ffffff', eyes: '#4a3326' },
    { preset: 'elf', label: 'Jingle the Elf', costume: 'elf', hairStyle: 'short', skin: '#f6d2b8', hair: '#e8a23c', shirt: '#2f8a4e', pants: '#d94141', shoes: '#d94141', eyes: '#3a7a4a' },
    { preset: 'tiger', label: 'Candy Tiger', costume: 'tiger', hairStyle: 'long', skin: '#f6d2b8', hair: '#f08aa0', shirt: '#f6a7b8', pants: '#ffe9ee', shoes: '#ffffff', eyes: '#7a4a32' },
    { preset: 'bear', label: 'Cocoa Bear', costume: 'bear', hairStyle: 'short', skin: '#d9a27c', hair: '#2a1b14', shirt: '#8a5a3c', pants: '#f1e3cf', shoes: '#ffffff', eyes: '#4a3326', lashes: false },
    { preset: 'bunny', label: 'Snow Bunny', costume: 'bunny', hairStyle: 'long', skin: '#c98d6a', hair: '#3a2418', shirt: '#ffffff', pants: '#bfe3f2', shoes: '#ffffff', eyes: '#5b3a26' },
    { preset: 'sweater', label: 'Cosy Sweater', costume: 'bob', hairStyle: 'short', skin: '#f2cdb4', hair: '#5b3328', shirt: '#c43a3a', pants: '#2b2a30', shoes: '#f4f1ea', eyes: '#ff4f9a', eyeGlow: 0.5 },
    { preset: 'cat', label: 'Midnight Cat', costume: 'cat', hairStyle: 'short', skin: '#8d5a3b', hair: '#16131a', shirt: '#3b3f5c', pants: '#d8d3ea', shoes: '#ffffff', eyes: '#e8b84a', eyeGlow: 0.4 },
    { preset: 'goa', label: 'Christmas in Goa', costume: 'tropical', hairStyle: 'short', skin: '#e0a87e', hair: '#141216', shirt: '#d94141', pants: '#4b5060', shoes: '#ffffff', lashes: false },
    { preset: 'office', label: 'Office Party', costume: 'office', hairStyle: 'short', skin: '#c98d6a', hair: '#141216', shirt: '#ffffff', pants: '#2b2f3a', shoes: '#1a1a1e', tie: '#c43a3a' },
    { preset: 'snowelf', label: 'Snowflake Elf', costume: 'elf', hairStyle: 'long', skin: '#f3c6a2', hair: '#f4f1ea', shirt: '#3f8fb0', pants: '#ffffff', shoes: '#3f8fb0', eyes: '#3f8fb0', eyeGlow: 0.35 },
  ],

  // Things in the house you can poke at (just for fun). say = speech bubble, text = what pops up.
  spots: [
    { id: 'frames', say: 'Look at us!', title: 'The wall of us', text: 'Every frame here is a Christmas we spent together. There is room up there for this one too.' },
    { id: 'lamp', say: 'Cosy mode: on.', title: 'Fairy-light lamp', text: 'Some people say the best part of Christmas is the lights. Those people are right.' },
    { id: 'plant', say: 'It grew a flower!', title: 'Winter roses', text: 'Even in the snow, something blooms. Be like this plant: thrive in December.' },
    { id: 'window', say: 'It\'s snowing!', title: 'A white Christmas', text: 'Snow outside, friends inside. That is the whole recipe.' },
    { id: 'sofa', say: 'Best seat in the house.', title: 'Movie night', text: 'Home Alone, Elf, or The Grinch? Settle it in the chat.' },
    { id: 'table', say: 'A note in the books…', title: 'Cookies for Santa', text: 'Someone left cookies and a note: “Santa, please bring me a giftee who likes the same things I do.”' },
    { id: 'gift', say: 'A present already?!', title: 'Practice present', text: 'This one is empty. The real ones come on exchange day. Patience, elf.' },
    { id: 'balloons', say: 'Ornaments!', title: 'Shiny baubles', text: 'Rumour says one of these hides a hint. (It doesn\'t. Check the stockings instead.)' },
  ],

  intro: {
    kicker: 'a Secret Santa house',
    text: 'Pick a character, write your wishlist on your stocking, chat on the garden bench, and wait for the host to draw names. Then be sneaky: leave hints for your giftee anywhere in the house.',
  },
};
