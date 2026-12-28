import { Application, isMobile, Rectangle } from "pixi.js";
import { DEFAULT_SPRITES, newGame } from "./game/newGame";
import { addHeroControls } from "./input/heroControls";
import { LocalSession } from "./session/localSession";
import { UIButton } from "./types/ui/components/buttons";
import { UIColors } from "./types/ui/colors";
import { Hints } from "./ui/hints";
import { initAssets, loadTextures } from "./utils/assets";
import { createBodySprite, placeBodySprite } from "./view/bodySprite";
import { fitWorld } from "./view/fitWorld";

const X_PADDING = 20;
const Y_PADDING = 20;

const BUTTON_AREA = new Rectangle(X_PADDING, Y_PADDING, 220, 50);

async function startGame() {
  // initialise PixiJS
  const app = new Application();
  await app.init({ backgroundAlpha: 0, resizeTo: window });
  document.getElementById("pixi-container")!.appendChild(app.canvas);
  app.stage.eventMode = "static";
  app.stage.cursor = "auto";
  app.stage.hitArea = app.screen;

  // keep stage invisible until assets have finished loading
  app.stage.visible = false;

  // load assets
  await initAssets();

  // WIP
  const buttonActionText = isMobile.any ? "Tap on" : "Hover over";
  const button = new UIButton(
    {
      labelText: `${buttonActionText} me 🥴`,
      layout: {
        backgroundColor: UIColors.LILAC_FILL,
        borderRadius: 20,
        width: BUTTON_AREA.width,
        height: BUTTON_AREA.height,
        alignContent: "center",
      },
    },
    app.ticker,
  );
  button.position.set(BUTTON_AREA.x, BUTTON_AREA.y);

  app.stage.addChild(button);

  const textures = await loadTextures();
  // touch devices can't right-click, so they don't need the hints
  const hints = isMobile.any ? null : await Hints.create(app, BUTTON_AREA);

  let fit = fitWorld(app.screen);
  // e.g. ?sprites=50, to try out a full screen
  const sprites = new URLSearchParams(location.search).get("sprites");
  const world = newGame({
    width: fit.width,
    height: fit.height,
    sprites: Number(sprites ?? DEFAULT_SPRITES),
    random: Math.random,
  });
  const session = new LocalSession(world);

  const bodySprites = new Map(
    world.bodies.map((body) => [body.id, createBodySprite(body, textures)]),
  );
  app.stage.addChild(...bodySprites.values());

  const hero = world.bodies.find(({ role }) => role === "hero")!;
  const heroSprite = bodySprites.get(hero.id)!;
  // in front of the hero, but behind everything else
  if (hints) {
    app.stage.addChildAt(hints, app.stage.getChildIndex(heroSprite) + 1);
  }

  const refollow = addHeroControls({
    stage: app.stage,
    heroSprite,
    heroId: hero.id,
    start: { x: hero.x * fit.scale, y: hero.y * fit.scale },
    // the pointer can be left off screen when the window shrinks
    toWorld: ({ x, y }) => ({
      x: Math.min(x / fit.scale, fit.width),
      y: Math.min(y / fit.scale, fit.height),
    }),
    send: (command) => session.send(command),
    onAttachmentChange: (attachment) => hints?.show(attachment),
  });
  app.renderer.on("resize", () => {
    fit = fitWorld(app.screen);
    session.send({ type: "resize", width: fit.width, height: fit.height });
    refollow();
  });
  app.canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  app.ticker.add(({ deltaMS }) => {
    const { world: current } = session.advance(deltaMS / 1000);
    for (const body of current.bodies) {
      const sprite = bodySprites.get(body.id);
      if (sprite) placeBodySprite(sprite, body, fit.scale);
    }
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
