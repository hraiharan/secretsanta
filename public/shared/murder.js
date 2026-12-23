// Murder Mystery (nobody dies): what the server and the phones both know. People, clothes, rooms, jobs, questions and the stories.
export const TRAITS = [
  { room: 'Fireplace', what: 'mittens', is: ['wore red mittens', 'wore green mittens', 'wore blue mittens'], no: ['did not wear red mittens', 'did not wear green mittens', 'did not wear blue mittens'], own: ['red mittens', 'green mittens', 'blue mittens'] },
  { room: 'Hall', what: 'shoes', is: ['wore boots', 'wore ice skates', 'wore slippers'], no: ['did not wear boots', 'did not wear ice skates', 'did not wear slippers'], own: ['boots', 'ice skates', 'slippers'] },
  { room: 'Wardrobe', what: 'hats', is: ['wore a bobble hat', 'wore a top hat', 'wore earmuffs'], no: ['did not wear a bobble hat', 'did not wear a top hat', 'did not wear earmuffs'], own: ['bobble hat', 'top hat', 'earmuffs'] },
  { room: 'Kitchen', what: 'drinks', is: ['drank cocoa', 'drank tea', 'drank juice'], no: ['did not drink cocoa', 'did not drink tea', 'did not drink juice'], own: ['cocoa', 'tea', 'juice'] },
];
export const ROOMS = [...TRAITS.map(t => ({ name: t.room, what: t.what })), { name: 'Garden', what: 'who was where' }];
export const JOBS = {
  detective: { name: 'Detective', short: 'Once, you can test a card on the board: is it real or planted?' },
  bird: { name: 'Early bird', short: 'Once, you can search two rooms in the same round.' },
  neighbour: { name: 'Neighbour', short: 'You start with a card: you saw somebody who cannot have done it.' },
  judge: { name: 'Judge', short: 'Your vote counts twice.' },
  guard: { name: 'Night guard', short: 'Once, you can check if somebody really found a card this round.' },
};
export const QUESTIONS = [
  { q: 'Did you find a card this round?', a: ['Yes, it is on the board', 'Yes, but I am keeping it', 'No, nothing'] },
  { q: 'Was it you?', a: ['No, I promise', 'Ask somebody else', 'I am not saying'] },
  { q: 'Who do you suspect?', people: true, a: ['Nobody yet'] },
];
export const CASES = [
  { title: 'Who melted the snowman?', line: 'At six he was standing in the garden. At seven there was only a carrot.', did: 'melted the snowman', how: 'With a hairdryer and a very long cable.' },
  { title: 'Who ate the gingerbread house?', line: 'At six it still had a roof. At seven there were only crumbs.', did: 'ate the gingerbread house', how: 'Roof first, and then the whole chimney.' },
  { title: 'Who took the star from the tree?', line: 'At six it was shining at the very top. At seven the tree was bare.', did: 'took the star', how: 'It was meant to be a night light.' },
];
// a card says one thing about the culprit: k = 'is' or 'not' (trait t, value v), or 'alibi' (person p was somewhere else)
export const fitsCard = (c, traits, i) => (c.k === 'alibi' ? c.p !== i : (traits[i][c.t] === c.v) === (c.k === 'is'));
