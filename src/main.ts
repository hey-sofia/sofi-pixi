import { Application, Container, isMobile } from "pixi.js";
import { newCampfire, next, updateCampfire } from "./game/campfire";
import type { CampfireGame } from "./game/campfire";
import type { Look } from "./game/looks";
import { DEFAULT_SPRITES, newGame } from "./game/newGame";
import {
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
import { addHeroControls } from "./input/heroControls";
import { addKeyboard } from "./input/keyboard";
import { LocalSession } from "./session/localSession";
import { RADIUS } from "./sim/commands";
import type { Body, CharacterId } from "./sim/world";
import { loadFontFamily } from "./types/ui/text/info";
import { CampfireHud } from "./ui/campfireHud";
import { Hints } from "./ui/hints";
import { Menu } from "./ui/menu";
import { initAssets, loadSceneTextures, loadTextures } from "./utils/assets";
import { BodySprites } from "./view/bodySprites";
import { CampfireView } from "./view/campfireView";
import { fitWorld } from "./view/fitWorld";
import { PlacesView } from "./view/placesView";

/** How fast the keyboard moves the hero, in world units per second */
const KEYBOARD_SPEED = 900;
/** How long the ice takes to cover the sandbox before a game */
const FREEZE_SECONDS = 0.5;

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
  const world = newGame({
    width: fit.width,
    height: fit.height,
    sprites: Number(asked ?? DEFAULT_SPRITES),
    random: Math.random,
  });
  const session = new LocalSession(world);
  const hero = world.bodies.find(({ role }) => role === "hero")!;
  const places = newPlaces();

  const campfireView = new CampfireView(scenery);
  const placesView = new PlacesView(scenery, textures, fontFamily);
  const characters = new Container();
  app.stage.addChild(campfireView, placesView);
  if (hints) app.stage.addChild(hints);
  app.stage.addChild(characters, placesView.labels);
  const sprites = new BodySprites(characters, textures);
  sprites.draw(world, fit.scale);

  /** The game being played, if it isn't the sandbox */
  let game: CampfireGame | null = null;
  /** How far the ice has spread over the sandbox, on the way into a game */
  let freeze = 0;
  const inSandbox = (action: () => void) => () => {
    if (!game && freeze === 0) action();
  };

  const heroControls = addHeroControls({
    stage: app.stage,
    screen: app.screen,
    heroSprite: sprites.get(hero.id)!,
    heroId: hero.id,
    heroPosition: () => ({ x: hero.x * fit.scale, y: hero.y * fit.scale }),
    // the pointer can be left off screen when the window shrinks
    toWorld: ({ x, y }) => ({
      x: Math.min(x / fit.scale, fit.width),
      y: Math.min(y / fit.scale, fit.height),
    }),
    send: (command) => session.send(command),
    onAttachmentChange: (attachment) => {
      hints?.show(attachment);
      menu.showAttachment(attachment);
    },
    canFree: () => !game,
  });

  const friends = () => world.bodies.filter(({ role }) => role === "enemy");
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
    const { y, height } = picnicArea(world, 1);
    const { x } = choicesOn("add", world).find(({ id }) => id === character)!;
    session.send({
      type: "spawn",
      ...lookOf(places, character),
      at: { x, y: y - height / 2 - RADIUS - 5 },
      angle: -Math.PI / 2 + (Math.random() - 0.5) * 1.2,
    });
  };

  const actions: Record<Action, () => void> = {
    lilFella: () => addFromPicnic("lilFella"),
    logo: () => addFromPicnic("logo"),
    shockwave,
    shuffle,
    letGo: () => heroControls.free(),
    newest: sendNewest,
    everyone: sendEveryone,
    play: () => {
      freeze = Number.MIN_VALUE;
      page.classList.add("freezing");
    },
  };

  const menu = new Menu(page, {
    add,
    shockwave,
    shuffle,
    toggleHero: heroControls.toggle,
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
      delete world.slush;
      world.bodies = [hero, ...sandboxFriends];
      hud.hide();
      showMode();
    },
  });

  function showMode() {
    page.classList.toggle("playing", game !== null);
    page.classList.remove("freezing");
    if (hints) hints.visible = !game;
    campfireView.visible = game !== null;
    placesView.visible = placesView.labels.visible = !game;
  }

  function play() {
    freeze = 0;
    closePlaces(places);
    delete world.solids;
    sandboxFriends = friends();
    game = newCampfire(world, Math.random);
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

  function updateSandbox(seconds: number) {
    if (freeze > 0) {
      freeze = still.matches ? 1 : freeze + seconds / FREEZE_SECONDS;
      if (freeze >= 1) play();
      return;
    }
    const visitor = {
      hero: heroControls.isFree() ? null : hero,
      steering: heroControls.isSteering(),
    };
    const action = updatePlaces(places, world, visitor, seconds);
    world.solids = solidPlaces(places, world);
    if (action) actions[action]();
    menu.showCount(world.bodies.length);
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
    if (game?.phase !== "ready") session.advance(seconds);

    // out of the way of what's underneath
    const small =
      !game && !heroControls.isFree() && onPicnic(places, world, hero);
    heroSize += ((small ? 0.6 : 1) - heroSize) * Math.min(seconds * 14, 1);
    if (game) {
      updateCampfire(world, game, seconds);
      hud.show(game);
      campfireView.draw(world.slush!, fit.scale, seconds);
    } else {
      placesView.draw({
        places,
        world,
        hero,
        scale: fit.scale,
        freeze,
        heroFree: heroControls.isFree(),
        seconds,
      });
    }
    sprites.draw(world, fit.scale, {
      seconds,
      warmths: game?.fellas,
      worried: worried(),
      heroSize,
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
