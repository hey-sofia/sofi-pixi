import {
  Application,
  Renderer,
  Point,
  Rectangle,
  Text,
  isMobile,
  BitmapText,
} from "pixi.js";
import { PhysicsSprite } from "../types/sprites/PhysicsSprite";
import { infoText } from "../types/ui/text/info";
import { loadTextures } from "../utils/assets";

const X_PADDING = 20;
const Y_PADDING = 0;
const HINT_GAP = 10;

export async function addGameObjects(
  app: Application<Renderer>,
  spriteSize: number,
  spriteRadius: number,
  buttonArea: Rectangle,
) {
  const { logo, lilFella } = await loadTextures();
  // Mouse xy will dictate hero's xy, so initialise in sort-of middle
  const initMouseX = app.screen.width / 2 + spriteSize;
  const initMouseY = spriteSize;
  const mousePoint = new Point(initMouseX, initMouseY);

  const hero = new PhysicsSprite({
    texture: logo,
    shapeType: "circle",
    radius: spriteRadius,
    mass: 1,
    point: mousePoint,
    attachedToMouse: true,
  });

  app.stage.addChild(hero);

  if (!isMobile.any) {
    const { initialMouseInfoText, mouseInfo2Text, mouseReleasedText } =
      await addMouseInfoText(app, buttonArea);

    app.renderer.on("resize", () => {
      [initialMouseInfoText, mouseInfo2Text, mouseReleasedText].forEach((t) =>
        setMouseInfoPosition(t, app.screen, buttonArea),
      );
    });

    // same event the hero uses to attach/detach, so the two can't disagree
    hero.on("rightdown", () => {
      const clicksLeftBeforeRelease = hero.getClicksLeftBeforeMouseFreed();

      if (clicksLeftBeforeRelease > 1) {
        mouseInfo2Text.visible = false;
        mouseReleasedText.visible = false;

        setMouseInfoPosition(initialMouseInfoText, app.screen, buttonArea);
        initialMouseInfoText.visible = true;
      } else if (clicksLeftBeforeRelease === 1) {
        initialMouseInfoText.visible = false;
        mouseReleasedText.visible = false;

        setMouseInfoPosition(mouseInfo2Text, app.screen, buttonArea);
        mouseInfo2Text.visible = true;
      } else {
        initialMouseInfoText.visible = false;
        mouseInfo2Text.visible = false;

        setMouseInfoPosition(mouseReleasedText, app.screen, buttonArea);
        mouseReleasedText.visible = true;
      }
    });
  }

  // Add 'enemy' sprite
  const enemyStartingPoint = new Point(
    app.screen.width - spriteSize,
    // keep clear of the top wall on short screens
    Math.max((app.screen.height - spriteSize * 3) / 2, spriteRadius),
  );
  const enemy = new PhysicsSprite({
    texture: lilFella,
    shapeType: "circle",
    radius: spriteRadius,
    mass: 3,
    point: enemyStartingPoint,
  });
  app.stage.addChild(enemy);

  return { hero, enemy, mousePoint };
}

async function addMouseInfoText(
  app: Application<Renderer>,
  buttonArea: Rectangle,
) {
  // Starting mouse info - initally visible
  const startingMouseInfoText = await infoText(
    "To free mouse, right-click twice",
    true,
  );
  setMouseInfoPosition(startingMouseInfoText, app.screen, buttonArea);

  // Subsequent mouse info text, not visible until respective conditions met
  const rightClickAgainText = await infoText("Right-click again");
  const mouseFreedText = await infoText(
    "Mouse freed! Right-click on logo to re-attach",
  );

  app.stage.addChild(
    startingMouseInfoText,
    rightClickAgainText,
    mouseFreedText,
  );

  return {
    initialMouseInfoText: startingMouseInfoText,
    mouseInfo2Text: rightClickAgainText,
    mouseReleasedText: mouseFreedText,
  };
}

/** Places text in the top right, or below the button if they'd overlap */
export function setMouseInfoPosition(
  t: Text | BitmapText,
  screen: Rectangle,
  buttonArea: Rectangle,
) {
  const x = screen.width - t.width - X_PADDING;
  const overlapsButton = x < buttonArea.right + X_PADDING;
  t.position.set(
    x,
    overlapsButton ? buttonArea.bottom + HINT_GAP : t.height + Y_PADDING,
  );
}
