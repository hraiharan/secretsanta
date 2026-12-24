// Vetti Pechu ("idle talk"): the silly chat of the people who are in a game together. The ready-made lines, for the page and for the server.
// A line is [what you say, what it means] for the Tamil ones, or just a text for the English ones.
export const MOODS = [
  { id: 'tease', icon: '😜', name: 'Kalaai', means: 'tease', lines: [
    ['Dei, nee innum game-la irukkiya? 😂', 'Are you even still in this game?'], ['Bulb vaangitiya? 💡', 'Got fooled, didn\'t you?'], ['Scene podaadha! 😎', 'Stop showing off!'], ['Adapaavi! 😳', 'You rascal!'],
    ['Idhellam oru pozhappa? 🤦', 'You call this a living?'], ['Apdiye shock aagitten! 😱', 'Oh, I am SO shocked'], ['Unakku indha game set aagaadhu, machi', 'This game is just not for you, buddy'],
    'My grandma plays faster than this 👵', 'Are you playing with your eyes closed? 🙈'] },
  { id: 'swag', icon: '🔥', name: 'Gethu', means: 'show off', lines: [
    ['Semma! Vera level! 🔥', 'Superb! Next level!'], ['Summa adhirudhulla? 😎', 'Everything is shaking, right?'], ['Idhu eppadi irukku? 😏', 'How about THAT?'], ['Therika vidalaama? 💥', 'Shall we blow the roof off?'],
    ['Naan dhaan inga boss-u! 👑', 'I am the boss around here'], ['Apdi podu! 💃', 'That\'s the way!'], ['Sirappu, miga sirappu! 👏', 'Excellent, most excellent'], ['Vandhutten nu sollu! 🦁', 'Tell them I am back'],
    'Calculated. 🧠', 'No autographs, please 🕶️'] },
  { id: 'oops', icon: '😭', name: 'Aiyayo', means: 'oh no', lines: [
    ['Vada poche! 😭', 'There goes my vada! (so close…)'], ['Enna kodumai sir idhu? 😩', 'What cruelty is this, sir?'], ['Mudiyala… 🫠', 'I can\'t any more'], ['Kadavule, kaapaathu! 🙏', 'God, save me!'],
    ['Building strong-u, basement weak-u 🏚️', 'Looks strong, shaking inside'], ['Arasiyalla idhellam sagajam-ppa 🤷', 'In politics this is all normal'], ['Network problem, nambunga! 📶', 'It was my internet, believe me!'],
    'I meant to do that 🙃', 'My thumb slipped. Both of them.'] },
  { id: 'hurry', icon: '⏰', name: 'Seekiram', means: 'hurry up', lines: [
    ['Seekiram! Tea aaridum ☕', 'Quick, the tea is getting cold!'], ['Thoongitiya? 😴', 'Did you fall asleep?'], ['Kanavu kaanaadha, vilaiyaadu! 💭', 'Stop dreaming and play!'], ['Innum evlo neram? 🙄', 'How much longer?'],
    ['Vaanga, vaanga, vaanga! 🏃', 'Come on, come on, come on!'], ['Oru nimisham, amma koopidraanga 📞', 'One minute, mom is calling'], 'I am waiting… 😏', 'I grew a beard while waiting 🧔'] },
  { id: 'fight', icon: '👊', name: 'Sandai', means: 'fight', lines: [
    ['Cheating! Cheating! Umpire enga? 🚨', 'Where is the umpire?'], ['Poi sollaadha! 🤥', 'Don\'t lie!'], ['Manasaatchi irukka? 💔', 'Do you have a conscience?'], ['Idhu over-aa pogudhu! 😤', 'This is going too far!'],
    ['Irukku unakku! 👊', 'Just you wait!'], ['Nambitten, nambitten 😒', 'Sure, sure, I believe you'], ['Thotha biriyani vaangi tharanum! 🍗', 'The loser buys biryani!'], ['Rematch! Ippove! 🔁', 'Rematch, right now!'],
    'I want to speak to the manager 📞'] },
  { id: 'love', icon: '🤗', name: 'Nanba', means: 'friends', lines: [
    ['Semma aattam, machi! 👏', 'Great game, buddy!'], ['Kavala padaadha, naan irukken 🤗', 'Don\'t worry, I\'m here'], ['Paavam, vidu 🥺', 'Poor thing, let it be'], ['Innoru aattam? 🎲', 'One more game?'],
    ['Nandri, vanakkam! 🙏', 'Thank you and goodbye'], 'Good game! Nobody cry 🥲', 'You are my favourite loser ❤️'] },
];
// two or three lines that only fit one game: they come first when you open the talk there
export const GAME_LINES = {
  cards: [['+4 ah? Manasaatchiye illaya? 😭', '+4? Have you no conscience at all?'], ['Jingle solla marandhutiya? 🔔', 'Forgot to say Jingle?'], 'I had the perfect card. Two turns ago.'],
  bluff: [['Poi! Pacha poi! 🤥', 'A lie! A big fat lie!'], ['En moonja paathu sollu 😇', 'Say that to my face'], 'I have never lied in my life 😇'],
  memory: [['Ippo dhaan paathen, enga pochu? 🤔', 'I just saw it, where did it go?'], ['Naan vallarai saapten 🌿', 'I ate my memory herbs'], 'Goldfish have entered the chat 🐠'],
  race: [['Aaru! Aaru! Aaru podu! 🎲', 'Six! Six! Roll a six!'], ['En pommaiya thodaadha! ⛄', 'Don\'t touch my snowman!'], 'The dice hate me personally'],
  ladders: [['Paambu kadichiduchu! 🐍', 'The snake bit me!'], ['Yeni vandhaachu, bye bye! 🪜', 'Got a ladder, bye bye!'], 'I came here only for the snakes'],
  ttt: [['Moonu potaachu, kelambu! ❌', 'Three in a row, off you go!'], ['Kattam katti adikiren 😎', 'I have you boxed in'], 'It is only nine squares, take your time 🙄'],
  lava: [['Aiyo, kaal sududhu! 🔥', 'Ouch, my feet are burning!'], ['Thallaadha, thallaadha! 😱', 'Don\'t push, don\'t push!'], 'I was testing the lava. It is hot.'],
  wacky: [['Vazhi vidu, vazhi vidu! 🛺', 'Out of my way!'], ['Horn adi, overtake pannu! 📯', 'Sound the horn and overtake!'], 'I am not last, I am enjoying the view'],
  chairs: [['Idhu en seat! 🪑', 'This is my seat!'], ['Towel potu vechiruken! 🧣', 'I reserved it with my towel!'], 'Please offer this seat to elders 👴'],
  snowfight: [['Moonjilaye vizhundhuchu! ❄️', 'Right in the face!'], ['Olinjirukkadhu yaaru? 👀', 'Who is hiding there?'], 'That was not me. OK, it was me.'],
  sketch: [['Idhu yaanaiya, illa aattukuttiya? 🐘', 'Is that an elephant or a lamb?'], ['Picasso thothaaru po! 🎨', 'Picasso has lost to you!'], 'My cat draws better 🐈'],
  build: [['Idhu veeda, illa kuppaiya? 🏚️', 'Is that a house or a rubbish heap?'], ['Mesthiri, semma work! 👷', 'Great work, master builder!'], 'It is modern art. You would not understand.'],
  traitor: [['Naan nalla pulla, nambunga! 😇', 'I am a good kid, believe me!'], ['Yaaro poi solraanga… 🕵️', 'Somebody is lying…'], 'That is exactly what a traitor would say 🤨'],
  undercover: [['Enakku onnum puriyala 😵', 'I don\'t understand a thing'], ['Yaaru andha karuppu aadu? 🐑', 'Who is the black sheep?'], 'Very suspicious. Very, very suspicious. 🤨'],
  murder: [['Naan avan illai! 🙅', 'I am not that man!'], ['Kolai pannadhu yaaru? 🔍', 'Who did it?'], 'I was asleep. Ask my pillow. 🛏️'],
  whoami: [['Naan yaaru? Naan yaaru?! 🤯', 'Who am I? WHO am I?!'], ['Clue romba mosam! 😩', 'These clues are terrible!'], 'I am clearly somebody very handsome 💅'],
  quiz: [['Idhu syllabus-laye illa! 📚', 'This was not in the syllabus!'], ['Google panniya? 🤨', 'Did you google that?'], 'I knew it. My finger did not. ☝️'],
  puzzle: [['Oru piece kaanom! 🧩', 'One piece is missing!'], ['Mudinjidhu, neenga? 😏', 'Done. And you?'], 'It fits if you push hard enough 🔨'],
  escape: [['Kadhava thoranga! 🚪', 'Open the door, somebody!'], ['Saavi enga? 🔑', 'Where is the key?'], 'I live here now 🏠'],
  golf: [['Oruthadava adicha nooru thadava! ⛳', 'One hit from me counts as a hundred!'], ['Kaathu dhaan kaaranam 🌬️', 'It was the wind'], 'The hole moved. I saw it.'],
  tennis: [['Pandhu enga da pochu? 🏓', 'Where did the ball go?'], ['Idhu smash, idhu smash! 💥', 'Now THAT is a smash!'], 'My bat is broken. And my arm. 🏓'],
  soccer: [['Goal-u! Goal-u! Goal-u! ⚽', 'Goal! Goal! Goal!'], ['Pass pannu da dei! 🗣️', 'Pass the ball, man!'], ['Goalie thoongiyaachu! 🥅', 'The goalie fell asleep!']],
  kitchen: [['Soru ready-aa? 🍚', 'Is the food ready?'], ['Uppu konjam kammi 🧂', 'Needs a little more salt'], ['Karugudhu, karugudhu! 🔥', 'It\'s burning, it\'s burning!']],
  rescue: [['Carrot kondu vaa! 🥕', 'Bring a carrot!'], ['Thoppi podunga, kulirudhu! 🎩', 'Put a hat on him, he\'s cold!'], 'He has my nose 👃'],
  bomb: [['Sivappu wire-a vettaadha! ✂️', 'Do NOT cut the red wire!'], ['Kai nadungudhu, machi 😰', 'My hands are shaking, buddy'], 'Which wire? WHICH WIRE?! 💣'],
  defense: [['Vandhutaanga, vandhutaanga! 👺', 'They are here, they are here!'], ['Kottaya kaapaathunga! 🏰', 'Protect the fort!'], 'Who invited these goblins?'],
};
// the all-time favourites: they stand behind the lines of the game, so the first page has something for every moment
const FAVES = ['Vada poche! 😭', 'Semma! Vera level! 🔥', 'Seekiram! Tea aaridum ☕', 'Cheating! Cheating! Umpire enga? 🚨', 'Enna kodumai sir idhu? 😩', 'Thotha biriyani vaangi tharanum! 🍗', 'Nambitten, nambitten 😒'];
// Games where one typed word could give the secret away. While a round of these runs there are only the ready-made lines (talking things over has its own place in those games).
export const NO_TYPING = ['sketch', 'quiz', 'whoami', 'undercover', 'traitor', 'murder'];
export const MAX = 80;                                       // the longest line somebody can type

const said = (l) => (Array.isArray(l) ? l[0] : l), GENERAL = new Set(MOODS.flatMap(m => m.lines.map(said)));
export const isReady = (game, text) => GENERAL.has(text) || (Object.hasOwn(GAME_LINES, game) && GAME_LINES[game].some(l => said(l) === text));
export const linesFor = (game) => [...(GAME_LINES[game] || []), ...FAVES.map(f => MOODS.flatMap(m => m.lines).find(l => said(l) === f))];
// what a Tamil line means, for friends who don't speak it. Empty for everything else
const MEANS = new Map([...MOODS.map(m => m.lines), ...Object.values(GAME_LINES)].flat().filter(Array.isArray)); export const meaning = (text) => MEANS.get(text) || '';
