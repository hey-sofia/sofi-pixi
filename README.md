<p align="center">
  <img src="docs/characters/friends.webp" width="420" alt="Three friends made in Pulling faces: a strawberry in a party hat, a ghost in a cowboy hat and star glasses, and a star in a crown">
</p>

# sofi-pixi

A little demo/experimentation lab for my [PixiJS](https://pixijs.com) work. Play with it at [pixi.sofia.bio](https://pixi.sofia.bio).

[![A dog and a few colourful friends, with an easel, a picnic and a campfire around them](docs/sandbox.webp)](https://pixi.sofia.bio)

Normally I'd keep this sort of thing private, but the visual nature of this stuff + ease of sharing made me turn it into a live project instead. Being a live project also makes me more motivated to develop it (and hopefully my skills!) further! 😅

Essentially this project is a vehicle for me to teach myself game development concepts like graphics, animation, physics, and developing fun UIs! Encapsulating all of this in a single, cohesive game/demo thing also presents a fun challenge.

## What's in it

### <img src="docs/characters/sandbox.webp" height="72" align="center" alt="">&nbsp;&nbsp; The sandbox

You're the dog. Bump into everyone and see where they end up.

The menu is part of the world: bring the dog over to something, and hold them there to pick it. Things that are harder to undo take longer.

- **The picnic** has everything for the sandbox, like adding friends (up to 50 on screen, including you) or sending them home.
- **The campfire** starts Friendly Fire.
- **The easel** goes to Pulling faces, and has a go at drawing one itself while the dog's there.

On a phone or tablet, pick Tilt at the picnic and then tip the screen to slide everyone about. However you're holding it at the time counts as level.

### <img src="docs/characters/friendly-fire.webp" height="72" align="center" alt="">&nbsp;&nbsp; Friendly Fire

![The dog on a frozen pond, with two rosy characters by the campfire and four cold ones still out on the ice](docs/friendly-fire.webp)

Knock the cold lil fellas over to the fire, and keep them all there until they've warmed up. There are four rounds, with one more fella each time.

### <img src="docs/characters/pulling-faces.webp" height="72" align="center" alt="">&nbsp;&nbsp; Pulling faces

![A ghost in a cowboy hat and star glasses beside a potted plant, with a tray of other glasses to try on](docs/pulling-faces.webp)

You draw one line on a blank character, a tiny model draws the next, and then you dress them up. The model is 3 MB and runs in your browser, so your drawings stay on your device. The characters beside the headings here were made with it.

It has a page of its own, at [pixi.sofia.bio/pulling-faces](https://pixi.sofia.bio/pulling-faces), and isn't made with PixiJS. `public/pulling-faces` is a copy of another project, so changes made here get overwritten.

## <img src="docs/characters/controls.webp" height="72" align="center" alt="">&nbsp;&nbsp; Controls

The dog follows your mouse or finger. There are keys for the sandbox too:

| Key | What it does |
| --- | --- |
| Arrows or WASD | Move |
| Space | Shockwave |
| X | Shuffle |
| + and - | Add a friend, or send the newest one home |
| F | Let go of the dog, or pick them up |
| M or Tab | Open an ordinary menu, which works with screen readers |

Your friends in the sandbox and your best times are saved in your own browser, and nowhere else. Send everyone home to start the next visit afresh.

## <img src="docs/characters/running-it.webp" height="72" align="center" alt="">&nbsp;&nbsp; Running it

You'll need [Node.js](https://nodejs.org) 22 (22.12 or later), 24, or 26 and up.

```sh
git clone https://github.com/hey-sofia/sofi-pixi.git
cd sofi-pixi
npm install
npm run dev
```

It opens at `http://localhost:8080`. Add `?sprites=50` to the address to try a full screen.

| Command | What it does |
| --- | --- |
| `npm test` | Runs the tests |
| `npm run lint` | Checks the code style |
| `npm run build` | Checks the code and types, then builds the site into `dist` |

## <img src="docs/characters/put-together.webp" height="72" align="center" alt="">&nbsp;&nbsp; How it's put together

It's TypeScript and PixiJS, built with [Vite](https://vite.dev). [AssetPack](https://pixijs.io/assetpack/) gets the drawings and fonts ready.

| Folder | What's in it |
| --- | --- |
| `src/sim` | Movement and collisions. It doesn't use PixiJS or anything from the browser, so that it could run on a server one day. |
| `src/session` | Passes commands to the simulation and moves time on |
| `src/game` | The rules for Friendly Fire, the picnic, campfire and easel, and what gets saved |
| `src/input` | Mouse, touch, keyboard and tilt |
| `src/view` | Draws everything with PixiJS |
| `src/ui` | Hints, the ordinary menu, and other things on top of the canvas |
| `raw-assets` | The original drawings and font |

## <img src="docs/characters/whats-next.webp" height="72" align="center" alt="">&nbsp;&nbsp; What's next

- Sprite sheets instead of individual textures, for improved efficiency
- More adjustments for mobile
- Other ways to interact, e.g. shaking, and anything else that isn't too invasive to listen for
- Real-time multiplayer
  - Likely via socket.io and a simple node service with sqlite that ensures connected clients are all synced and their states are persisted.
  - For persistence clients will need to auth with the server, but given this is just a silly browser game I'd like to keep things as lightweight and friction-less as possible. Maybe some kind of simple hash-based auth system could work?
- _[Stretch Goal]_ AR/XR features

## <img src="docs/characters/licence.webp" height="72" align="center" alt="">&nbsp;&nbsp; Licence

The code is under the [MIT licence](LICENSE). My drawings aren't, and neither are the font, doodles and word list that other people made. [CREDITS.md](CREDITS.md) has the details.
