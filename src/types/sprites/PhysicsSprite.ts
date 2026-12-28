import { Circle, isMobile, Point, Rectangle, Sprite, Texture } from "pixi.js";

export type SpriteShape = "circle" | "rectangle";

export type PhysicsSpriteOptions = {
  texture: Texture;
  shapeType: SpriteShape;
  radius: number;
  mass: number;
  point?: Point;
  attachedToMouse?: boolean;
};

const CLICKS_UNTIL_MOUSE_RELEASE_THRESHOLD = 2;

/**
 * Sprite with physical properties like velocity, mass, radius, and shape
 */
export class PhysicsSprite extends Sprite {
  shapeType: SpriteShape = "circle";
  radius: number;
  mass: number = 1;

  velocity: Point = new Point(0);

  attachedToMouse: boolean = false;
  private clicksToFreeMouse = 0;

  constructor(o: PhysicsSpriteOptions) {
    super();

    this.eventMode = "static";
    this.cursor = "none";
    this.texture = o.texture;

    // starting position
    if (o.point) {
      const x = o.point.x;
      const y = o.point.y;
      this.position.set(x, y);
    } else {
      this.position.set(0);
    }

    this.anchor.set(0.5);

    // physical properties
    this.shapeType = o.shapeType;
    this.radius = o.radius;
    const diameter = o.radius * 2;
    this.width = this.height = diameter;
    this.mass = o.mass;

    this.attachedToMouse = o.attachedToMouse ?? false;

    // TODO: Look into how this should be handled on mobile
    if (!isMobile.phone) {
      this.on("rightdown", this.handleRightClick);
    }
  }

  getShape() {
    switch (this.shapeType) {
      case "circle":
        return new Circle(this.x, this.y, this.radius);
      case "rectangle":
        return new Rectangle(this.x, this.y, this.width, this.height);
    }
  }

  /**
   * Keeps the sprite on screen, sending it back inwards from any wall it hits.
   * @returns whether a wall was hit
   */
  bounceOffWalls(screen: Rectangle) {
    const { radius, velocity } = this;
    const right = screen.width - radius;
    const bottom = screen.height - radius;
    let hit = false;

    if (this.x < radius) {
      this.x = radius;
      velocity.x = Math.abs(velocity.x);
      hit = true;
    } else if (this.x > right) {
      this.x = Math.max(right, radius);
      velocity.x = -Math.abs(velocity.x);
      hit = true;
    }

    if (this.y < radius) {
      this.y = radius;
      velocity.y = Math.abs(velocity.y);
      hit = true;
    } else if (this.y > bottom) {
      this.y = Math.max(bottom, radius);
      velocity.y = -Math.abs(velocity.y);
      hit = true;
    }

    return hit;
  }

  getClicksLeftBeforeMouseFreed() {
    return this.attachedToMouse
      ? CLICKS_UNTIL_MOUSE_RELEASE_THRESHOLD - this.clicksToFreeMouse
      : 0;
  }

  private handleRightClick() {
    if (this.attachedToMouse) {
      // up clicks counter
      this.clicksToFreeMouse += 1;

      // if threshold met #FreeMouse!
      if (this.clicksToFreeMouse >= CLICKS_UNTIL_MOUSE_RELEASE_THRESHOLD) {
        this.attachedToMouse = false;
        this.clicksToFreeMouse = 0;
        return;
      }
      // Otherwise ensure mouse is attached
    } else {
      this.attachedToMouse = true;
    }
  }
}
