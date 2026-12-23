// Word lists for Draw & Guess, Undercover and Who Am I? They stay on the server, so nobody can look them up on their phone.
const list = (s) => s.trim().split(/\s*[,\n]\s*/).filter(Boolean);
export const DRAW = {
  christmas: list(`stuck Santa, snowman melting, reindeer on skates, gingerbread man, tangled fairy lights, ugly sweater, sleigh, Christmas pudding, candy cane, elf on a ladder,
    naughty list, burnt cookies, cat in a tree, frozen carrot nose, stocking, mistletoe, Santa on wheels, penguin with a scarf, snowball fight, wrapping paper, hot chocolate, north pole, snow globe, Christmas cracker,
    toy factory, sleepy reindeer, Santa on holiday, jingle bells, angel, wreath, gift bow, snowflake, ice skating, chimney, Santa's beard, elf hat, roast dinner, carol singers, sack of toys, igloo, snow angel, sledge, polar bear,
    Rudolph, letter to Santa, advent calendar, nutcracker, chocolate coin, missing sock, dancing Santa, Santa eating cake, grumpy elf, sunburnt snowman, gift for a dog, giant bauble, lost reindeer`),
  everyday: list(`umbrella, bicycle, rainbow, helicopter, pillow, toothbrush, traffic light, sunglasses, volcano, guitar, elephant, submarine, scissors, haircut, camera, castle, butterfly, spider web, hammock, treasure map, washing machine,
    lighthouse, roller coaster, alarm clock, skateboard, dinosaur, pirate, windmill, cactus, telescope, parachute, dragon, mermaid, fire engine, robot, ghost, keyboard, ladder, mirror, suitcase, zebra crossing,
    kite, bow and arrow, trampoline, snail, whale, tornado, bridge, candle, magnet, haunted house, headphones, vampire, astronaut, football, tooth fairy, sandcastle, crocodile, beard`),
  food: list(`pizza, noodles, ice cream, pineapple, fried egg, burger, popcorn, sushi, birthday cake, watermelon, chilli, banana, pancake, coffee, doughnut, corn on the cob, grapes, sandwich, spaghetti, cheese, mushroom, coconut, strawberry,
    cupcake, hot dog, onion, garlic, salad, soup, honey, lollipop, chocolate bar, mango, biscuit, broccoli, tea, carrot, avocado, waffle, potato chips, milkshake, toast, pumpkin, lemon, peanut butter, barbecue`),
  india: list(`auto rickshaw, cricket bat, masala dosa, Taj Mahal, peacock, samosa, mango tree, filter coffee, train station, kite festival, elephant parade, bangles, monsoon, jalebi, sari, lungi, idli, chai, tiger, coconut tree,
    Diwali lamp, holi colours, tabla, sitar, bullock cart, pressure cooker, biryani, panipuri, banana leaf, temple bell, turban, wedding horse, street cricket, ceiling fan, steel tiffin box, scooter family, traffic jam,
    vada pav, henna hand, snake charmer, lassi, houseboat, tea garden, desert camel, laddu, fireworks`),
};
// Undercover: almost the same, but not quite
export const PAIRS = list(`tea|coffee, snowman|scarecrow, Santa|grandfather, reindeer|horse, sleigh|train, candle|lamp, pizza|dosa, cat|tiger, bus|train, beach|desert, guitar|violin, doctor|dentist, mango|orange, burger|sandwich, bed|sofa,
  moon|sun, school|office, football|cricket, ice cream|yoghurt, sock|glove, umbrella|raincoat, bicycle|motorbike, pen|pencil, cinema|theatre, river|lake, bee|butterfly, king|president, dog|wolf, shoe|slipper, gift|surprise,
  chocolate|candy, rain|snow, Christmas|birthday, airport|railway station, elf|dwarf, phone|laptop, spoon|fork, hospital|hotel, ghost|zombie, pirate|thief, pillow|blanket, mirror|window, breakfast|dinner, garden|forest,
  milk|curd, noodles|spaghetti, wedding|party, teacher|parent, elephant|whale, chimney|volcano, star|planet, honey|jam, ring|necklace, circus|zoo, ship|submarine, popcorn|peanuts, book|newspaper, fire|heater, mountain|hill, penguin|duck`).map(x => x.split('|'));
// Who am I?: made-up people, animals, jobs and things
export const WHO = list(`Santa Claus, Rudolph, a snowman, an elf, the tooth fairy, a pirate, a vampire, Sherlock Holmes, Cinderella, Spider-Man, Batman, a mermaid, Harry Potter, Pinocchio, Aladdin, Mowgli, Shrek, a zombie, Robin Hood, King Kong,
  a penguin, an elephant, a giraffe, a crocodile, a cat, a parrot, an octopus, a kangaroo, a mosquito, a polar bear, a snail, a dinosaur, a cricket player, an astronaut, a dentist, a bus driver, a chef, a magician, a teacher, a firefighter,
  a wedding singer, a barber, a farmer, a clown, a pizza, an umbrella, a toothbrush, a birthday cake, a football, a mirror, an alarm clock, a Christmas tree, a candle, the moon, a rainbow, a volcano, a pressure cooker, an auto rickshaw, a mango, a pillow`);
