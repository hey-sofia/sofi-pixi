import { Application, isMobile, Rectangle } from "pixi.js";
import { DEFAULT_SPRITES, newGame } from "./game/newGame";
import { roomySpot } from "./game/roomySpot";
import { addHeroControls } from "./input/heroControls";
import { addKeyboard } from "./input/keyboard";
import { LocalSession } from "./session/localSession";
import { UIButton } from "./types/ui/components/buttons";
import { UIColors } from "./types/ui/colors";
import { Hints } from "./ui/hints";
import { Menu } from "./ui/menu";
import { initAssets, loadTextures } from "./utils/assets";
import { BodySprites } from "./view/bodySprites";
import { fitWorld } from "./view/fitWorld";

const SHOCKWAVE_BUTTON = new Rectangle(20, 20, 140, 50);
const SHUFFLE_BUTTON = new Rectangle(170, 20, 110, 50);
/** The space that both buttons take up */
const BUTTON_AREA = SHOCKWAVE_BUTTON.clone().enlarge(SHUFFLE_BUTTON);

/** How fast the keyboard moves the hero, in world units per second */
const KEYBOARD_SPEED = 900;

const randomAngle = () => Math.random() * Math.PI * 2;

function addButton(
  app: Application,
  { x, y, width, height }: Rectangle,
  labelText: string,
  onPress: () => void,
) {
  const button = new UIButton(
    {
      labelText,
      onPress,
      layout: {
        backgroundColor: UIColors.LILAC_FILL,
        borderRadius: 20,
        width,
        height,
        alignContent: "center",
      },
    },
    app.ticker,
  );
  button.position.set(x, y);
  app.stage.addChild(button);
}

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
  document.getElementById("pixi-container")!.appendChild(app.canvas);
  app.stage.eventMode = "static";
  app.stage.cursor = "auto";
  app.stage.hitArea = app.screen;

  // keep stage invisible until assets have finished loading
  app.stage.visible = false;

  // load assets
  await initAssets();

  const textures = await loadTextures();
  // touch devices can't right-click, so they don't need the hints
  const hints = isMobile.any ? null : await Hints.create(app, BUTTON_AREA);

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

  const shockwave = () => session.send({ type: "shockwave", id: hero.id });
  const shuffle = () => session.send({ type: "shuffle", angle: randomAngle() });
  addButton(app, SHOCKWAVE_BUTTON, "Shockwave", shockwave);
  addButton(app, SHUFFLE_BUTTON, "Shuffle", shuffle);

  const sprites = new BodySprites(app.stage, textures);
  sprites.draw(world, fit.scale);
  const heroSprite = sprites.get(hero.id)!;
  // in front of the hero, but behind everything else
  if (hints) {
    app.stage.addChildAt(hints, app.stage.getChildIndex(heroSprite) + 1);
  }

  const heroControls = addHeroControls({
    stage: app.stage,
    screen: app.screen,
    heroSprite,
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
  });

  const removeNewest = () => {
    const newest = world.bodies.filter(({ role }) => role === "enemy").pop();
    if (newest) session.send({ type: "remove", id: newest.id });
  };
  const menu = new Menu(document.getElementById("app")!, {
    add: (look) =>
      session.send({
        type: "spawn",
        ...look,
        at: roomySpot(world, Math.random),
        angle: randomAngle(),
      }),
    remove: removeNewest,
    toggleHero: heroControls.toggle,
  });
  const heldDirection = addKeyboard({
    " ": shockwave,
    x: shuffle,
    "+": () => menu.add(),
    // the same key as + on most keyboards, without needing shift
    "=": () => menu.add(),
    "-": removeNewest,
    f: heroControls.toggle,
    m: () => menu.toggle(),
  });

  app.renderer.on("resize", () => {
    fit = fitWorld(app.screen);
    session.send({ type: "resize", width: fit.width, height: fit.height });
    heroControls.refollow();
  });
  app.canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  app.ticker.add(({ deltaMS }) => {
    const direction = heldDirection();
    if (direction) {
      const distance = (KEYBOARD_SPEED * fit.scale * deltaMS) / 1000;
      heroControls.nudge(direction.x * distance, direction.y * distance);
    }

    const seconds = deltaMS / 1000;
    const { world: current } = session.advance(seconds);
    sprites.draw(current, fit.scale, seconds);
    menu.showCount(current.bodies.length);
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
