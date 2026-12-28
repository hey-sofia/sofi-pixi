import { countRosy, HOLD, LEVELS } from "../game/campfire";
import type { CampfireGame } from "../game/campfire";
import "./campfire.css";

type Actions = { next: () => void; leave: () => void };

const HTML = `
  <button type="button" data-action="leave">Leave game</button>
  <output></output>
  <section class="campfire-panel" aria-live="polite">
    <h2></h2>
    <p></p>
    <button type="button" data-action="next"></button>
  </section>`;

function duration(seconds: number) {
  const whole = Math.round(seconds);
  const minutes = Math.floor(whole / 60);
  return minutes > 0 ? `${minutes}m ${whole % 60}s` : `${whole}s`;
}

function status(game: CampfireGame) {
  if (game.phase === "playing" && game.held > 0) {
    return `Hold it... ${Math.max(Math.ceil(HOLD - game.held), 1)}`;
  }
  return `${countRosy(game)} of ${game.fellas.size} rosy`;
}

function nextUp(level: number) {
  const { fellas, radius } = LEVELS[level + 1];
  const bigger = radius > LEVELS[level].radius ? ", and a bigger fire" : "";
  return `Next up: ${fellas} fellas${bigger}.`;
}

/** The heading, message and button to show between levels */
function panel({ phase, level, seconds, total }: CampfireGame) {
  switch (phase) {
    case "ready":
      return [
        "Friendly Fire",
        `The lil fellas are freezing! Knock your friends over to the campfire, and keep everyone there for ${HOLD} seconds.`,
        "Start",
      ];
    case "cleared":
      return [
        `Everybody warm in ${duration(seconds)}!`,
        nextUp(level),
        "Next round",
      ];
    case "finished":
      return [
        "Everybody's warm!",
        `You got through all ${LEVELS.length} rounds in ${duration(total)}.`,
        "Play again",
      ];
    case "playing":
      return null;
  }
}

/** Shows how a game is going, and the buttons to move through it */
export class CampfireHud {
  private readonly root = document.createElement("div");
  private readonly status: HTMLOutputElement;
  private readonly panel: HTMLElement;
  private readonly nextButton: HTMLButtonElement;
  private phase?: CampfireGame["phase"];

  constructor(parent: Element, { next, leave }: Actions) {
    this.root.className = "campfire";
    this.root.hidden = true;
    this.root.innerHTML = HTML;
    parent.append(this.root);
    this.status = this.root.querySelector("output")!;
    this.panel = this.root.querySelector("section")!;
    this.nextButton = this.root.querySelector('[data-action="next"]')!;
    this.nextButton.addEventListener("click", next);
    this.root
      .querySelector('[data-action="leave"]')!
      .addEventListener("click", leave);
  }

  show(game: CampfireGame) {
    this.root.hidden = false;
    const text = status(game);
    if (this.status.textContent !== text) this.status.textContent = text;

    if (game.phase === this.phase) return;
    this.phase = game.phase;
    const content = panel(game);
    this.panel.hidden = !content;
    if (!content) return;
    const [heading, message, button] = content;
    this.panel.querySelector("h2")!.textContent = heading;
    this.panel.querySelector("p")!.textContent = message;
    this.nextButton.textContent = button;
    this.nextButton.focus();
  }

  hide() {
    this.root.hidden = true;
    this.phase = undefined;
  }
}
