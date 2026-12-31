import type { Fact } from "@slowpaper/core";

/**
 * The first facts, in English (docs/specs/023-the-back-page.md). Each is written by Claude, an AI, from the page it
 * names, and checked against that page a second time. First those of a day of the year, then the others in turn.
 */
export const facts: Fact[] = [
  {
    title: "A planet for half a century",
    text: "On 1 January 1801 Giuseppe Piazzi found Ceres, and then the Sun hid it. Gauss, 24 years old, calculated where it would come out again. It was there. Ceres counted as a planet for more than fifty years. Today it is a dwarf planet.",
    source: { name: "Ceres, Wikipedia", url: "https://en.wikipedia.org/wiki/Ceres_(dwarf_planet)" },
    day: "01-01",
  },
  {
    title: "Reading by touch",
    text: "Louis Braille was born on 4 January 1809. He first showed his raised dots to his peers in 1825, at sixteen. His school took them up in 1854, two years after he died.",
    source: { name: "Louis Braille, Wikipedia", url: "https://en.wikipedia.org/wiki/Louis_Braille" },
    day: "01-04",
  },
  {
    title: "Steam under the street",
    text: "The first underground railway opened in London on 10 January 1863, between Paddington and Farringdon. The carriages were of wood and lit by gas, and steam engines pulled them. On the first day 38,000 people got in anyway.",
    source: { name: "London Underground, Wikipedia", url: "https://en.wikipedia.org/wiki/London_Underground" },
    day: "01-10",
  },
  {
    title: "The man who photographed snow",
    text: "Wilson Bentley took his first picture of a snowflake on 15 January 1885. More than 5,000 followed. He is one of the people we have the idea from that no two are the same.",
    source: { name: "Wilson Bentley, Wikipedia", url: "https://en.wikipedia.org/wiki/Wilson_Bentley" },
    day: "01-15",
  },
  {
    title: "Six bricks, 915 million ways",
    text: "The patent for today’s Lego brick was filed in Denmark on 28 January 1958. Bricks from that year still fit new ones. Six of the same kind, two studs by four, go together in 915,103,765 ways.",
    source: { name: "Lego, Wikipedia", url: "https://en.wikipedia.org/wiki/Lego" },
    day: "01-28",
  },
  {
    title: "It began with chewing gum",
    text: "On 26 June 1974 a shop in Troy, Ohio, scanned a barcode at the till for the first time: a pack of ten Juicy Fruit. The idea was older. Its inventor had drawn the first lines in the sand of a beach.",
    source: { name: "Barcode, Wikipedia", url: "https://en.wikipedia.org/wiki/Barcode" },
    day: "06-26",
  },
  {
    title: "Gone for two years",
    text: "On 21 August 1911 the Mona Lisa was taken from the Louvre. Even Picasso was questioned. The thief was a man who had helped make the glass case for it. He had it in his flat for about two years.",
    source: { name: "Mona Lisa, Wikipedia", url: "https://en.wikipedia.org/wiki/Mona_Lisa" },
    day: "08-21",
  },
  {
    title: "Ten days that never were",
    text: "In Spain and Portugal, Thursday 4 October 1582 was followed by Friday 15 October. The new calendar left out the ten days between. Britain waited until 1752, when 2 September was followed by the 14th.",
    source: {
      name: "Adoption of the Gregorian calendar, Wikipedia",
      url: "https://en.wikipedia.org/wiki/Adoption_of_the_Gregorian_calendar",
    },
    day: "10-15",
  },
  {
    title: "Twelve seconds",
    text: "The Wright brothers’ first flight, on 17 December 1903, took twelve seconds and went 37 metres. Orville flew it. By the fourth flight of that day Wilbur stayed up for 59 seconds.",
    source: { name: "Wright Flyer, Wikipedia", url: "https://en.wikipedia.org/wiki/Wright_Flyer" },
    day: "12-17",
  },
  {
    title: "A fad that would soon pass",
    text: "The first crossword was in the New York World on 21 December 1913, as a “word-cross”. In 1925 The New York Times wrote that the craze was “dying out fast”.",
    source: { name: "Crossword, Wikipedia", url: "https://en.wikipedia.org/wiki/Crossword" },
    day: "12-21",
  },
  {
    title: "Cambridge began with a quarrel",
    text: "Nobody knows when the University of Oxford began, only that there was teaching as early as 1096. In 1209, after disputes with the townspeople, some of its scholars fled to Cambridge and founded a university there.",
    source: { name: "University of Oxford, Wikipedia", url: "https://en.wikipedia.org/wiki/University_of_Oxford" },
  },
  {
    title: "Thanks to the dog",
    text: "In 1941 George de Mestral came back from a hunting trip in the Alps with burrs in his clothes and in his dog’s fur. He looked closely at how they held on. The name he gave his invention is French: velours and crochet, velvet and hook.",
    source: { name: "Hook-and-loop fastener, Wikipedia", url: "https://en.wikipedia.org/wiki/Hook-and-loop_fastener" },
  },
  {
    title: "Three hearts",
    text: "An octopus has three hearts. Two push blood through the gills and one through the rest of the body, and that one stops while the animal swims. It also tastes with its suckers, so it knows the flavour of all it touches.",
    source: { name: "Octopus, Wikipedia", url: "https://en.wikipedia.org/wiki/Octopus" },
  },
  {
    title: "The warning behind Monopoly",
    text: "In 1904 Elizabeth Magie got a patent for The Landlord’s Game. It came with two sets of rules: one that rewarded everybody, and one for building monopolies. Monopoly grew out of it.",
    source: { name: "The Landlord’s Game, Wikipedia", url: "https://en.wikipedia.org/wiki/The_Landlord%27s_Game" },
  },
  {
    title: "It leans away from the Sun",
    text: "The Eiffel Tower moves with the heat. The iron on the sunny side expands, and the top can shift by up to 18 centimetres, away from the Sun. The tower was built to be temporary, for the world’s fair of 1889.",
    source: { name: "Eiffel Tower, Wikipedia", url: "https://en.wikipedia.org/wiki/Eiffel_Tower" },
  },
  {
    title: "No hurry",
    text: "The Greenland shark gets older than any other animal with a backbone: the oldest one studied was at least 272. It is grown up at about 150. It swims at about 34 centimetres a second.",
    source: { name: "Greenland shark, Wikipedia", url: "https://en.wikipedia.org/wiki/Greenland_shark" },
  },
  {
    title: "A day longer than a year",
    text: "Venus turns so slowly that one spin takes 243 of our days, while a whole trip round the Sun takes only 225. It also turns the other way, so the Sun comes up in the west.",
    source: { name: "Venus: Facts, NASA", url: "https://science.nasa.gov/venus/venus-facts/" },
  },
  {
    title: "A record for whoever finds it",
    text: "The two Voyager spacecraft each carry a golden record with greetings in 55 languages, surf, thunder and Chuck Berry. In about 40,000 years Voyager 1 passes another star, at more than a light year’s distance.",
    source: { name: "Voyager Golden Record, Wikipedia", url: "https://en.wikipedia.org/wiki/Voyager_Golden_Record" },
  },
  {
    title: "Two summers a year",
    text: "The Arctic tern flies from the far north to the far south and back each year, about 70,900 kilometres for birds from Greenland and Iceland. So it has two summers, and sees more daylight than any other animal.",
    source: { name: "Arctic tern, Wikipedia", url: "https://en.wikipedia.org/wiki/Arctic_tern" },
  },
  {
    title: "The glue that failed",
    text: "In 1968 a scientist at 3M wanted a very strong glue and got a very weak one. For five years nobody knew what to do with it. Then a colleague needed a bookmark that stayed put in his hymn book: the Post-it.",
    source: { name: "Post-it note, Wikipedia", url: "https://en.wikipedia.org/wiki/Post-it_note" },
  },
  {
    title: "A month to solve his own puzzle",
    text: "When Ernő Rubik had turned his new cube a few times, it took him about a month to get it back. There are about 43 quintillion positions. Today we know that 20 moves or fewer are enough from each of them.",
    source: { name: "Rubik’s Cube, Wikipedia", url: "https://en.wikipedia.org/wiki/Rubik%27s_Cube" },
  },
  {
    title: "Asleep on low",
    text: "A hummingbird can turn itself down at night, and when there is little to eat. Its body then runs at a fifteenth of the normal rate, a bit like hibernation, but for one night.",
    source: { name: "Hummingbird, Wikipedia", url: "https://en.wikipedia.org/wiki/Hummingbird" },
  },
  {
    title: "The croissant is from Vienna",
    text: "The croissant comes from the Austrian kipferl, a crescent that is at least 700 years old. It came to Paris around 1839, when an Austrian artillery officer, August Zang, opened a Viennese bakery there.",
    source: { name: "Croissant, Wikipedia", url: "https://en.wikipedia.org/wiki/Croissant" },
  },
  {
    title: "The chocolate in his pocket",
    text: "The story goes that Percy Spencer was working on radar when the bar in his pocket melted. Next he tried popcorn, and that worked too. The first microwave oven stood about 1.8 metres tall and weighed 340 kilos.",
    source: { name: "Percy Spencer, Wikipedia", url: "https://en.wikipedia.org/wiki/Percy_Spencer" },
  },
  {
    title: "Ten months without landing",
    text: "Swifts eat, drink and often sleep in the air. Some of them go ten months without landing once.",
    source: { name: "Common swift, Wikipedia", url: "https://en.wikipedia.org/wiki/Common_swift" },
  },
  {
    title: "Why a marathon is so long",
    text: "The marathon of the 1908 Olympics was to be about 25 miles. It became longer because it started at Windsor Castle and ended in front of the Royal Box. In 1921 that distance became the rule: 42.195 kilometres.",
    source: { name: "Marathon, Wikipedia", url: "https://en.wikipedia.org/wiki/Marathon" },
  },
  {
    title: "A penny for Big Ben",
    text: "On the pendulum of the clock at Westminster lies a small stack of old pennies. They set the time. One penny more or less changes the clock by 0.4 seconds a day.",
    source: { name: "Big Ben, Wikipedia", url: "https://en.wikipedia.org/wiki/Big_Ben" },
  },
  {
    title: "The animal that makes cubes",
    text: "A wombat leaves 80 to 100 droppings a night, and they are cubes. Its gut stretches more in some places than in others, which presses the corners in. A cube rolls away less easily, which probably helps to mark its ground.",
    source: { name: "Wombat, Wikipedia", url: "https://en.wikipedia.org/wiki/Wombat" },
  },
  {
    title: "The wood that is one tree",
    text: "In Utah stands a wood of some 47,000 aspens that is a single tree. All the trunks have the same genes and share their roots. It weighs about 6,000 tonnes and is called Pando, Latin for “I spread”.",
    source: { name: "Pando, Wikipedia", url: "https://en.wikipedia.org/wiki/Pando_(tree)" },
  },
  {
    title: "Too American for China",
    text: "Fortune cookies most likely come from Japanese immigrants to the United States, and Kyoto had something like them in the 19th century. In 1992 a company tried to sell them in China. It gave up: they were found too American.",
    source: { name: "Fortune cookie, Wikipedia", url: "https://en.wikipedia.org/wiki/Fortune_cookie" },
  },
  {
    title: "Two months on dad’s feet",
    text: "An emperor penguin’s egg spends the Antarctic winter on its father’s feet, for 65 to 75 days. By the time it hatches he hasn’t eaten for around 120 days. The mother is at sea, and comes back to feed the chick.",
    source: { name: "Emperor penguin, Wikipedia", url: "https://en.wikipedia.org/wiki/Emperor_penguin" },
  },
  {
    title: "A Viking in your phone",
    text: "Bluetooth is named after King Harald Bluetooth, who brought the Danish tribes together, as the technology does with devices. The sign on your phone is his initials in runes, one on top of the other.",
    source: { name: "Bluetooth, Wikipedia", url: "https://en.wikipedia.org/wiki/Bluetooth" },
  },
  {
    title: "Thirty Earths away",
    text: "The Moon looks close, but thirty planets the size of the Earth would fit in between. And it is leaving us, very slowly: a little farther each year.",
    source: { name: "Moon facts, NASA", url: "https://science.nasa.gov/moon/facts/" },
  },
  {
    title: "Major General Penguin",
    text: "Since 1972 the Norwegian King’s Guard has had a king penguin in its ranks, who lives in Edinburgh Zoo. Three birds have had the post, each called Nils Olav. He was knighted in 2008, and has been a major general since 2023.",
    source: { name: "Nils Olav, Wikipedia", url: "https://en.wikipedia.org/wiki/Nils_Olav" },
  },
  {
    title: "Left out on the porch",
    text: "In 1905 Frank Epperson, eleven years old, forgot his drink outside with the stirring stick in it. It froze that night. He began to sell his ice on a stick in 1923. In America it is still called a Popsicle.",
    source: { name: "Popsicle, Wikipedia", url: "https://en.wikipedia.org/wiki/Popsicle_(brand)" },
  },
  {
    title: "Fifty words for fifty dollars",
    text: "Dr. Seuss’s editor bet him 50 dollars that he couldn’t write a good children’s book with only 50 different words. He wrote Green Eggs and Ham. Just one of the words has more than one syllable: “anywhere”.",
    source: { name: "Green Eggs and Ham, Wikipedia", url: "https://en.wikipedia.org/wiki/Green_Eggs_and_Ham" },
  },
  {
    title: "His Honour the cat",
    text: "From 1997 to 2017 the honorary mayor of Talkeetna, in Alaska, was a cat called Stubbs. The town has no real mayor. In the afternoon he went to a restaurant nearby for water with catnip, from a wine or margarita glass.",
    source: { name: "Stubbs, Wikipedia", url: "https://en.wikipedia.org/wiki/Stubbs_(cat)" },
  },
  {
    title: "Don’t tell",
    text: "Agatha Christie’s The Mousetrap has played in London since 1952, with a break only for the pandemic. At the end the audience is asked not to say who did it. She gave the rights to her grandson for his birthday.",
    source: { name: "The Mousetrap, Wikipedia", url: "https://en.wikipedia.org/wiki/The_Mousetrap" },
  },
  {
    title: "Ninety seconds in the air",
    text: "The shortest scheduled flight in the world goes from Westray to Papa Westray, two Scottish islands 2.7 kilometres apart. It is planned to take a minute and a half. The record is 53 seconds.",
    source: {
      name: "Westray to Papa Westray flight, Wikipedia",
      url: "https://en.wikipedia.org/wiki/Westray_to_Papa_Westray_flight",
    },
  },
  {
    title: "The largest heart",
    text: "The largest heart known of any animal weighed 180 kilos, more than two grown people. It belonged to a stranded blue whale from the North Atlantic.",
    source: { name: "Blue whale, Wikipedia", url: "https://en.wikipedia.org/wiki/Blue_whale" },
  },
  {
    title: "Wallpaper that went pop",
    text: "Bubble wrap was meant for the wall. In 1957 two inventors tried to make plastic wallpaper with a relief, and failed. One of its first big jobs, in 1960, was to pack a new computer, the IBM 1401.",
    source: { name: "Bubble wrap, Wikipedia", url: "https://en.wikipedia.org/wiki/Bubble_wrap" },
  },
  {
    title: "It leaned before it was finished",
    text: "The Tower of Pisa began to sink in 1178, when the builders had got to the second floor. It was saved much later by digging soil away from under the high side. It still leans by almost four degrees.",
    source: { name: "Leaning Tower of Pisa, Wikipedia", url: "https://en.wikipedia.org/wiki/Leaning_Tower_of_Pisa" },
  },
  {
    title: "A pocket for its stone",
    text: "Under each foreleg a sea otter has a fold of loose skin. It puts food in it, and sometimes the stone it opens shellfish with. Before a rest at sea it may wrap itself in kelp, so as not to drift away.",
    source: { name: "Sea otter, Wikipedia", url: "https://en.wikipedia.org/wiki/Sea_otter" },
  },
  {
    title: "Gold for a statue",
    text: "From 1912 to 1948 you could win an Olympic medal for a painting, a poem, a building or a piece of music. Two people won medals in both sport and art. One of them, Alfréd Hajós, was a swimmer and an architect.",
    source: {
      name: "Art competitions at the Summer Olympics, Wikipedia",
      url: "https://en.wikipedia.org/wiki/Art_competitions_at_the_Summer_Olympics",
    },
  },
  {
    title: "A word for the smell of rain",
    text: "The smell of rain on dry ground has had a name since 1964: petrichor. Two Australian researchers made it from the Greek for stone and for the blood of the gods. It comes from oils that gather in rock and soil when it’s dry.",
    source: { name: "Petrichor, Wikipedia", url: "https://en.wikipedia.org/wiki/Petrichor" },
  },
  {
    title: "Dolphins have names",
    text: "Every bottlenose dolphin has a whistle of its own that works like a name. In Shark Bay, Australia, some put a sponge on their nose when they look for food, presumably so as not to scrape it.",
    source: { name: "Bottlenose dolphin, Wikipedia", url: "https://en.wikipedia.org/wiki/Bottlenose_dolphin" },
  },
  {
    title: "A banana is a berry",
    text: "To a botanist, bananas, tomatoes, cucumbers and aubergines are berries. Strawberries and raspberries are not.",
    source: { name: "Berry, Wikipedia", url: "https://en.wikipedia.org/wiki/Berry_(botany)" },
  },
  {
    title: "There’s no lead in a pencil",
    text: "There never was. It is graphite, which people once took for a kind of lead. Many American pencils are yellow because one very good brand was, in 1890, and the others copied it.",
    source: { name: "Pencil, Wikipedia", url: "https://en.wikipedia.org/wiki/Pencil" },
  },
  {
    title: "Slow, but good in water",
    text: "On the ground a sloth can hardly get anywhere. In water it swims well, with its long arms, from island to island if need be. It can slow its heart so far that it holds its breath for up to 40 minutes.",
    source: { name: "Sloth, Wikipedia", url: "https://en.wikipedia.org/wiki/Sloth" },
  },
  {
    title: "Back from space",
    text: "Tardigrades, or water bears, are about half a millimetre long. In 2007 thirty of them went into orbit, dried out, and were put outside in open space. Some lived to tell the tale.",
    source: { name: "Tardigrade, Wikipedia", url: "https://en.wikipedia.org/wiki/Tardigrade" },
  },
];
