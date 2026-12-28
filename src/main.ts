import { Application, isMobile, Point, Rectangle, Renderer } from "pixi.js";
import { updateWorld, World } from "./physics/simulation";
import { UIButton } from "./types/ui/components/buttons";
import { UIColors } from "./types/ui/colors";
import { addGameObjects as loadGameObjects } from "./game/objects";
import { initAssets } from "./utils/assets";

const ENEMY_FLOAT_SPEED = 2.7;

const IMPULSE_POWER_DESKTOP = 4.6;
const IMPULSE_POWER_MOBILE = 4.4;

const SPRITE_WIDTH_DESKTOP = 100;
const SPRITE_WIDTH_MOBILE = 90;

const SPRITE_RADIUS_DESKTOP = 50;
const SPRITE_RADIUS_MOBILE = 45;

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

  // Sprite adjustments for Mobile
  const spriteSize = isMobile.phone
    ? SPRITE_WIDTH_MOBILE
    : SPRITE_WIDTH_DESKTOP;
  const spriteRadius = isMobile.phone
    ? SPRITE_RADIUS_MOBILE
    : SPRITE_RADIUS_DESKTOP;
  const impulsePower = isMobile.phone
    ? IMPULSE_POWER_MOBILE
    : IMPULSE_POWER_DESKTOP;

  // Add game objects (character sprites, mouse point etc.)
  const { hero, enemy, mousePoint } = await loadGameObjects(
    app,
    spriteSize,
    spriteRadius,
    BUTTON_AREA,
  );

  // assets loaded, show stage
  app.stage.visible = true;

  // event handlers
  addEventHandlers(app, mousePoint);

  // random initial path for enemy
  const enemyStartingAngle = Math.random() * Math.PI * 2;
  enemy.velocity.set(
    Math.cos(enemyStartingAngle) * ENEMY_FLOAT_SPEED,
    Math.sin(enemyStartingAngle) * ENEMY_FLOAT_SPEED,
  );

  const world: World = {
    hero,
    enemy,
    mousePoint,
    screen: app.screen,
    impulsePower,
    hasCollided: false,
  };
  app.ticker.add((ticker) => updateWorld(world, ticker.deltaTime));
}

startGame().catch((error) => {
  console.error("Failed to start", error);

  const message = document.createElement("p");
  message.setAttribute("role", "alert");
  message.textContent =
    "Something went wrong while loading. Try refreshing the page.";
  document.getElementById("app")!.appendChild(message);
});

function addEventHandlers(app: Application<Renderer>, mousePoint: Point) {
  // Disable default context menu
  app.canvas.addEventListener("contextmenu", (e) => {
    e.preventDefault();
  });

  // follow mouse, finger or pen
  app.stage.on("pointermove", (e) => {
    mousePoint.x = e.global.x;
    mousePoint.y = e.global.y;
  });
}
