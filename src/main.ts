import { Application, Container, isMobile } from "pixi.js";
import { noBests, recordWin } from "./game/bests";
import type { Win } from "./game/bests";
import { LEVELS, newCampfire, next, updateCampfire } from "./game/campfire";
import type { CampfireGame } from "./game/campfire";
import type { Look } from "./game/looks";
import { DEFAULT_SPRITES, newGame } from "./game/newGame";
import {
  campfireArea,
  choicesOn,
  closePlaces,
  lookOf,
  newPlaces,
  onPicnic,
  picnicArea,
  solidPlaces,
  updatePlaces,
} from "./game/places";
import type { Action } from "./game/places";
import { roomySpot } from "./game/roomySpot";
import { readBests, readFriends } from "./game/saves";
import { addHeroControls } from "./input/heroControls";
import { addKeyboard } from "./input/keyboard";
import { Tilt } from "./input/tilt";
import { LocalSession } from "./session/localSession";
import { RADIUS } from "./sim/commands";
import type { Body, CharacterId } from "./sim/world";
import { loadFontFamily } from "./types/ui/text/info";
import { CampfireHud } from "./ui/campfireHud";
import { Hints } from "./ui/hints";
import { Menu } from "./ui/menu";
import { TiltPrompt } from "./ui/tiltPrompt";
import { initAssets, loadSceneTextures, loadTextures } from "./utils/assets";
import { forget, load, save } from "./utils/storage";
import { BodySprites } from "./view/bodySprites";
import { CampfireView, FIRE_RADIUS } from "./view/campfireView";
import { fitWorld } from "./view/fitWorld";
import { IceView } from "./view/iceView";
import { PlacesView } from "./view/placesView";

/** How fast the keyboard moves the hero, in world units per second */
const KEYBOARD_SPEED = 900;
/** How long the ice takes to cover the sandbox before a game, or to melt */
const FREEZE_SECONDS = 0.8;

/** How far above a finger the dog is at the picnic, in pixels on screen */
const FINGER_ROOM = 64;

const randomAngle = () => Math.random() * Math.PI * 2;

async function startGame() {
  // initialise PixiJS
  const app = new Application();
  await app.init({
    backgroundAlpha: 0,
    resizeTo: window,
    antialias: true,
    // sharp on high-resolution screens
    autoDensity: true,
    resolution: window.devicePixelRatio,
  });
  const page = document.getElementById("app")!;
  document.getElementById("pixi-container")!.appendChild(app.canvas);
  app.stage.eventMode = "static";
  app.stage.cursor = "auto";
  app.stage.hitArea = app.screen;

  // keep stage invisible until assets have finished loading
  app.stage.visible = false;

  // load assets
  await initAssets();

  const [textures, scenery, fontFamily] = await Promise.all([
    loadTextures(),
    loadSceneTextures(),
    loadFontFamily(),
  ]);
  // touch devices can't right-click, so they don't need the hints
  const hints = isMobile.any ? null : await Hints.create();

  let fit = fitWorld(app.screen);
  // e.g. ?sprites=50, to try out a full screen
  const asked = new URLSearchParams(location.search).get("sprites");
  const saved = asked === null ? readFriends(load("friends")) : null;
  const world = newGame({
    width: fit.width,
    height: fit.height,
    sprites: saved ? saved.length + 1 : Number(asked ?? DEFAULT_SPRITES),
    looks: saved ?? undefined,
    random: Math.random,
  });
  const session = new LocalSession(world);
  const hero = world.bodies.find(({ role }) => role === "hero")!;
  const places = newPlaces();
  const tilt = new Tilt();
  const canTilt = isMobile.any && Tilt.isSupported;

  const campfireView = new CampfireView(scenery);
  const placesView = new PlacesView(scenery, textures, fontFamily);
  const characters = new Container();
  const iceView = new IceView();
  if (hints) app.stage.addChild(hints);
  // the ice goes over the picnic as it spreads
  app.stage.addChild(placesView, iceView, campfireView);
  app.stage.addChild(characters, placesView.labels);
  const sprites = new BodySprites(characters, textures);
  sprites.draw(world, fit.scale);

  /** The game being played, if it isn't the sandbox */
  let game: CampfireGame | null = null;
  let bests = readBests(load("bests")) ?? noBests();
  let win: Win | null = null;
  /** How far the ice has spread over the sandbox, from 0 to 1 */
  let freeze = 0;
  let freezing = false;
  /** Size of the slush in the game that's starting, or that was just left */
  let slushRadius = LEVELS[0].radius;
  const inSandbox = (action: () => void) => () => {
    if (!game && freeze === 0) action();
  };

  const sandboxSize = () => ({
    width: world.width,
    height: world.height,
    lift: heroControls.isTouch() ? FINGER_ROOM / fit.scale : 0,
    canTilt,
  });

  const heroControls = addHeroControls({
    stage: app.stage,
    screen: app.screen,
    heroSprite: sprites.get(hero.id)!,
    heroId: hero.id,
    heroPosition: () => ({ x: hero.x * fit.scale, y: hero.y * fit.scale }),
    // the pointer can be left off screen when the window shrinks
    toWorld: ({ x, y }) => {
      const above = heroControls.isDragging() ? places.picnic.openness : 0;
      return {
        x: Math.min(x / fit.scale, fit.width),
        y: Math.min((y - FINGER_ROOM * above) / fit.scale, fit.height),
      };
    },
    onPicnic: ({ x, y }) =>
      onPicnic(places, sandboxSize(), { x: x / fit.scale, y: y / fit.scale }),
    send: (command) => session.send(command),
    onAttachmentChange: (attachment) => {
      hints?.show(attachment);
      menu.showAttachment(attachment);
    },
    canFree: () => !game,
  });

  const friends = () => world.bodies.filter(({ role }) => role === "enemy");
  /** Changes whenever someone joins or leaves the sandbox */
  const crowd = () => `${world.nextEnemy} ${world.bodies.length}`;
  let savedCrowd = crowd();
  function saveFriends() {
    // a full screen that's only being tried out shouldn't replace anyone
    if (asked !== null || crowd() === savedCrowd) return;
    savedCrowd = crowd();
    const looks = friends().map(({ character, tint }) => ({ character, tint }));
    // with nobody left, the next visit starts afresh
    if (looks.length > 0) save("friends", looks);
    else forget("friends");
  }

  const sendHome = (leaving: Body[]) => {
    for (const { id } of leaving) session.send({ type: "remove", id });
  };
  const sendNewest = () => sendHome(friends().slice(-1));
  const sendEveryone = () => sendHome(friends());
  const shockwave = () => session.send({ type: "shockwave", id: hero.id });
  const shuffle = () => session.send({ type: "shuffle", angle: randomAngle() });

  const add = (look: Look) =>
    session.send({
      type: "spawn",
      ...look,
      at: roomySpot(world, Math.random),
      angle: randomAngle(),
    });
  /** Hops up out of the picnic, above the character that was picked */
  const addFromPicnic = (character: CharacterId) => {
    const { y, height } = picnicArea(sandboxSize(), 1);
    const { x } = choicesOn("add", sandboxSize()).find(
      ({ id }) => id === character,
    )!;
    session.send({
      type: "spawn",
      ...lookOf(places, character),
      at: { x, y: y - height / 2 - RADIUS - 5 },
      angle: -Math.PI / 2 + (Math.random() - 0.5) * 1.2,
    });
  };

  const showTilt = () => {
    places.tilting = tilt.isOn;
    menu.showTilt(tilt.isOn);
  };
  const startTilt = async (tapped: boolean) => {
    const result = await tilt.start();
    showTilt();
    if (result === "on" || game) return;
    if (result !== "needsTap") tiltPrompt.explain(result);
    else if (tapped) tiltPrompt.explain("denied");
    else tiltPrompt.ask();
  };
  const tiltPrompt = new TiltPrompt(page, () => void startTilt(true));
  const toggleTilt = () => {
    if (tilt.isOn) {
      tilt.stop();
      showTilt();
    } else void startTilt(false);
  };

  const actions: Record<Action, () => void> = {
    lilFella: () => addFromPicnic("lilFella"),
    logo: () => addFromPicnic("logo"),
    shockwave,
    shuffle,
    tilt: toggleTilt,
    letGo: () => heroControls.free(),
    newest: sendNewest,
    everyone: sendEveryone,
    play: () => {
      freeze = Number.MIN_VALUE;
      freezing = true;
      slushRadius = LEVELS[0].radius;
      page.classList.add("freezing");
    },
    pullFaces: () => location.assign("/pulling-faces/"),
  };

  const menu = new Menu(page, {
    add,
    shockwave,
    shuffle,
    toggleHero: heroControls.toggle,
    toggleTilt: canTilt ? toggleTilt : undefined,
    sendNewest,
    sendEveryone,
    play: inSandbox(actions.play),
  });

  /** The sandbox's enemies, kept for when the game is over */
  let sandboxFriends: Body[] = [];
  const hud = new CampfireHud(page, {
    next: () => {
      if (game) next(world, game, Math.random);
    },
    leave: () => {
      game = null;
      slushRadius = world.slush!.radius;
      delete world.slush;
      world.bodies = [hero, ...sandboxFriends];
      hud.hide();
      tilt.relevel();
      showMode();
    },
  });

  function showMode() {
    page.classList.toggle("playing", game !== null);
    placesView.visible = placesView.labels.visible = !game;
    // everyone's in a new place, so they pop up there
    friendSize = 0;
  }

  function play() {
    freeze = 1;
    freezing = false;
    closePlaces(places);
    delete world.solids;
    // it'd be too easy with everyone sliding to the fire
    session.send({ type: "tilt", slope: null });
    tiltPrompt.hide();
    sandboxFriends = friends();
    game = newCampfire(world, Math.random);
    win = null;
    heroControls.attach();
    showMode();
  }

  const heldDirection = addKeyboard({
    " ": inSandbox(shockwave),
    x: inSandbox(shuffle),
    "+": inSandbox(() => add(lookOf(places, "lilFella"))),
    // the same key as + on most keyboards, without needing shift
    "=": inSandbox(() => add(lookOf(places, "lilFella"))),
    "-": inSandbox(sendNewest),
    f: inSandbox(heroControls.toggle),
    m: inSandbox(() => menu.toggle()),
  });

  app.renderer.on("resize", () => {
    fit = fitWorld(app.screen);
    session.send({ type: "resize", width: fit.width, height: fit.height });
    if (world.slush) {
      world.slush.x = fit.width / 2;
      world.slush.y = fit.height / 2;
    }
    heroControls.refollow();
  });
  app.canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let heroSize = 1;
  let friendSize = 1;

  function updateSandbox(seconds: number) {
    world.solids = solidPlaces(places, sandboxSize());
    session.send({ type: "tilt", slope: tilt.slope() });
    menu.showCount(world.bodies.length);
    if (freeze > 0) {
      const change = still.matches ? 1 : seconds / FREEZE_SECONDS;
      freeze = Math.max(freeze + (freezing ? change : -change), 0);
      if (freeze >= 1) play();
      // the title comes back once the ice has melted away from it
      else if (!freezing && freeze < 0.3) page.classList.remove("freezing");
      return;
    }
    const visitor = {
      hero: heroControls.isFree() ? null : hero,
      steering: heroControls.isSteering(),
    };
    const action = updatePlaces(places, sandboxSize(), visitor, seconds);
    if (action) actions[action]();
    // the picnic may have opened a bit more over a finger that's not moving
    if (heroControls.isSteering()) heroControls.refollow();
  }

  /** The campfire goes between its corner and the middle of the pond */
  function drawCampfire(seconds: number) {
    const corner = campfireArea(world, places.campfire.openness);
    const t = game ? 1 : freeze * freeze * (3 - 2 * freeze);
    const between = (from: number, to: number) => from + (to - from) * t;
    const x = between(corner.x, world.width / 2);
    const y = between(corner.y, world.height / 2);
    // more than enough to cover the screen from anywhere
    const everything = Math.hypot(world.width, world.height);
    const radius = between(corner.radius, everything);
    iceView.draw(world, { x, y, radius }, fit.scale);
    const slush = between(corner.slush, world.slush?.radius ?? slushRadius);
    const fire = between(corner.fire, FIRE_RADIUS);
    campfireView.draw({ x, y, radius: slush, fire }, fit.scale, seconds);
  }

  /** Everyone who's about to be sent home */
  function worried() {
    const { newest, everyone } = places.held;
    const leaving = everyone ? friends() : newest ? friends().slice(-1) : [];
    return new Set(leaving.map(({ id }) => id));
  }

  app.ticker.add(({ deltaMS }) => {
    const direction = heldDirection();
    if (direction) {
      const distance = (KEYBOARD_SPEED * fit.scale * deltaMS) / 1000;
      heroControls.nudge(direction.x * distance, direction.y * distance);
    }

    const seconds = deltaMS / 1000;
    if (!game) updateSandbox(seconds);
    // everyone waits until the player is ready
    const bumped = new Set<string>();
    if (game?.phase !== "ready") {
      for (const event of session.advance(seconds).events) {
        if (event.type === "hit") bumped.add(event.a).add(event.b);
      }
    }

    // out of the way of what's underneath
    const small =
      !game && !heroControls.isFree() && onPicnic(places, sandboxSize(), hero);
    heroSize += ((small ? 0.6 : 1) - heroSize) * Math.min(seconds * 14, 1);
    const gone = !game && freeze > 0;
    friendSize += ((gone ? 0 : 1) - friendSize) * Math.min(seconds * 9, 1);
    drawCampfire(seconds);
    if (game) {
      const wasPlaying = game.phase === "playing";
      updateCampfire(world, game, seconds);
      if (wasPlaying && game.phase !== "playing") {
        // another tab may have saved a faster time since
        bests = readBests(load("bests")) ?? bests;
        ({ bests, win } = recordWin(bests, game));
        save("bests", bests);
      }
      hud.show(game, bests, win);
    } else {
      saveFriends();
      placesView.draw({
        places,
        world,
        size: sandboxSize(),
        hero,
        scale: fit.scale,
        active: freeze === 0,
        heroFree: heroControls.isFree(),
      });
    }
    sprites.draw(world, fit.scale, {
      seconds,
      warmths: game?.fellas,
      bumped,
      sloping: !!world.slope && Math.hypot(world.slope.x, world.slope.y) > 0,
      worried: worried(),
      heroSize,
      friendSize,
    });
  });

  // everything's loaded, show stage
  app.stage.visible = true;
}

startGame().catch((error) => {
  console.error("Failed to start", error);

  const message = document.createElement("p");
  message.setAttribute("role", "alert");
  message.textContent =
    "Something went wrong while loading. Try refreshing the page.";
  document.getElementById("app")!.appendChild(message);
});
