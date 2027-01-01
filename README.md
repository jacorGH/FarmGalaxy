# Galaxy Farm

Tiny worlds, big leaps, sheep

Galaxy Farm is a cozy farming game set across a galaxy of tiny round worlds. Look after the last green one, then leap from planet to planet, bring sleeping worlds back to life, and gather a flock of the oddest sheep in the sky.

Somewhere past the edge of the map, somebody very large is fast asleep. It might be up to you to wake her.

## What you can do

- Leap between 14 worlds and 8 little moons, steering through ribbons of stardust on the way
- Grow 22 crops through four seasons, including one that every world teaches you
- Raise 18 breeds of sheep, with names, hearts, lambs and six secret cross-breeds
- Whistle, and your flock flies beside you to other planets, catching stardust on the way
- Give a home to the pup that turns up at your door. Choose its coat and name, play fetch, and send it out to round up your sheep
- Build a chicken coop and step inside, where the day goes by 12 times slower. Hatch eggs, raise the chicks and collect eggs every morning
- Find a nest on every world and see who hatches: a duck, a penguin, a star owl and more, 12 kinds in all
- Restore 11 sleeping worlds step by step, from bare rock to full bloom
- Learn 10 star powers, from double jumps to a woolly glider
- Fish right in the water: spot a shadow, cast near it, and pull when the bobber goes under. There are 16 kinds
- Win star runs, fill orders, earn 32 badges and try on hats
- Build sprinklers, beehives, windmills, Star Pads and more, and move or reclaim anything you built
- Farm together with a friend over the internet
- Play fast, or turn off Fast pace in Settings for slower running, slower leaps and longer days

The game saves by itself, works without internet, and has no ads and nothing to buy.

## Play

Open the game's web page on a phone, tablet or computer. On an iPhone, tap Share, then Add to Home Screen, to play it full screen.

| | Phone | Keyboard |
|---|---|---|
| Walk | Drag on the lower left | W A S D |
| Look | Drag anywhere else | Drag with the mouse |
| Do the useful thing nearby | Green button, or tap it | E |
| The other choice, like Shear next to Pet | Small button beside it | X |
| Jump | Pink button | Space |
| Leap to a world | Gold button | F |
| Tools | Tool button, or hold a finger on the ground | Q, or 1 to 0 |
| Zoom | Pinch | Mouse wheel |

## Inside the project

There is nothing to build or install. `index.html` loads the files below in order.

| File | What it holds |
|---|---|
| `js/data.js` | Every number and name: prices, crops, sheep, worlds, powers, badges, people |
| `js/quests.js` | The story goals, in order |
| `js/worlds.js`, `js/sky.js`, `js/gfx.js` | The land, water, sky and how everything is drawn |
| `js/shapes.js`, `js/models-*.js` | The kit for making 3D models, and the models |
| `js/farm.js`, `js/sheep.js`, `js/things.js` | The rules of the farm and the flock |
| `js/pets.js` | The dog: following, flying, fetch, rounding up sheep. Built so more kinds of animals can be added |
| `js/coop.js`, `js/models-coop.js` | The coop: the room inside, slow time, the animals, eggs, hatching, and nests on other worlds |
| `js/player.js`, `js/controls.js`, `js/interact.js` | Moving, leaping, touch controls and the green button |
| `js/market.js`, `js/fishing.js`, `js/bits.js`, `js/ending.js` | Shops, orders, star runs, fishing, stardust, story moments |
| `js/ui.js`, `js/panels.js`, `js/map.js`, `css/style.css` | Everything on screen that is not the world |
| `js/audio.js` | Music and sounds, made live by the game |
| `js/net.js` | Playing together |
| `js/save.js` | Saving, backups, and bringing over farms from version 1 |
| `art/`, `fonts/`, `icons/`, `lib/` | Menu pictures, lettering, app icons, and the two libraries the game uses |

When you change a file, change `?v=2.2.1` to a new number everywhere in `index.html`, so phones fetch the new copy.

Add `?dev=1` to the address for testing tools (skip days, add coins, jump to the ending). Add `?reset=1` to erase the farm on that phone.

## Notes for app review

- No account, ads, tracking or purchases. Everything is saved on the device.
- Play together is optional. One player opens a room and gets a six-letter code, the other types it in. PeerJS's public service introduces the two devices, which then talk to each other directly. There is no chat and no text from other players apart from the names they give their sheep and dog.

## Credits

Design, story and game by Jacob Cooper. Contact: jacoblc22@gmail.com

Built with [three.js](https://threejs.org) and [PeerJS](https://peerjs.com) (both MIT License). Lettering is Lilita One and Fredoka (SIL Open Font License). Full texts are in `lib/LICENSES.txt`.

© 2026 Jacob Cooper. All rights reserved. See `LICENSE`.
