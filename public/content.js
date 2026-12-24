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
    { id: 'balloons', say: 'Ornaments!', title: 'Shiny baubles', text: 'Rumour says one of these hides a hint. (It doesn\'t. Check the stockings instead.)' },
  ],

  // The advent calendar upstairs in the hall: one little door per day, 1–24 December.
  // e = the picture behind the door. Every 3rd day also puts a new decoration somewhere in the house (deco).
  advent: [
    { e: '❄️', title: 'The first snow', text: 'Fun fact: no two snowflakes are alike, but they all have six sides. Like a good Secret Santa group: all different, all in it together.' },
    { e: '🍪', title: 'Cookie day', text: 'Joke: what do you call a cookie that\'s sad? A crumby one.' },
    { e: '🍭', title: 'Candy canes!', text: 'Two candy canes just appeared by the front steps. Go and find them!', deco: 'Candy canes by the front steps' },
    { e: '🦌', title: 'Reindeer roll call', text: 'Dasher, Dancer, Prancer, Vixen, Comet, Cupid, Donner, Blitzen… and Rudolph. Can you say them all in one breath?' },
    { e: '🧦', title: 'Stocking check', text: 'Is your wishlist up to date? Your Secret Santa is reading it. Probably right now.' },
    { e: '🏠', title: 'A gingerbread house', text: 'Someone baked a gingerbread house and left it on the kitchen counter. Don\'t eat the roof.', deco: 'Gingerbread house in the kitchen' },
    { e: '☃️', title: 'Snowman joke', text: 'What do snowmen eat for breakfast? Frosted flakes.' },
    { e: '🎶', title: 'Music day', text: 'Press E on the gramophone by the kitchen and put a carol on for the whole house.' },
    { e: '🏮', title: 'Lanterns!', text: 'Little lanterns now light the garden path. They look best at night.', deco: 'Lanterns along the path' },
    { e: '✉️', title: 'Write a note', text: 'Today\'s mission: send your giftee a sneaky hint through Santa\'s mailbox.' },
    { e: '🎄', title: 'Tree fact', text: 'The first decorated Christmas trees were hung with apples, nuts and paper roses.' },
    { e: '🦌', title: 'A reindeer visits', text: 'A reindeer has wandered into the garden. Rudolph? We\'ll never know.', deco: 'A reindeer in the garden' },
    { e: '🔔', title: 'Bell joke', text: 'Why did the bell refuse to stop ringing? It had a lot to ding about.' },
    { e: '🧣', title: 'Scarf weather', text: 'Wrap up warm. Then wrap your gift. Have you bought it yet? (The tree is counting.)' },
    { e: '🌿', title: 'Mistletoe!', text: 'Mistletoe now hangs at the front of the living room. Stand under it with a friend…', deco: 'Mistletoe at the front of the living room' },
    { e: '⭐', title: 'Star gazing', text: 'Look up tonight. If the night is clear, maybe you\'ll see something green dancing in the sky on reveal night…' },
    { e: '🎁', title: 'Wrapping tip', text: 'Out of wrapping paper? Newspaper and a red ribbon look fancy on purpose.' },
    { e: '🛷', title: 'A sled!', text: 'A sled full of presents is parked by the side steps. Santa must be close.', deco: 'A sled by the side steps' },
    { e: '🍫', title: 'Cocoa time', text: 'Sit on the sofa with a friend. Cocoa appears. It\'s the law.' },
    { e: '🎅', title: 'Santa joke', text: 'What do you call Santa when he takes a break? Santa Pause.' },
    { e: '🚂', title: 'All aboard!', text: 'A toy train is now going round and round the Christmas tree.', deco: 'A toy train around the tree' },
    { e: '🕯️', title: 'Cosy night', text: 'Grab a pouf by the fire. Listen to it crackle. Do nothing at all for a minute.' },
    { e: '🌟', title: 'Nearly there', text: 'Tomorrow is Christmas Eve. Has your gift been wrapped? Is your giftee still clueless?' },
    { e: '✨', title: 'Christmas Eve', text: 'A big star now shines on the roof. Merry Christmas, everyone in {house}!', deco: 'A star on the roof' },
  ],

  // The tower: the ground floor is the common room (no games there), and the lift goes up to eight floors of games.
  // color = the paint of that floor, ink = the text on top of it, has = what the lift says about a floor without games.
  floors: [
    { n: 0, name: 'Common Room', color: '#7b4b36', ink: '#fff6e0', line: 'Come in, sit down, get something warm', games: [], has: ['Fireside', 'Hot drinks', 'Piano', 'Photos'] },
    { n: 1, name: 'Game Hall', color: '#c43a3a', ink: '#ffffff', line: 'Cards, dice and straight faces', games: ['cards', 'bluff', 'memory', 'race'] },
    { n: 2, name: 'Party Arena', color: '#e8622c', ink: '#ffffff', line: 'Run, jump, throw, fall in', games: ['lava', 'wacky', 'chairs', 'snowfight'] },
    { n: 3, name: 'Art Studio', color: '#f2b544', ink: '#3b2a08', line: 'Draw it, build it, hang it up', games: ['sketch', 'build'] },
    { n: 4, name: 'Mystery Lounge', color: '#5b3f8c', ink: '#ffffff', line: 'Somebody here is lying', games: ['traitor', 'undercover', 'murder', 'whoami'] },
    { n: 5, name: 'Brain Lab', color: '#1c8093', ink: '#ffffff', line: 'Think fast', games: ['quiz', 'puzzle', 'escape'] },
    { n: 6, name: 'Sports Deck', color: '#5aa9d6', ink: '#0d2c40', line: 'Three sports, very slippery', games: ['golf', 'tennis', 'soccer'] },
    { n: 7, name: 'Team Floor', color: '#2f8a4e', ink: '#ffffff', line: 'All together or not at all', games: ['kitchen', 'rescue', 'bomb', 'defense'] },
    { n: 8, name: 'Rooftop Classics', color: '#23306b', ink: '#ffffff', line: 'Old favourites under the stars', games: ['ladders', 'ttt'] },
  ],

  // Every game. min/max = how many people, time = about how long, soon = not open yet, table = played at a real card table. (The rules themselves are in src/games/.)
  games: {
    lava: { name: 'Floor Is Lava', icon: '🌋', min: 2, max: 10, solo: true, time: '4 min', short: 'Jump from present to present while they sink into the lava. The last one standing wins the round.', rules: [
      'Three rounds. Presents start to shake, then sink. Get to another one in time.',
      'A dark ring on the ground means a giant snowball is about to land there. Move!',
      'Shove somebody who stands too close. They can shove you too.',
      'Floating gifts help: 🚀 lets you jump again in the air, 🛡️ saves you from the lava once, 💥 makes your next shove huge.',
      'You get a point for everybody who falls in before you, and one more if you are the last one standing.'] },
    wacky: { name: 'Wacky Race', icon: '🛷', min: 2, max: 10, solo: true, time: '4 min', short: 'A silly run through the snowy village. Jump, slide, take the shortcut, throw snowballs.', rules: [
      'Three tracks: the village in the morning, the candy hills at sunset, and the last one at night.', 'Push up to run. Jump over the candy canes, slide under the garlands, and keep out of the way of everything that rolls or swings.', 'Some doors are paper and some are not. The narrow plank is the short way, if you dare.', 'Throw snowballs at the people in front of you to slow them down.', 'When the first one is home, everybody else has 25 seconds. The earlier you arrive, the more points you get.'] },
    chairs: { name: 'Musical Chairs', icon: '🪑', min: 3, max: 10, time: '3 min', short: 'Run round the chairs while the music plays. When it stops, sit!', rules: [
      'There is always one chair fewer than there are people.', 'Go round the rope while the band plays. The carpet turns, so nobody can wait next to a chair.', 'When the music stops the rope drops: run to a chair. You sit down by yourself when you reach a free one.', 'Shove people out of your way. Careful: sometimes the record only jumps and the music goes on!', 'No chair? You are out. The last person sitting wins.'] },
    snowfight: { name: 'Snowball Showdown', icon: '❄️', min: 2, max: 10, time: '3 min', short: 'Hide behind the snow forts and throw as much as you like. Teams or everybody for themselves.', opts: { mode: ['Teams', { ffa: 'Everybody alone', teams: 'Two teams' }] }, rules: [
      'Look towards somebody and press Throw. You have as many snowballs as you like.', 'You have three hearts. Lose them all and you are a snowman for a few seconds, then you are back.', 'A hit is 1 point, turning somebody into a snowman is 2 more.', 'Walls of snow stop snowballs. Go close behind one and they fly over or splash against it.', 'Presents give you something special: a giant ball, three at once, ice balls, fast boots or a heart.'] },
    sketch: { name: 'Draw & Guess', icon: '🎨', min: 3, max: 10, time: '5 min', short: 'One person draws a secret word with a finger. Everybody else types what they think it is.', rules: [
      'When it is your turn, pick one of three words and draw it. No letters or numbers!',
      'Everybody else guesses as often as they like. Quick guesses score more, and the first one gets a bonus.',
      'Two letters appear by themselves if it takes a while. If you are nearly right, only you are told.',
      'The artist scores for every friend who gets it.'], opts: { pack: ['Words', { christmas: 'Funny Christmas', everyday: 'Everyday', food: 'Food', india: 'India', mix: 'Everything' }] } },
    build: { name: 'Build It Together', icon: '🧱', min: 2, max: 8, time: '5 min', short: 'Everybody builds the same thing out of blocks. Then you vote, and the best one goes in the gallery.', rules: [
      'Everybody gets the same word, and about two minutes to build it out of blocks.',
      'Tap to put a block there. Hold your thumb down to aim first. Drag to turn the plate.',
      'The others only see how many blocks you have, not what you are building.',
      'Then every plate goes on the stage. Give it one to five stars. Nobody knows whose it is, and you can’t vote for your own.',
      'The best average wins, and that build goes in the gallery.'] },
    traitor: { name: 'Secret Traitor', icon: '🎭', min: 4, max: 10, time: '8 min', short: 'Santa\'s team has three jobs to finish. One or two of you are secretly working for the Grinch.', rules: [
      'Look at your secret role and keep your phone to yourself. Traitors know each other. With 7 or more people there are two.',
      'Each round a captain picks who does the job. The people who go choose in secret: help or sabotage. One sabotage ruins the job.',
      'Then everybody talks and votes. If more than half choose the same person, they are off the team.',
      'The good elves win with three finished jobs, or when every traitor is out.',
      'The traitors win with three ruined jobs, or when they are half of the people left.'] },
    undercover: { name: 'Undercover', icon: '🕵️', min: 4, max: 10, time: '5 min', short: 'Everybody has the same secret word, except for one or two people. Nobody knows who, not even them.', rules: [
      'You all get a word. One person (two if you are 7 or more) has a word that is only a little different.',
      'Everybody writes one clue about their word at the same time. Too clear helps the undercover, too vague makes you look guilty.',
      'Read the clues, talk, and vote somebody out. A tie means nobody goes.',
      'Catch the undercover before the votes run out and everybody else wins. If not, the undercover does.'] },
    murder: { name: 'Murder Mystery', icon: '🔎', min: 4, max: 10, time: '10 min', short: 'Who melted the snowman? Search the house, question your friends and find out who did it.', rules: [
      'Nobody dies here. One of you did something naughty, and only they know it. Everybody wears different things and has a job.',
      'In each of the three rounds you search a room. If you find a card, it says something about the culprit, and only you can see it.',
      'Then you talk. Put your cards on the board, ask people questions, and compare the cards with what everybody is wearing.',
      'Careful: instead of searching, the culprit can plant a false card for somebody else to find.',
      'At the end everybody votes. If the culprit gets the most votes, everybody who voted right wins. If not, the culprit wins.'] },
    whoami: { name: 'Who Am I?', icon: '❓', min: 3, max: 10, time: '7 min', short: 'Everybody can see who you are, except you. Ask yes or no questions until you know.', rules: [
      'Everybody has a note with a name on their forehead. You can read all of them, except your own.',
      'On your turn, ask something like “Am I an animal?”. The others tap yes, no or not sure. More yes than no? Then ask again, up to three times.',
      'Do you know who you are? Guess on your turn. The first one to find out gets the most points. A wrong guess ends your turn.',
      'If you are stuck you get a hint after a few turns. When the time is up, everybody may guess one last time.'] },
    quiz: { name: 'Quiz Royale', icon: '💡', min: 2, max: 10, solo: true, time: '4 min', short: 'Ten questions, everybody at once. Be right, and be quick about it.', rules: [
      'Ten questions with four answers each. Everybody gets the same one at the same moment.',
      'A right answer is worth 500 points, plus up to 500 more for being fast.',
      'Three or more in a row gives a bonus every time. The last question counts double.',
      'For “guess the song”, turn your sound on: the phone plays you the tune.'], opts: { pack: ['Questions', { mix: 'A bit of everything', general: 'General knowledge', films: 'Films & music', songs: 'Guess the song', logos: 'Guess the logo', christmas: 'Christmas' }] } },
    puzzle: { name: 'Puzzle Rush', icon: '🧩', min: 2, max: 6, solo: true, time: '4 min', short: 'Everybody gets the same picture in pieces. First to put it back together wins the round.', rules: [
      'You all get the same Christmas picture, cut into pieces and mixed up in the same way.',
      'Drag a piece onto another one and they swap places. Or tap one, then the other.',
      'Three rounds: 9 pieces, then 16, then 25. In the last round some pieces are turned. Tap those until they stand upright.',
      'When somebody finishes, everybody else has 25 more seconds.',
      'Every piece in the right place is worth 10 points. The first to finish gets them twice, and second and third get a bonus too.'] },
    escape: { name: 'Escape Room', icon: '🗝️', min: 2, max: 6, solo: true, time: '8 min', short: 'You are locked in Santa’s study. Put your clues together and get out before the sleigh leaves.', rules: [
      'You are all locked in Santa’s study. Open every lock, and the door last, before the sleigh leaves.',
      'Everybody has different notes, and nobody can open a lock alone. Read yours out: tap a note and everybody sees it.',
      'Look around the room as well. Some clues are about things you can count there.',
      'A wrong try costs time, and so does a hint. Think together first.',
      'You all get out together, or nobody does.'], opts: { level: ['How hard?', { easy: 'Easy', medium: 'Medium', hard: 'Hard' }] } },
    golf: { name: 'Snow Golf', icon: '⛳', min: 2, max: 8, solo: true, time: '4 min', short: 'Mini golf on ice. Mind the windmill.', rules: [
      'Put your finger anywhere, drag back and let go. The further you drag, the harder the stroke. The dots show where the ball goes.',
      'Everybody plays at the same time, four holes, one minute for each. The balls of the others cannot touch yours.',
      'One stroke is worth 7 points, two are worth 6, and so on. After seven strokes the hole is over for you.',
      'Ice is slippery, and water costs one stroke more. Penguins like to run off with your ball.'] },
    tennis: { name: 'Table Tennis', icon: '🏓', min: 2, max: 8, time: '4 min', short: 'A quick match for two, or a knockout tournament for more.', rules: [
      'Slide your thumb left and right: your bat goes with it. Swipe up when the ring closes to hit the ball.',
      'Swipe slanted to aim, faster to hit harder, in a curve to give it spin. A hard swipe at the wrong moment lands in the net or behind the table.',
      'Just being in the right place already plays the ball back, but slow and high. The other side will like that.',
      'Two people play sets to 7, and two sets win. More people play a knockout to 5, and you need two points more than the other side.',
      'If you are out, watch and cheer for the others.'] },
    soccer: { name: 'Snow Soccer', icon: '⚽', min: 2, max: 10, time: '4 min', short: 'Two small teams on a slippery rink. Shoot, slide, score.', rules: [
      'Skate into the ball and it stays at your feet. You always play up the screen.',
      'With the ball, hold the big button and let go to kick: a short tap is a pass, a long hold is a hard shot.',
      'Without the ball, the same button is a slide. Slide into somebody to take the ball from them.',
      'A penguin walks up and down in each goal. If one team is smaller, it gets the big penguin.',
      'Three minutes. In the last 30 seconds every goal counts double. If it is a draw, the next goal wins.'] },
    kitchen: { name: 'Christmas Kitchen', icon: '🍪', min: 2, max: 6, solo: true, time: '4 min', short: 'One chops, one cooks, one serves. The orders keep coming.', rules: [
      'The tickets at the top show what people ordered. Every line is one thing for the plate: 🔪 means chop it, 🔥 means bake it in the oven, 🍲 means boil it on the stove.',
      'You can carry one thing at a time. Walk to a square and press the big button to take, chop, cook or put down. The yellow arrows show where your thing can go.',
      'Everything goes on a plate and then to the window with the bell. Quick plates earn more, and so do plates without a missed ticket in between.',
      'Food that stays in the oven or on the stove too long burns. Burnt food goes in the bin.',
      'Three and a half minutes, up to three stars. In the split kitchen you have to pass things over the middle.'], opts: { map: ['Kitchen', { open: 'One big room', split: 'Split in two' }] } },
    rescue: { name: 'Snowman Rescue', icon: '⛄', min: 2, max: 8, solo: true, time: '4 min', short: 'Collect snow, carrots and hats, and build the biggest snowman together.', rules: [
      'Run to the deep snow outside, press Roll and keep running: your snowball grows. A big one counts much more, but it makes you slow. Bring it to the ring in the middle.',
      'First he needs three balls. Then he needs coal, a carrot, sticks, a scarf and a hat. You pick these up by touching them, one at a time. The arrows show where they are.',
      'When he is complete he melts slower, and every ball and every extra hat makes him taller. A giant ball needs two people: one pushes, the other stays close to it.',
      'Watch out for the sledge on its two tracks, the ice and the wind. When a raven sits on him, run to him before it steals something. The parasol protects him from the sun.',
      'After three and a half minutes his greatest height counts: one star at 2.40 m, two at 3.50 m, three at 4.60 m. With one star or more everybody wins.'] },
    bomb: { name: 'Bomb Squad', icon: '💣', min: 2, max: 4, time: '4 min', short: 'One of you can see the glitter bomb. The others have the manual.', rules: [
      'One of you has the present with the glitter bomb. Only they can see and touch it. The others have the pages that say what to do.',
      'Tell each other what you see and what you read. If you cannot talk, tap things: a tap sends it to the others.',
      'On every page the first line that fits is the right one. Page 1 comes before page 2, and somebody else may have that one.',
      'When one side is done, the present is turned over and the next person gets it.',
      'Three mistakes, or no time left, and everybody is covered in glitter.'], opts: { level: ['Level', { easy: 'Easy', medium: 'Medium', hard: 'Hard' }] } },
    defense: { name: 'Tower Defense', icon: '🏰', min: 2, max: 4, solo: true, time: '8 min', short: 'Build snowball cannons together and keep the cheeky goblins away from the presents.', rules: [
      'Goblins come out of the wood, take a present and run back with it. Stop them on the way back and the present is saved. When all 20 are gone, the round is lost.',
      'Tap a round place to choose a tower. Tap the same tower again to build it. Tap a tower that is already there to make it stronger; you can do that for your friends too.',
      'Everybody has their own coins. Every goblin you stop pays all of you, and you can give coins to a friend. Towers of two friends next to each other shoot faster.',
      'During a wave you can throw snowballs: tap the road or a goblin. Your next snowball takes a moment.',
      'Eight waves, and the boss comes last. Catapults cannot hit flying sleighs. Save at least 1, 9 or 16 presents for one, two or three stars.'] },
    ladders: { name: 'Snakes & Ladders', icon: '🐍', min: 2, max: 4, time: '5 min', short: 'You are the piece. Walk across a giant board, climb the ladders and mind the snakes.', rules: [
      'Roll the dice and walk that many squares.', 'The foot of a ladder takes you up. The head of a snake takes you down.', 'A six gives you another roll, but not three times in a row.', 'You need the exact number to land on square 64. First one there wins.'] },
    ttt: { name: 'Tic-Tac-Toe Tournament', tag: 'Tic-Tac-Toe', icon: '⭕', min: 2, max: 8, time: '2 min', short: 'Quick knockout matches until one champion is left. With two people it is best of three.', rules: [
      'Everybody is drawn against somebody. All the matches of a round run at the same time. Win and you go through.',
      'You have 15 seconds for a move. If you take longer, the game picks a square for you.',
      'A draw goes to a tie-break: you only keep your last three marks, and the oldest one disappears. Somebody always wins.'] },
    cards: { name: 'Jingle Cards', table: true, icon: '🃏', min: 2, max: 10, time: '10 min', short: 'Match the colour or the symbol, and be the first to play all your cards. For 2 to 10 people.', rules: [
      'Everyone starts with 7 cards. On your turn, play one that has the same colour or the same symbol as the top card.',
      'Nothing fits? Draw a card. If it fits you can play it straight away.',
      '⊘ skips the next person, ⇄ turns the direction round, +2 gives the next person two cards and skips them.',
      '✦ Wild cards fit on anything and you pick the colour. +4 also gives the next person four cards.',
      'About to have one card left? Press “Jingle!”. If you forget and somebody catches you, you draw two.'] },
    bluff: { name: 'Bluff', table: true, icon: '🤥', min: 3, max: 10, time: '10 min', short: 'Play cards face down, say what they are, and keep a straight face. For 3 to 10 people.', rules: [
      'All the cards are dealt out. The ranks go in order: aces first, then 2s, 3s and so on, one rank per turn.',
      'On your turn, play 1 to 4 cards face down. They count as this turn\'s rank, whether that is true or not.',
      'Think somebody is lying? Press “Bluff!” before the next person plays.',
      'If it was a lie, they take the whole pile. If it was true, you do.',
      'The first person with no cards left wins, as long as nobody catches them on the last play.'] },
    memory: { name: 'Memory Pairs', table: true, icon: '🎴', min: 2, max: 10, time: '6 min', short: 'Find the matching Christmas pictures. For 2 to 10 people.', rules: [
      'There are 18 pairs, all face down.', 'Turn over two cards on your turn. A pair is yours, and you go again.', 'No match? They turn back over, so remember where they were!', 'The most pairs wins.'] },
    race: { name: 'Snowman Dash', table: true, icon: '🎲', min: 2, max: 4, time: '12 min', short: 'Roll the dice and get your four snowmen home first. For 2 to 4 people.', rules: [
      'Roll a 6 to bring a snowman out. A 6 also gives you another roll, but three in a row ends your turn.', 'Land on someone else\'s snowman and it goes back to the start. You get another roll.', 'Snowmen are safe on the ★ squares and on the coloured start squares.', 'You need the exact number to get home. First with all four home wins.'] },
  },
  // what Baron Humbug's statue answers when you hail him
  baron: ['Louder. The snowmen at the back did not hear you.', 'The Baron accepts your praise. He will also accept your cookies.', 'He once wrapped a present so badly that it counted as a crime.', 'The Baron knows who your Secret Santa is. The Baron is not telling.',
    'By order of the Baron, all socks are now gifts and all gifts are now socks.', 'You may go. Walk backwards, and mind the fountain.'],
  // what the fountain answers when you toss a coin in
  wishes: ['Your wish is on its way. Delivery takes 3 to 5 reindeer days.', 'The fountain heard you. It promises not to tell your Secret Santa.', 'May your socks be warm and your gift be exactly the right size.', 'Granted! Probably. The fountain does not give refunds.',
    'Somewhere, a snowman just nodded. That is a good sign.', 'You will win your next game in the Game Hall. Or the one after it.', 'May your cocoa always have too many marshmallows.'],

  // The same places in a games house (a house without Secret Santa). What is not in here stays as it is above.
  play: {
    spots: [
      { id: 'frames', say: 'Look at us!', title: 'The wall of us', text: 'Every frame here is an evening we spent together. There is room up there for this one too.' },
      { id: 'lamp', say: 'Cosy mode: on.', title: 'The reading lamp', text: 'Nobody has ever read a book here. There is always somebody who wants one more round.' },
      { id: 'plant', say: 'It grew a flower!', title: 'The lucky plant', text: 'Water it before a game and you will win. It has never been proven, but nobody dares to stop.' },
      { id: 'window', say: 'What a view!', title: 'The big window', text: 'From here you can see the tower. If a light is on, somebody is waiting for you to play.' },
      { id: 'sofa', say: 'Best seat in the house.', title: 'The bench', text: 'For players who are out, and for those who say they only want to watch.' },
      { id: 'table', say: 'A note in the books…', title: 'The rule book', text: 'Rule 1: have fun. Rule 2: no flipping the table. Rule 3: see rule 2, Baron.' },
      { id: 'balloons', say: 'Boing!', title: 'Party balloons', text: 'Left over from the last champion. Nobody wants to be the one who pops them.' },
    ],
    chats: ['One more round?', 'I was robbed!', 'Best of three?', 'I love this house!', 'Who wants to lose next?'],
    baron: ['Louder. The players at the back did not hear you.', 'The Baron accepts your praise. He will also accept your coins.', 'He once lost at Tic-Tac-Toe against a chair. The chair has been sent away.', 'The Baron does not cheat. The rules simply agree with him.',
      'By order of the Baron, every draw is now a win for the Baron.', 'You may go. Walk backwards, and mind the fountain.'],
    wishes: ['Your wish is on its way. Please keep your dice ready.', 'The fountain heard you. It will not tell the others about your cards.', 'May your sixes come in threes.', 'Granted! Probably. The fountain does not give refunds.',
      'Somewhere, a referee just nodded. That is a good sign.', 'You will win your next game in the Game Hall. Or the one after it.', 'May your snack never run out before the last round.'],
    intro: { text: 'Pick a character, walk around with your friends, and take the lift to eight floors of games. Win coins, climb the winners list, and become the champion of the Game night.' },
  },

  intro: {
    kicker: 'a Secret Santa house',
    text: 'Pick a character, write your wishlist on your stocking, chat on the garden bench, and wait for the host to draw names. Then be sneaky: leave hints for your giftee anywhere in the house.',
  },
};
