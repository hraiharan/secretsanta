// ─────────────────────────────────────────────────────────────
//  EDIT THIS FILE — it is the whole gift.
//  {to} becomes the birthday person's name, {from} becomes yours.
// ─────────────────────────────────────────────────────────────
window.BIRTHDAY = {
  to: "Friend",          // birthday person (also spelled on the bunting above the window, keep it short)
  from: "Me",            // you
  candles: 5,            // candles on the cake (1–12)

  // The two characters walking around the room.
  // hairStyle: "long" | "short" | "curly"   costume: "tiger" | "bunny" | "bear" | "cat" (animal hoodies) | "bob" (bob haircut, sweater, boots) | "tropical" (sunglasses, floral shirt) | "office" (white shirt, black tie)
  // eyes: iris colour, eyeGlow: 0–1 how much the eyes glow
  characters: [
    { name: "{to}",  skin: "#f6d2b8", hairStyle: "long",  costume: "tiger", shirt: "#f6a7b8", pants: "#ffe9ee", shoes: "#ffffff", eyes: "#7a4a32", hair: "#f08aa0",
      hello: "Wait… is this room for me?",
      pokes: ["Hehe, that tickles!", "What should we look at next?", "This room is so cute.", "Did you hear something?"] },
    { name: "{from}", skin: "#f6c8a2", hairStyle: "short", costume: "office", shirt: "#f7f7f4", pants: "#1c1b20", shoes: "#141317", hair: "#121114",
      hello: "Surprise! Let's look around!",
      pokes: ["Psst — try the window.", "I built this whole room, you know.", "Ten out of ten room.", "Keep tapping things!"] },
  ],

  intro: {
    kicker: "a birthday house for",
    title: "Welcome home, {to}",
    text: "Someone built you a little house, and two little people live in it. Walk them around the garden, go upstairs, poke at everything, and find all nine surprises.",
    button: "Go inside",
  },

  // Things to discover. Order = the order "Show me something" follows.
  // who: 0 or 1 = which character walks over. say = speech bubble. hint = what they wonder about while idle.
  spots: [
    { id: "tv", who: 1, say: "Shh, it's starting!", hint: "Is the TV on?",
      title: "Now showing",
      text: "Tonight's feature: The {to} Show. Critics say it's funny, kind, a little chaotic, and ten out of ten. We'd watch every season.",
      screen: ["NOW SHOWING", "THE {to} SHOW", "★★★★★"] },

    { id: "frames", who: 0, say: "Wait… that's us!", hint: "Whose pictures are those?",
      title: "The wall of us",
      text: "Every frame on this wall is a day I'm glad I spent with you. There's room up there for a lot more." },

    { id: "lamp", who: 1, say: "Let there be light!", hint: "Does that lamp work?",
      title: "For the dim days",
      text: "If a day ever gets too dark, call me. I'll come sit with you until it's bright again." },

    { id: "plant", who: 0, say: "It grew a flower!", hint: "That plant looks thirsty…",
      title: "Still growing",
      text: "You keep growing the way this plant does: quietly and steadily, then all at once you bloom. I'm proud of you." },

    { id: "window", who: 1, say: "Look at that view!", hint: "What's behind the blinds?",
      title: "A bigger view",
      text: "This year, I hope every window you look out of shows you something good. Go see the world, and send me photos." },

    { id: "sofa", who: 0, say: "Best seat in the house.", hint: "That sofa looks comfy.",
      title: "Your seat, always",
      text: "Long talks, bad movies, snacks we shouldn't eat at midnight. There's always a seat saved for you here." },

    { id: "table", who: 1, say: "There's a note in the book…", hint: "Something's tucked in those books.",
      title: "A note on the table",
      text: "Things I like about you: your laugh, how stubborn you are, the way you remember the small stuff. The list is longer, but the table is small." },

    { id: "gift", who: 0, say: "A present?! For me?", hint: "Who left a present there?",
      title: "Unwrapped",
      text: "The real gift is another year of being your friend. (There might also be an actual gift. Ask me.)" },

    { id: "balloons", who: 1, say: "Balloons! Obviously.", hint: "Balloons! Why balloons?",
      title: "Up, up, up",
      text: "May this year carry you somewhere higher than the last one." },
  ],

  finale: {
    kicker: "everything found",
    title: "Happy Birthday, {to}!",
    wish: "Close your eyes, make a wish, then blow out the candles.",
    blowButton: "Blow out the candles",
    letterKicker: "a little letter",
    letter:
      "Dear {to},\n\n" +
      "I couldn't fit everything I wanted to say into a card, so I built you a little house instead.\n\n" +
      "Thank you for being exactly who you are. I hope this year is soft where you need it, loud where you want it, and full of people who love you.\n\n" +
      "Happy birthday.",
    sign: "— {from}",
    againButton: "Wander the room",
  },
};
