# sofi-pixi

A little demo/experimentation lab for my [PixiJS](https://pixijs.com) work.

Normally I'd keep this sort of thing private, but the visual nature of this stuff + ease of sharing made me turn it into a live project instead. Being a live projects also makes me more motivated to develop it (and hopefully my skills!) further! 😅

Essentially this project is a vehicle for me to teach myself game development concepts like graphics, animation, physics, and developing fun UIs! Encapsulating all of this in a single, cohesive game/demo thing also presents a fun challenge.

Go to [pixi.sofia.bio](https://pixi.sofia.bio) to see it in action!

## status

| Feature                |     |
| ---------------------- | --- |
| Collision detection    | ✅  |
| Collision response     | ✅  |
| Out-of-bounds logic    | ✅  |
| Adjustments for mobile | 🔨  |
| Menus + basic UI       | ✅  |
| Friendly Fire (game)   | ✅  |
| Pulling faces (game)   | ✅  |
| Saving                 | ✅  |

The menu is part of the world: bring the dog over to something, and hold them there to pick it. Things that are harder to undo take longer.

- The picnic has everything for the sandbox, like adding friends or sending them home.
- The campfire starts Friendly Fire, where you knock the cold lil fellas over to the fire.
- The easel goes to Pulling faces, and has a go at drawing one itself while the dog's there.

Pulling faces has a page of its own, at [/pulling-faces](https://pixi.sofia.bio/pulling-faces). You draw one line on a blank character, a tiny model that runs in your browser draws the next, and then you dress them up. It isn't made with PixiJS. `public/pulling-faces` is a copy of another project, so change it there instead.

Your friends in the sandbox and your best times are saved in your own browser, and nowhere else. Send everyone home to start the next visit afresh.

On a phone or tablet, pick Tilt at the picnic and then tip the screen to slide everyone about. However you're holding it at the time counts as level.

There's an ordinary menu for screen readers and keyboards too. Press Tab or M to get to it.

Key:
✅ Complete (or mostly complete with room for tweaks later)
🔨 Active
❌ Dead/Removed/Broken

## todo

- ~~Polish out-of-bounds logic (a bit janky atm)~~
- ~~Menus + basic UI~~
- ~~UI size adapted for different screen sizes (sprites already are)~~
- ~~More sprites on-screen at once~~
- ~~Ability for player to add sprites on-demand~~
  - ~~Some customisation options would be cool too!~~
- Use sprite sheets instead of individual textures for sprites for improved efficiency
- ~~Animated sprites~~
  - ~~Facial expression/pose changes~~
  - ~~Reactions to certain events e.g. colliding into things, idle, moving at supersonic speeds.~~
- Alternative modes of interaction
  - ~~Buttons to trigger different effects~~
  - ~~Keyboard input~~
  - ~~Tilting~~, and handling for other custom events e.g. shaking, and anything else that isn't too invasive to listen for.
- Persistency
  - ~~Local storage~~, with view to move to something more robust when required for other things like...
- Real-time multiplayer
  - Likely via socket.io and a simple node service with sqlite that ensures connected clients are all synced and their states are persisted.
  - For persistence clients will need to auth with the server, but given this is just a silly browser game I'd like to keep things as lightweight and friction-less as possible. Maybe some kind of simple hash-based auth system could work?
- _[Stretch Goal]_ AR/XR features
