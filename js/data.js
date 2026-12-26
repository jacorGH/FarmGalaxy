/* Galaxy Farm: every number and name in the game. Change prices, crops, planets, sheep and unlocks here. */
(function (GF) {
  'use strict';

  const D = GF.data = {};

  // ---------- the year ----------
  D.SEASON_LEN = 14;
  D.SEASONS = [
    { key: 'spring', name: 'Spring', icon: '🌸' },
    { key: 'summer', name: 'Summer', icon: '☀️' },
    { key: 'fall', name: 'Fall', icon: '🍂' },
    { key: 'winter', name: 'Winter', icon: '❄️' }
  ];
  const ALL = ['spring', 'summer', 'fall', 'winter'];
  D.DAY_SECONDS = 698;             // sunrise to sunrise if you never sleep
  // With Fast pace turned off in Settings: how fast you walk, the view turns and the day goes by, and how much longer leaps and bites last.
  D.CALM = { walk: 0.7, turn: 0.7, day: 0.6, leap: 1.45, bite: 1.5 };

  // ---------- crops ----------
  // grow: days to ripen · regrow: days until the next harvest (0 = pulled up) · home: grows all year on that world
  D.CROPS = {
    turnip: { name: 'Turnip', icon: '🥬', grow: 2, regrow: 0, cost: 10, sell: 25, seasons: ALL, eat: 6 },
    carrot: { name: 'Carrot', icon: '🥕', grow: 3, regrow: 0, cost: 12, sell: 32, seasons: ['spring'], eat: 7 },
    potato: { name: 'Potato', icon: '🥔', grow: 3, regrow: 0, cost: 15, sell: 40, seasons: ['spring', 'summer'] },
    tomato: { name: 'Tomato', icon: '🍅', grow: 4, regrow: 3, cost: 25, sell: 45, seasons: ['spring', 'summer'], eat: 6 },
    corn: { name: 'Corn', icon: '🌽', grow: 5, regrow: 3, cost: 40, sell: 70, seasons: ['summer'], eat: 8 },
    pumpkin: { name: 'Pumpkin', icon: '🎃', grow: 6, regrow: 0, cost: 60, sell: 200, seasons: ['fall'], eat: 9 },
    icemelon: { name: 'Ice Melon', icon: '🍈', grow: 5, regrow: 0, cost: 45, sell: 130, seasons: ['winter'], eat: 10 },
    starfruit: { name: 'Starfruit', icon: '⭐', grow: 8, regrow: 0, cost: 150, sell: 650, seasons: ALL },
    appletree: { name: 'Apple Tree', fruit: 'Apple', icon: '🍎', grow: 10, regrow: 4, cost: 120, sell: 140, seasons: ALL, eat: 10, tree: true },
    citrustree: { name: 'Orange Tree', fruit: 'Orange', icon: '🍊', grow: 12, regrow: 5, cost: 160, sell: 180, seasons: ALL, eat: 10, tree: true },
    grass: { name: 'Grass', icon: '🌿', grow: 2, regrow: 1, cost: 8, sell: 5, seasons: ALL, yields: 'fodder', noWater: true },
    // Native crops: each world teaches you one when it reaches Soil.
    emberpepper: { name: 'Ember Pepper', icon: '🌶️', grow: 4, regrow: 2, cost: 40, sell: 85, seasons: ['summer'], home: 'ember', eat: 12 },
    pricklypear: { name: 'Prickly Pear', icon: '🌵', grow: 5, regrow: 3, cost: 55, sell: 110, seasons: ['summer', 'fall'], home: 'red', noWater: true, eat: 10 },
    crystalberry: { name: 'Crystal Berry', icon: '🫐', grow: 6, regrow: 3, cost: 90, sell: 170, seasons: ['winter', 'spring'], home: 'blue', eat: 12 },
    seagrape: { name: 'Sea Grapes', icon: '🍇', grow: 5, regrow: 2, cost: 100, sell: 150, seasons: ['spring', 'summer'], home: 'aqua', eat: 12 },
    moonbean: { name: 'Moonbeans', icon: '🫛', grow: 4, regrow: 0, cost: 70, sell: 210, seasons: ['fall', 'winter'], home: 'moon' },
    dragonfruit: { name: 'Dragonfruit', icon: '🐉', grow: 7, regrow: 4, cost: 160, sell: 330, seasons: ['spring', 'summer'], home: 'verdant', eat: 16 },
    snowpea: { name: 'Snow Peas', icon: '🫛', grow: 4, regrow: 2, cost: 90, sell: 160, seasons: ['winter'], home: 'frost', eat: 10 },
    glowcap: { name: 'Glowcap', icon: '🍄', grow: 3, regrow: 0, cost: 80, sell: 220, seasons: ['fall'], home: 'mire' },
    sunpetal: { name: 'Sunpetal', icon: '🌻', grow: 6, regrow: 0, cost: 120, sell: 400, seasons: ['summer', 'fall'], home: 'honey' },
    sugarpuff: { name: 'Sugar Puff', icon: '🍭', grow: 6, regrow: 0, cost: 140, sell: 460, seasons: ['spring'], home: 'sugar', eat: 18 },
    stardrop: { name: 'Stardrop', icon: '💫', grow: 9, regrow: 5, cost: 400, sell: 900, seasons: ALL, home: 'night' }
  };
  D.BERRY_ENERGY = 15;

  // ---------- fish ----------
  // weight: how common · len and wide: the size of its shadow · time: seconds to pull once it bites · pull: taps to reel it in
  // `at` limits a fish to one world.
  D.FISH = [
    { id: 'minnow', name: 'Minnow', icon: '🐟', sell: 20, weight: 50, len: 0.68, wide: 0.13, time: 1.8, pull: 1 },
    { id: 'starbass', name: 'Star Bass', icon: '🐠', sell: 55, weight: 28, len: 0.92, wide: 0.19, time: 1.6, pull: 2 },
    { id: 'voideel', name: 'Void Eel', icon: '🐍', sell: 120, weight: 15, len: 1.55, wide: 0.12, time: 1.4, pull: 3 },
    { id: 'glimcarp', name: 'Glimmer Carp', icon: '🎏', sell: 200, weight: 7, len: 1.3, wide: 0.29, time: 1.25, pull: 3 },
    { id: 'lavakoi', name: 'Lava Koi', icon: '🐟', sell: 140, weight: 24, len: 1.02, wide: 0.22, time: 1.45, pull: 2, at: 'ember' },
    { id: 'sandskip', name: 'Sandskipper', icon: '🐟', sell: 90, weight: 26, len: 0.82, wide: 0.17, time: 1.5, pull: 2, at: 'red' },
    { id: 'prismtrout', name: 'Prism Trout', icon: '🐟', sell: 160, weight: 24, len: 1.02, wide: 0.2, time: 1.45, pull: 2, at: 'blue' },
    { id: 'tidefin', name: 'Tidefin', icon: '🐠', sell: 150, weight: 30, len: 1.02, wide: 0.22, time: 1.45, pull: 2, at: 'aqua' },
    { id: 'seadrake', name: 'Little Sea Drake', icon: '🐉', sell: 420, weight: 8, len: 1.8, wide: 0.3, time: 1.2, pull: 4, at: 'aqua' },
    { id: 'moonjelly', name: 'Moon Jelly', icon: '🪼', sell: 180, weight: 24, len: 0.85, wide: 0.31, time: 1.7, pull: 1, at: 'moon' },
    { id: 'leafgill', name: 'Leafgill', icon: '🐟', sell: 190, weight: 24, len: 1.04, wide: 0.22, time: 1.45, pull: 2, at: 'verdant' },
    { id: 'icepike', name: 'Ice Pike', icon: '🐟', sell: 210, weight: 24, len: 1.5, wide: 0.16, time: 1.35, pull: 3, at: 'frost' },
    { id: 'glowgup', name: 'Glow Guppy', icon: '🐟', sell: 170, weight: 26, len: 0.78, wide: 0.19, time: 1.5, pull: 1, at: 'mire' },
    { id: 'honeyfin', name: 'Honeyfin', icon: '🐟', sell: 240, weight: 24, len: 1.08, wide: 0.24, time: 1.45, pull: 2, at: 'honey' },
    { id: 'candycarp', name: 'Candy Carp', icon: '🐟', sell: 230, weight: 24, len: 1.12, wide: 0.26, time: 1.45, pull: 2, at: 'sugar' },
    { id: 'novaray', name: 'Nova Ray', icon: '🐟', sell: 520, weight: 14, len: 1.5, wide: 0.5, time: 1.2, pull: 4, at: 'night' }
  ];
  D.FISH_ENERGY = 4;               // spent only when a fish is landed

  // ---------- sheep ----------
  // One breed lives on each world. `price` is the value of one plain fleece.
  D.BREEDS = {
    meadow: { name: 'Meadow', world: 'home', wool: 'Wool', price: 90, coat: 0xfffaf0, crease: 0xd8cfe0, face: 0x4a3f55, leg: 0x3b3246, blurb: 'Round, white and always hungry.' },
    cinder: { name: 'Cinder', world: 'ember', wool: 'Cinder Wool', price: 120, coat: 0x4d4452, crease: 0xff7a2e, face: 0x2a2230, leg: 0x2a2230, extra: 'embers', blurb: 'Warm to the touch. Do not store near hay.' },
    dune: { name: 'Dune', world: 'red', wool: 'Dune Wool', price: 140, coat: 0xf0c987, crease: 0xb97f45, face: 0x7a4a2e, leg: 0x5f3a25, horn: 'spiral', hornCol: 0xf5e6c4, blurb: 'Curly horns, steady feet, sand in everything.' },
    crystal: { name: 'Crystal', world: 'blue', wool: 'Crystal Fleece', price: 180, coat: 0xb9c4ff, crease: 0x7480dc, face: 0x3b3f7a, leg: 0x32356b, extra: 'crystals', blurb: 'Chimes softly when it hops.' },
    tide: { name: 'Tide', world: 'aqua', wool: 'Seafoam Wool', price: 190, coat: 0xa9f5ea, crease: 0x3fb8c4, face: 0x1f6a86, leg: 0x1b5a74, extra: 'fins', blurb: 'The only sheep that likes a bath.' },
    luna: { name: 'Luna', world: 'moon', wool: 'Moonwool', price: 200, coat: 0xe6ebff, crease: 0x9aa5d6, face: 0x5a608c, leg: 0x4b5078, horn: 'crescent', hornCol: 0xfff3b8, floaty: true, blurb: 'So light that every hop takes a while.' },
    moss: { name: 'Moss', world: 'verdant', wool: 'Mosswool', price: 220, coat: 0x7ecb5f, crease: 0x3f8f3f, face: 0x4c3b2a, leg: 0x3d2f22, extra: 'flowers', blurb: 'Waters itself. Occasionally in bloom.' },
    frost: { name: 'Frost', world: 'frost', wool: 'Frostwool', price: 240, coat: 0xf2fbff, crease: 0x8fd0f2, face: 0x86b6da, leg: 0x6b9cc4, extra: 'icicles', shaggy: true, blurb: 'A long coat, an icy nose, a warm heart.' },
    spore: { name: 'Spore', world: 'mire', wool: 'Glowwool', price: 260, coat: 0xa884d8, crease: 0x5b3f94, face: 0x33284e, leg: 0x2b2142, extra: 'mushrooms', blurb: 'Lights the way home after dark.' },
    honey: { name: 'Honey', world: 'honey', wool: 'Honeywool', price: 320, coat: 0xffd34d, crease: 0xc98516, face: 0x5a3a18, leg: 0x4a2f14, extra: 'bee', blurb: 'Hums while it grazes. Bees approve.' },
    candy: { name: 'Candy', world: 'sugar', wool: 'Sugarfloss', price: 300, coat: 0xffb9e0, crease: 0xf07fbf, face: 0xfff0f8, leg: 0xe58bbd, extra: 'swirl', blurb: 'Please do not lick the sheep.' },
    star: { name: 'Starlight', world: 'night', wool: 'Starwool', price: 450, coat: 0x4a4fb0, crease: 0x23235f, face: 0x1a1840, leg: 0x1a1840, extra: 'stars', blurb: 'There is a small galaxy in there.' },
    // Cross-breeds: lambs that only appear when two different breeds share a pen.
    misty: { name: 'Misty', mix: ['cinder', 'frost'], wool: 'Mistwool', price: 520, coat: 0xd5d0e6, crease: 0x9a92bd, face: 0x6d6690, leg: 0x5d577c, extra: 'mist', blurb: 'Fire and ice make a very soft fog.' },
    pearl: { name: 'Pearl', mix: ['tide', 'dune'], wool: 'Pearlwool', price: 560, coat: 0xfff1e6, crease: 0xf2b8c6, face: 0xc58f9f, leg: 0xb07f8f, horn: 'spiral', hornCol: 0xffe9f2, extra: 'pearls', blurb: 'Raised between the beach and the sea.' },
    prism: { name: 'Prism', mix: ['crystal', 'candy'], wool: 'Prismwool', price: 680, coat: 0xffffff, crease: 0xc9a6ff, face: 0x7c5bb0, leg: 0x6b4d9c, extra: 'rainbow', blurb: 'Every colour at once, and a bit smug about it.' },
    blossom: { name: 'Blossom', mix: ['moss', 'honey'], wool: 'Petalwool', price: 640, coat: 0xffd3e4, crease: 0xf08fb4, face: 0x7a4a3c, leg: 0x6a3f33, extra: 'blossoms', blurb: 'It is always spring somewhere on this sheep.' },
    eclipse: { name: 'Eclipse', mix: ['luna', 'spore'], wool: 'Eclipse Wool', price: 760, coat: 0x2b2440, crease: 0x120e20, face: 0x120e20, leg: 0x120e20, horn: 'crescent', hornCol: 0xffc24a, extra: 'corona', floaty: true, blurb: 'Best viewed from the shade.' },
    golden: { name: 'Golden Fleece', mix: ['star', 'honey'], wool: 'Golden Fleece', price: 1500, coat: 0xffd54a, crease: 0xd6901a, face: 0xfff2c4, leg: 0xe0a92e, horn: 'spiral', hornCol: 0xfffbe6, extra: 'gold', blurb: 'The old stories were true.' }
  };
  D.WILD_BREEDS = Object.keys(D.BREEDS).filter((b) => D.BREEDS[b].world);
  D.MIXED_BREEDS = Object.keys(D.BREEDS).filter((b) => D.BREEDS[b].mix);
  D.WOOL_DAYS = 3;                 // penned days before a fleece is ready
  D.BRUSH_DAYS = 3;                // days of brushing in a row for a Super fleece
  D.FLOCK_CAP = 24;                // no more lambs are born on a world with this many sheep
  D.LAMB_DAYS = 4;
  D.SHEEP_NAMES = ('Clover Biscuit Nimbus Pebbles Mochi Buttons Waffles Comet Pudding Tofu Marble Snowdrop Bramble Pippin Noodle ' +
    'Dumpling Cosmo Pancake Tuppence Crumpet Bubbles Fern Hazel Juniper Maple Nutmeg Olive Peaches Quill Rosie Sprout Truffle ' +
    'Velvet Willow Ziggy Acorn Bonbon Cricket Dottie Echo Fidget Gumdrop Hopper Inkling Jellybean Kettle Lullaby Muffin Nova ' +
    'Orbit Parsnip Queenie Radish Saturn Teacup Umber Vesper Wisp Yarrow Zephyr Basil Cinnamon Doodle Ember Figgy Ginger ' +
    'Honeybun Ivy Jupiter Kiwi Luna Moonpie Nettle Opal Poppy Raisin Stella Thistle Tumble Wooly').split(' ');

  // ---------- pets ----------
  // One entry per kind of animal, so another kind can be added next to the dog. Each coat is its own look:
  // fur and top colour, light patches, ear shape, tail shape, leg length and size. `hearts` is how close you must be to unlock it.
  D.PETS = {
    dog: {
      name: 'Dog',
      from: 3,                       // the morning it turns up at your door
      first: 'lobito',               // how it looks until you pick another coat
      coats: {
        // Lobito is a real pup. called: the name the box suggests; shag: long wavy fur, with models of its own; odd: one ear is not like the other; long, head: short body, big head
        lobito: { name: 'Lobito', called: 'Lobito', fur: 0x1b171c, top: 0x403c44, light: 0xfffcf3, tan: 0xb58a58, tan2: 0xe2c497, silver: 0xccd4dd, ear: 'down', tail: 'flag', leg: 0.78, size: 0.86, long: 0.86, head: 1.16, eye: 0x2c3440, shag: true, odd: true },
        sheepdog: { name: 'Sheepdog', fur: 0x35303f, top: 0x565066, light: 0xffffff, ear: 'half', tail: 'flag', leg: 1, size: 0.84, ruff: true },
        corgi: { name: 'Corgi', fur: 0xe08a34, top: 0xffb566, light: 0xfff8ee, ear: 'up', tail: 'stub', leg: 0.58, size: 0.88, ruff: true },
        golden: { name: 'Golden', fur: 0xd99a3c, top: 0xffd486, light: 0xffeac0, ear: 'down', tail: 'flag', leg: 1, size: 0.88, ruff: true },
        spotty: { name: 'Dalmatian', fur: 0xeeeaf4, top: 0xffffff, light: 0xffffff, spots: 0x2b2735, ear: 'down', tail: 'thin', leg: 1.08, size: 0.86 },
        husky: { name: 'Husky', fur: 0x66728f, top: 0x93a1be, light: 0xffffff, ear: 'up', tail: 'curl', leg: 1, size: 0.88, eye: 0x4fb9f5, ruff: true },
        comet: { name: 'Comet', fur: 0x34338f, top: 0x6b5ee6, light: 0xaef0ff, ear: 'half', tail: 'comet', leg: 1, size: 0.86, eye: 0x7ff0ff, ruff: true, glow: true, hearts: 5 }
      },
      names: 'Scout Biscuit Rocket Pepper Ziggy Cosmo Juno Domino Sirius Laika Maple Bandit Pickle Bramble Ranger Tansy Whistle Pip Orbit Mabel'.split(' ')
    }
  };
  D.PET_LOVE = { pet: 4, treat: 8, fetch: 1, fetchMax: 5, herd: 2, dig: 2 }; // out of 100, so best friends in about a week

  // ---------- things you can carry and sell ----------
  D.GOODS = {
    fodder: { name: 'Fodder', icon: '🌾', sell: 5 },
    honey: { name: 'Honey', icon: '🍯', sell: 160, eat: 20 }
  };
  D.FISH.forEach((f) => { D.GOODS[f.id] = { name: f.name, icon: f.icon, sell: f.sell, fish: true }; });
  // Three grades of fleece for every breed. Meadow keeps the names from the first version, so old bags still work.
  D.GRADES = [{ key: '', label: '', mul: 1 }, { key: 'fine', label: 'Fine ', mul: 2.44 }, { key: 'super', label: 'Super ', mul: 5.33 }];
  D.woolId = (breed, grade) => (breed === 'meadow' ? ['wool', 'finewool', 'superwool'][grade] : 'wool_' + breed + ['', '_fine', '_super'][grade]);
  Object.keys(D.BREEDS).forEach((b) => D.GRADES.forEach((g, i) => {
    const base = D.BREEDS[b];
    const sell = b === 'meadow' ? [90, 220, 480][i] : Math.round(base.price * g.mul / 5) * 5;
    D.GOODS[D.woolId(b, i)] = { name: g.label + base.wool, icon: ['🧶', '✨', '⭐'][i], sell, breed: b, grade: i };
  }));

  D.item = (id) => {
    if (D.GOODS[id]) return D.GOODS[id];
    const c = D.CROPS[id];
    return c ? { name: c.fruit || c.name, icon: c.icon, sell: c.sell, eat: c.eat, crop: true } : { name: id, icon: '•', sell: 0 };
  };

  // ---------- tools ----------
  D.TOOLS = {
    hand: { name: 'Hand', icon: '✋' },
    hoe: { name: 'Hoe', icon: '⛏️' },
    seed: { name: 'Seeds', icon: '🌱' },
    water: { name: 'Watering Can', icon: '💧' },
    hammer: { name: 'Hammer', icon: '🔨' },
    fence: { name: 'Fence', icon: '🚧' },
    shears: { name: 'Shears', icon: '✂️', price: 500 },
    brush: { name: 'Brush', icon: '🖌️', price: 300 },
    rod: { name: 'Fishing Rod', icon: '🎣', price: 350 },
    build: { name: 'Build', icon: '🏗️' }
  };
  D.TOOL_ORDER = ['hand', 'hoe', 'seed', 'water', 'hammer', 'fence', 'shears', 'brush', 'rod', 'build'];
  D.CAN_START = 15; D.CAN_STEP = 5;
  D.canPrice = (n) => 400 + n * 300;
  D.TONIC_STEP = 8;
  D.tonicPrice = (n) => 600 + n * 450;
  // Better tools from Bolt's workshop.
  D.TIERS = {
    hoe: [{ name: 'Hoe', stam: 3 }, { name: 'Comet Hoe', stam: 2, cost: { money: 900, crystal: 8 }, note: 'Uses less energy' }, { name: 'Nova Hoe', stam: 2, row: 3, cost: { money: 4200, crystal: 25 }, note: 'Tills three plots at once' }],
    hammer: [{ name: 'Hammer', hits: 3, stam: 4 }, { name: 'Comet Hammer', hits: 2, stam: 4, cost: { money: 900, crystal: 8 }, note: 'Two hits instead of three' }, { name: 'Nova Hammer', hits: 1, stam: 4, cost: { money: 4200, crystal: 25 }, note: 'One hit' }],
    shears: [{ name: 'Shears', extra: 0 }, { name: 'Comet Shears', extra: 0.3, cost: { money: 1500, crystal: 10 }, note: 'Sometimes a second fleece' }, { name: 'Nova Shears', extra: 0.7, cost: { money: 6000, crystal: 30 }, note: 'Often a second fleece' }],
    // wait: how long fish take to bite · hold: how long they stay on · pull: taps saved while reeling in
    rod: [{ name: 'Fishing Rod', wait: 1, hold: 1, pull: 0 }, { name: 'Comet Rod', wait: 0.7, hold: 1.25, pull: 1, cost: { money: 1200, crystal: 8 }, note: 'Fish bite sooner and hang on longer' }, { name: 'Nova Rod', wait: 0.4, hold: 1.6, pull: 2, cost: { money: 5000, crystal: 25 }, note: 'Fish bite much sooner and come in with fewer pulls' }]
  };

  // ---------- star powers, learned with stardust at the Star Shrine ----------
  D.POWERS = {
    doublejump: { name: 'Moon Boots', icon: '🥾', cost: 25, note: 'Jump again in mid-air. High enough to reach the little moons.' },
    magnet: { name: 'Star Magnet', icon: '🧲', cost: 50, note: 'Stardust flies to you from much further away.' },
    whistle: { name: 'Shepherd’s Whistle', icon: '🎵', cost: 70, note: 'Nearby sheep follow you, leap with you and catch stardust on the way.' },
    sprint: { name: 'Comet Shoes', icon: '👟', cost: 90, note: 'Run a good deal faster.' },
    homestar: { name: 'Homeward Star', icon: '🏠', cost: 110, note: 'Fly home from anywhere, from the galaxy map.' },
    raincan: { name: 'Rain Can', icon: '🌧️', cost: 150, note: 'Watering one plant also waters the plants beside it.' },
    stomp: { name: 'Star Stomp', icon: '💥', cost: 130, note: 'In the air, press Stomp to break every rock, tree and weed around you.' },
    glide: { name: 'Woolly Glider', icon: '🪂', cost: 170, note: 'Hold Jump in the air to float down slowly.' },
    longleap: { name: 'Long Leap', icon: '🌠', cost: 220, note: 'Leap more than twice as far. The Great Ewe is out there.' },
    greenthumb: { name: 'Green Thumb', icon: '👍', cost: 300, note: 'One harvest in five gives double.' }
  };
  // Wishes: something useful to do with stardust once you know the powers. One each night.
  D.WISHES = {
    grow: { name: 'Quick growing', cost: 60, icon: 'seeds', note: 'Every watered crop grows two days tonight instead of one.' },
    rain: { name: 'Rain dance', cost: 45, icon: 'raincan', note: 'It rains tomorrow on every world that has air.' },
    haste: { name: 'Busy stars', cost: 80, icon: 'build', note: 'Any restoring work under way is finished by morning.' },
    lamb: { name: 'Lucky lambs', cost: 120, icon: 'lamb', note: 'Every happy, well-fed pair in a pen has a lamb. Mixed pairs always make a cross-breed, if they can.' }
  };
  D.LEAP_RANGE = 178; D.LONG_RANGE = 440;

  // ---------- things to build ----------
  D.BUILDS = {
    sprinkler: { name: 'Sprinkler', icon: '💦', level: 3, cost: { stone: 10, crystal: 2 }, r: 0.7, reach: 3.4, note: 'Waters every plot close to it each morning.' },
    trough: { name: 'Feeding Trough', icon: '🌾', level: 2, cost: { wood: 15, stone: 5 }, r: 1.0, holds: 30, note: 'Fill it with fodder. It feeds the penned sheep on this world every day.' },
    lantern: { name: 'Lantern', icon: '🏮', level: 1, cost: { wood: 4, stone: 2 }, r: 0.5, note: 'A warm light for the evenings.' },
    pad: { name: 'Star Pad', icon: '🌟', level: 5, cost: { stone: 25, crystal: 6 }, r: 1.5, one: true, note: 'Step on it to fly straight to any other Star Pad.' },
    flowerbed: { name: 'Flower Bed', icon: '🌷', level: 2, cost: { wood: 3, produce: 2 }, r: 0.8, note: 'Pretty, and bees like it.' },
    hive: { name: 'Beehive', icon: '🍯', level: 7, cost: { wood: 20, crystal: 3 }, r: 0.7, days: 3, note: 'Makes a jar of honey every 3 days.' },
    shed: { name: 'Shearing Shed', icon: '🏚️', level: 10, cost: { wood: 60, stone: 40, crystal: 8 }, r: 2.2, one: true, note: 'Shears every ready sheep on this world overnight and puts the wool in your chest.' },
    pond: { name: 'Pond', icon: '🌊', level: 8, cost: { stone: 30, crystal: 5 }, r: 3.0, max: 2, note: 'Dig another pond wherever there is room.' },
    windmill: { name: 'Windmill', icon: '🎡', level: 12, cost: { wood: 50, stone: 50, crystal: 10 }, r: 1.8, one: true, note: 'Crops on this world need one day less to ripen.' }
  };

  // ---------- terraforming ----------
  D.STAGES = [
    { name: 'Barren', pct: 0, plots: 0, lush: 0 },
    { name: 'Cleared', pct: 20, plots: 0, lush: 0.10 },
    { name: 'Soil', pct: 45, plots: 0.20, lush: 0.42 },
    { name: 'Water', pct: 70, plots: 0.40, lush: 0.66 },
    { name: 'Air', pct: 95, plots: 0.70, lush: 0.90 },
    { name: 'Bloom', pct: 100, plots: 1.00, lush: 1.15 }
  ];
  D.MAX_STAGE = 5;
  D.stageCost = (radius, from) => {
    const s = radius / 10, r = (n) => Math.max(1, Math.round(n * s));
    switch (from) {
      case 0: return { kind: 'clear' };
      case 1: return { kind: 'materials', produce: r(20), wood: r(30) };
      case 2: return { kind: 'materials', stone: r(30), wood: r(15), days: 2 };
      case 3: return { kind: 'materials', stone: r(50), wood: r(30), crystal: r(5), days: 3 };
      case 4: return { kind: 'grow', crops: r(10) };
      default: return null;
    }
  };

  // ---------- worlds ----------
  // The first eight keep the order and sizes of the first version, so old farms line up. Add new ones at the end.
  // pos: place in the galaxy · r: size · climate: a season that never changes there
  // gate: what wakes the world · hidden: not on the map until the gate opens
  D.WORLDS = [
    {
      id: 'home', name: 'Home Green', pos: [0, 0, 0], r: 15, breed: 'meadow', stage: 5,
      hills: 0.42, shape: 'hills', trees: ['round', 'round', 'pine'], rock: 'grey', props: 18, weeds: 8,
      col: { dirt: [0x9a6a45, 0x7d5335], grass: [0x5fbf4e, 0x4aa844, 0x86d85f], sand: 0xecd495, water: [0x6fe3e8, 0x1c7fcb], air: 0x8fe3ff },
      pond: { r: 3.5, dir: [-0.55, 0.45, 0.72] }, about: 'The last green world. Yours to look after.'
    },
    {
      id: 'red', name: 'Red Wastes', pos: [100, 40, -100], r: 10, breed: 'dune', climate: 'summer', crop: 'pricklypear',
      hills: 0.5, shape: 'mesa', trees: ['cactus', 'cactus', 'dead'], rock: 'red', props: 8, weeds: 7, gate: { level: 3, harvests: 30 },
      col: { dirt: [0xd07a4a, 0xb0573a], grass: [0xb9c04e, 0x98a83f, 0xdcd86c], sand: 0xf3cf88, water: [0x7fe8d2, 0x1f93a3], air: 0xffc08a },
      pond: { r: 2.7 }, about: 'Endless summer, red mesas and very good naps.'
    },
    {
      id: 'blue', name: 'Blue Crags', pos: [-60, 60, -70], r: 16, breed: 'crystal', crop: 'crystalberry',
      hills: 0.95, shape: 'crags', trees: ['bluepine', 'bluepine', 'crystaltree'], rock: 'crystal', props: 12, weeds: 8, gate: { level: 4, harvests: 60 },
      col: { dirt: [0x7a80cf, 0x5d62ae], grass: [0x55bfae, 0x3f9fa3, 0x86e0c6], sand: 0xc4ccf2, water: [0x9ad8ff, 0x3d63d6], air: 0xa9b8ff },
      pond: { r: 3.7 }, about: 'Crystals ring when the wind blows.'
    },
    {
      id: 'ember', name: 'Ember Rock', pos: [90, -50, 90], r: 8, breed: 'cinder', climate: 'summer', crop: 'emberpepper', mine: true,
      hills: 0.38, shape: 'craters', trees: ['char', 'char'], rock: 'ember', props: 9, weeds: 6, gate: { harvests: 10 },
      col: { dirt: [0x8a4630, 0x5d2f2a], grass: [0x8fb845, 0x6f9a3c, 0xc4d957], sand: 0x5a4546, water: [0x7be6da, 0x1d8398], air: 0xffa061 },
      pond: { r: 2.3, dry: 'lava' }, about: 'A tiny volcano that means well. Rocks here hold crystal.'
    },
    {
      id: 'market', name: 'Star Market', pos: [-110, -30, 60], r: 18, breed: 'meadow', stage: 5, hub: true,
      hills: 0.3, shape: 'hills', trees: ['round', 'lilac', 'lilac'], rock: 'grey', props: 0, weeds: 0,
      col: { dirt: [0xb9a4d8, 0x9b86c4], grass: [0xb59ae2, 0x9a80cf, 0xd6c2f6], sand: 0xe9dcff, water: [0x9ff0ff, 0x4a7fe0], air: 0xe0c0ff },
      pond: { r: 4.0, dir: [0.2, -0.75, 0.62] }, about: 'Everyone comes here to trade.'
    },
    {
      id: 'aqua', name: 'Aqua Drift', pos: [40, 110, 40], r: 12, breed: 'tide', crop: 'seagrape', hidden: true,
      hills: 1.15, shape: 'islands', trees: ['palm'], rock: 'coral', props: 10, weeds: 6, gate: { level: 6, harvests: 100 }, sea: -0.12,
      col: { dirt: [0xe8cf94, 0xcfae72], grass: [0x62cf8e, 0x43b27c, 0x95e8a4], sand: 0xf7e6b0, water: [0x6bf2e8, 0x0f78cc], air: 0x7fe6ff },
      about: 'Islands in a sea that wraps right round the world.'
    },
    {
      id: 'moon', name: 'Wild Moon', pos: [-100, 112, -34], r: 7, breed: 'luna', crop: 'moonbean', gravity: 0.45, hidden: true,
      hills: 0.25, shape: 'craters', trees: ['silver'], rock: 'moon', props: 7, weeds: 5, gate: { level: 8, harvests: 140 },
      col: { dirt: [0xb6bcd6, 0x969dbd], grass: [0xb4dcc8, 0x97c2b4, 0xdcf4e4], sand: 0xd9deef, water: [0xd3e0ff, 0x6478cf], air: 0xdfe6ff },
      pond: { r: 2.0 }, about: 'Barely any gravity. Jump and see.'
    },
    {
      id: 'verdant', name: 'Verdant Reach', pos: [150, -20, -60], r: 20, breed: 'moss', climate: 'spring', crop: 'dragonfruit', hidden: true,
      hills: 0.75, shape: 'hills', trees: ['jungle', 'jungle', 'fern'], rock: 'moss', props: 20, weeds: 9, gate: { level: 11, harvests: 200 },
      col: { dirt: [0x86744a, 0x675839], grass: [0x35a84a, 0x27883f, 0x6fd257], sand: 0xd9c98a, water: [0x6fe6ac, 0x13786f], air: 0xa0ffb0 },
      pond: { r: 4.6 }, about: 'A giant garden where it is always spring.'
    },
    {
      id: 'frost', name: 'Frost Hollow', pos: [-185, 45, -135], r: 13, breed: 'frost', climate: 'winter', crop: 'snowpea', hidden: true,
      hills: 0.6, shape: 'dunes', trees: ['snowpine'], rock: 'ice', props: 12, weeds: 7, gate: { level: 14, harvests: 240 },
      col: { dirt: [0xa5bcd4, 0x86a0c0], grass: [0xdce9f5, 0xb9d2ea, 0xeef5fb], sand: 0xb4cfe8, water: [0xb4f0ff, 0x4795db], air: 0xcfeeff },
      pond: { r: 3.4, pads: 'ice' }, about: 'Snow all year and the quietest nights in the galaxy.'
    },
    {
      id: 'mire', name: 'Glowcap Mire', pos: [-70, -115, -50], r: 14, breed: 'spore', climate: 'fall', crop: 'glowcap', hidden: true,
      hills: 0.5, shape: 'hills', trees: ['mushroom', 'mushroom', 'mushroomb'], rock: 'mire', props: 13, weeds: 8, gate: { level: 17, harvests: 280 }, bouncy: true,
      col: { dirt: [0x5e4c78, 0x453859], grass: [0x5a8f7c, 0x466f70, 0x8ccf9c], sand: 0x8d7aa8, water: [0xa6ffb0, 0x1f7f72], air: 0xc38bff },
      pond: { r: 3.8, glow: 0.35 }, about: 'Giant mushrooms. Land on one and hold on to your hat.'
    },
    {
      id: 'honey', name: 'Honey Hollow', pos: [215, 50, 50], r: 13, breed: 'honey', climate: 'fall', crop: 'sunpetal', hidden: true,
      hills: 0.45, shape: 'hex', trees: ['golden', 'golden', 'round'], rock: 'comb', props: 12, weeds: 7, gate: { level: 20, harvests: 320 },
      col: { dirt: [0xc99a45, 0xa37734], grass: [0xf1c945, 0xdcab33, 0xffe684], sand: 0xffe2a0, water: [0xffdf7a, 0xe8921f], air: 0xffe08a },
      pond: { r: 3.3, glow: 0.12, pads: 'comb' }, about: 'The ponds are honey. The bees are generous.'
    },
    {
      id: 'sugar', name: 'Sugar Cloud', pos: [-20, 205, -60], r: 12, breed: 'candy', climate: 'spring', crop: 'sugarpuff', gravity: 0.75, hidden: true,
      hills: 0.55, shape: 'puffs', trees: ['candy', 'candy', 'floss'], rock: 'gumdrop', props: 11, weeds: 6, gate: { level: 23, harvests: 360 },
      col: { dirt: [0xe3bcd3, 0xcb9fc2], grass: [0xffc9e3, 0xf7acd3, 0xffe9f5], sand: 0xfff3dc, water: [0xffeaf6, 0xf59ccb], air: 0xffd3ee },
      pond: { r: 3.1, pads: 'candy' }, about: 'Soft underfoot, and it smells like a fairground.'
    },
    {
      id: 'night', name: 'Midnight Garden', pos: [70, -135, -150], r: 15, breed: 'star', crop: 'stardrop', hidden: true, dusk: true,
      hills: 0.7, shape: 'hills', trees: ['night', 'night', 'nightb'], rock: 'star', props: 14, weeds: 8, gate: { level: 27, harvests: 400 },
      col: { dirt: [0x3f3a72, 0x2e2a58], grass: [0x4860bc, 0x3a4ba0, 0x7f92f0], sand: 0x6f6bb0, water: [0x86f4ff, 0x2c2fae], air: 0x9a8bff },
      pond: { r: 3.8, glow: 0.45 }, about: 'Everything here blooms after dark.'
    },
    {
      id: 'ewe', name: 'The Great Ewe', pos: [0, -20, -390], r: 26, special: 'ewe',
      hills: 1.5, shape: 'wool', trees: [], rock: 'grey', props: 0, weeds: 0,
      col: { dirt: [0xa79dbd, 0x8a7fa4], grass: [0xeee5e6, 0xd2c4da, 0xf6f0ee], sand: 0xd8d2e4, water: [0xffffff, 0xcfd8ff], air: 0xffe9c4 },
      about: 'She has been asleep for a very long time.'
    }
  ];

  // Little moons: nothing to farm, always something to find. `by` parks one above a world.
  D.MOONS = [
    { id: 'button', name: 'Button', by: 'home', dir: [0.35, 0.62, -0.70], gap: 13, r: 3.0, col: [0xb58ad6, 0x8f68b5], gift: 'crystal' },
    { id: 'pebble', name: 'Pebble', pos: [-54, -2, 32], r: 3.4, col: [0x9aa3b8, 0x7a8299], gift: 'coins' },
    { id: 'thimble', name: 'Thimble', by: 'ember', dir: [0.3, 0.85, 0.4], gap: 12, r: 2.7, col: [0xd98a5c, 0xb0623f], gift: 'crystal' },
    { id: 'bobbin', name: 'Bobbin', pos: [22, 56, 26], r: 3.2, col: [0x6fc7c4, 0x4a9ea3], gift: 'stardust' },
    { id: 'spool', name: 'Spool', by: 'blue', dir: [0.5, 0.55, 0.67], gap: 13, r: 3.2, col: [0x8f9cf0, 0x6a75c9], gift: 'crystal' },
    { id: 'tuft', name: 'Tuft', by: 'verdant', dir: [-0.4, 0.8, 0.45], gap: 13, r: 3.4, col: [0x7fcf6d, 0x58a84f], gift: 'coins', hidden: 'verdant' },
    { id: 'crumb', name: 'Crumb', by: 'sugar', dir: [0.6, -0.5, 0.6], gap: 13, r: 2.8, col: [0xf6b7da, 0xd98fbd], gift: 'stardust', hidden: 'sugar' },
    { id: 'stitch', name: 'Stitch', by: 'night', dir: [-0.2, 0.85, 0.5], gap: 13, r: 3.0, col: [0x6a6fd0, 0x4a4ea8], gift: 'stardust', hidden: 'night' }
  ];
  D.COMET = { id: 'comet', name: 'Zib’s Comet', pos: [52, 48, -34], r: 4.6, col: [0xaee9ff, 0x6fb6e8], every: 7 };

  // ---------- your farmer ----------
  D.SUITS = {
    pink: { name: 'Classic Pink', col: 0xff9fc4 },
    sky: { name: 'Sky', col: 0x7cc7ff }, mint: { name: 'Mint', col: 0x7fe3b4 }, sun: { name: 'Sunny', col: 0xffd257 },
    plum: { name: 'Plum', col: 0xb58af0 }, tangerine: { name: 'Tangerine', col: 0xff9a55 }, snow: { name: 'Snow', col: 0xf5f3ff }, midnight: { name: 'Midnight', col: 0x5a63c9 }
  };
  D.SUIT_PRICE = 250;
  // Hats come from Nana Purl (price), from badges, or from the comet trader.
  D.HATS = {
    straw: { name: 'Straw Hat', price: 200 },
    beanie: { name: 'Wool Beanie', price: 450 },
    flower: { name: 'Flower Crown', price: 700 },
    ears: { name: 'Sheep Ears', price: 1200 },
    cowboy: { name: 'Dune Hat', badge: 'worlds4' },
    antennae: { name: 'Bee Antennae', badge: 'honey10' },
    mushroom: { name: 'Mushroom Cap', badge: 'fish12' },
    crystal: { name: 'Crystal Crown', badge: 'breeds12' },
    halo: { name: 'Comet Halo', comet: 1800 },
    star: { name: 'Star Crown', badge: 'ending' }
  };

  // ---------- badges ----------
  D.BADGES = [
    { id: 'leap25', name: 'Leaper', note: 'Leap between worlds 25 times', n: 25, stat: 'leaps', dust: 15 },
    { id: 'leap150', name: 'Star Hopper', note: 'Leap between worlds 150 times', n: 150, stat: 'leaps', dust: 50 },
    { id: 'dust250', name: 'Stardust Catcher', note: 'Catch 250 stardust', n: 250, stat: 'bits', money: 500 },
    { id: 'dust1500', name: 'Comet Chaser', note: 'Catch 1,500 stardust', n: 1500, stat: 'bits', money: 4000 },
    { id: 'moons8', name: 'Moon Walker', note: 'Stand on all 8 little moons', n: 8, count: 'moons', dust: 40 },
    { id: 'shear25', name: 'Shearer', note: 'Shear 25 fleeces', n: 25, stat: 'sheared', money: 600 },
    { id: 'shear150', name: 'Wool Baron', note: 'Shear 150 fleeces', n: 150, stat: 'sheared', money: 5000 },
    { id: 'breeds6', name: 'Shepherd', note: 'Meet 6 breeds of sheep', n: 6, count: 'breeds', dust: 40 },
    { id: 'breeds12', name: 'Flock Master', note: 'Meet every wild breed', n: 12, count: 'wild', dust: 80, hat: 'crystal' },
    { id: 'mix6', name: 'Golden Shepherd', note: 'Raise every cross-breed', n: 6, count: 'mixed', dust: 150 },
    { id: 'lambs10', name: 'Nursery', note: 'Welcome 10 lambs', n: 10, stat: 'lambs', dust: 40 },
    { id: 'hearts5', name: 'Best Friend', note: 'Have 5 sheep with full hearts', n: 5, count: 'loved', dust: 40 },
    { id: 'harvest200', name: 'Green Fingers', note: 'Harvest 200 crops', n: 200, stat: 'harvested', money: 800 },
    { id: 'harvest1500', name: 'Farmer of the Year', note: 'Harvest 1,500 crops', n: 1500, stat: 'harvested', money: 8000 },
    { id: 'natives', name: 'Seed Collector', note: 'Grow all 11 native crops', n: 11, count: 'natives', dust: 100 },
    { id: 'fish6', name: 'Angler', note: 'Catch 6 kinds of fish', n: 6, count: 'fish', dust: 25 },
    { id: 'fish12', name: 'Deep Angler', note: 'Catch 12 kinds of fish', n: 12, count: 'fish', dust: 60, hat: 'mushroom' },
    { id: 'honey10', name: 'Beekeeper', note: 'Collect 10 jars of honey', n: 10, stat: 'honey', dust: 40, hat: 'antennae' },
    { id: 'worlds4', name: 'Trailblazer', note: 'Bring 4 worlds to Bloom', n: 4, count: 'bloom', dust: 60, hat: 'cowboy' },
    { id: 'worlds12', name: 'Galaxy Gardener', note: 'Bring all 12 worlds to Bloom', n: 12, count: 'bloom', dust: 200 },
    { id: 'bestpet', name: 'Good Dog', note: 'Reach 5 hearts with your dog', n: 1, count: 'bestpets', dust: 50 },
    { id: 'fetch30', name: 'Good Throw', note: 'Play fetch 30 times', n: 30, stat: 'fetched', money: 600 },
    { id: 'dug10', name: 'Nose for Treasure', note: 'Let your dog dig up 10 presents', n: 10, stat: 'dug', dust: 30 },
    { id: 'herded40', name: 'Sheepdog Trials', note: 'Have your dog round up 40 sheep', n: 40, stat: 'herded', dust: 40 },
    { id: 'orders20', name: 'Good Neighbour', note: 'Fill 20 market orders', n: 20, stat: 'orders', money: 3000 },
    { id: 'derby3', name: 'Derby Star', note: 'Win gold in 3 star runs', n: 3, count: 'golds', dust: 60 },
    { id: 'rich', name: 'Star Tycoon', note: 'Earn 100,000 coins in all', n: 100000, stat: 'earned', dust: 80 },
    { id: 'ending', name: 'Wide Awake', note: 'Wake the Great Ewe', n: 1, count: 'awake', dust: 100, hat: 'star' }
  ];

  // ---------- star runs: leap to each place in order before time runs out ----------
  D.RUNS = [
    { id: 'first', name: 'First Flight', path: ['pebble', 'home', 'bobbin', 'home', 'market'], gold: 24, silver: 32, bronze: 45 },
    { id: 'cinders', name: 'Hot Feet', path: ['pebble', 'home', 'ember', 'thimble', 'ember', 'home', 'market'], gold: 38, silver: 48, bronze: 65, level: 3 },
    { id: 'crags', name: 'Over the Crags', path: ['home', 'blue', 'spool', 'blue', 'home', 'red', 'home', 'market'], gold: 46, silver: 58, bronze: 78, level: 7 },
    { id: 'high', name: 'High Road', path: ['home', 'bobbin', 'aqua', 'moon', 'blue', 'home', 'market'], gold: 44, silver: 56, bronze: 76, level: 10, needs: ['aqua', 'moon'] },
    { id: 'grand', name: 'Grand Tour', path: ['home', 'ember', 'verdant', 'red', 'blue', 'moon', 'aqua', 'bobbin', 'home', 'market'], gold: 66, silver: 82, bronze: 105, level: 14, needs: ['aqua', 'moon', 'verdant'] }
  ];

  // ---------- the people at Star Market ----------
  D.FOLK = {
    pip: { name: 'Pip', role: 'General store', col: 0x7fd98a, hat: 'apron', sign: 'Pip’s Store' },
    purl: { name: 'Nana Purl', role: 'Wool shop', col: 0xd9a8f0, hat: 'bun', sign: 'Purl’s Wool' },
    bolt: { name: 'Bolt', role: 'Workshop', col: 0xffb35c, hat: 'goggles', sign: 'Bolt’s Workshop' },
    astra: { name: 'Astra', role: 'Star Shrine', col: 0x8fb8ff, hat: 'stars', sign: 'Star Shrine' },
    skip: { name: 'Skip', role: 'Star runs', col: 0xff8fa8, hat: 'bunny', sign: 'Star Runs' },
    zib: { name: 'Zib', role: 'Comet trader', col: 0x9ff0e8, hat: 'turban', sign: 'Zib’s Comet' }
  };
  D.LINES = {
    pip: ['Welcome to Star Market! Seeds are cheapest when you plant them on time.', 'Crates sell for full price overnight. I pay on the spot, but a little less.', 'I swear the moon moved closer. Did you try jumping to it?', 'New world, new seeds. Bring a planet to Soil and I hear it teaches you something.'],
    purl: ['Every sheep has a story, dear. Most of them are about lunch.', 'Feed a sheep every day until its wool is ready and you get Fine wool. Brush it three days running for Super.', 'Two breeds in one pen, both happy… well. You will see.', 'They say the Great Ewe’s wool made the stars. I would love a yard of it.'],
    bolt: ['If it squeaks, oil it. If it still squeaks, it is probably a sheep.', 'Star Pads. Build two of them and never walk again.', 'Bring me crystal from Ember Rock and I will put an edge on those tools.'],
    astra: ['The dust you catch is her wool, you know. It still remembers how to fly.', 'Spend your stardust here and I will teach you what the stars know.', 'She sleeps past Frost Hollow. You will need a longer leap.'],
    skip: ['Fancy a run? Hit every world in order. Fastest feet win!', 'Tap Leap again in mid-air to boost. You did not hear it from me.'],
    zib: ['One day only! Well, one day a week. That is still quite only.', 'Found this between two moons. Could be a hat. Could be yours.']
  };

  // ---------- co-op colours ----------
  D.GUEST_COL = 0x88ccff; D.HOST_COL = 0xffd166;
})(window.GF = window.GF || {});
