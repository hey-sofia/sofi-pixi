import { CHARACTERS, COLOURS } from "../game/looks";
import type { Attachment } from "../input/heroControls";
import { MAX_SPRITES } from "../sim/world";
import type { CharacterId } from "../sim/world";

type Actions = {
  add: (look: { character: CharacterId; tint: number }) => void;
  remove: () => void;
  toggleHero: () => void;
  play: () => void;
};

const hex = (tint: number) => `#${tint.toString(16).padStart(6, "0")}`;

const characterOptions = Object.values(CHARACTERS).map(
  ({ id, name }) => `
    <label class="menu-choice">
      <input type="radio" name="character" value="${id}" />
      <span>${name}</span>
    </label>`,
);

const colourOptions = COLOURS.map(
  ({ name, tint }) => `
    <label class="menu-colour">
      <input type="radio" name="colour" value="${tint}" aria-label="${name}"
        style="--colour: ${hex(tint)}" />
    </label>`,
);

const PLAY_LABELS = {
  ready: "Play Everybody Warm",
  loading: "Loading...",
  failed: "Couldn't load. Try again?",
};

const HTML = `
  <form id="menu-panel" class="menu-panel" hidden>
    <button type="button" data-action="play">${PLAY_LABELS.ready}</button>
    <fieldset>
      <legend>Character</legend>
      ${characterOptions.join("")}
    </fieldset>
    <fieldset>
      <legend>Colour</legend>
      ${colourOptions.join("")}
    </fieldset>
    <div class="menu-row">
      <button type="button" data-action="remove">Remove</button>
      <button type="submit" data-action="add">Add</button>
    </div>
    <output class="menu-count"></output>
    <button type="button" data-action="hero"></button>
    <details class="menu-keys">
      <summary>Keyboard shortcuts</summary>
      <dl>
        <dt>Arrows / WASD</dt><dd>Move</dd>
        <dt>Space</dt><dd>Shockwave</dd>
        <dt>X</dt><dd>Shuffle</dd>
        <dt>+ / -</dt><dd>Add / remove</dd>
        <dt>F</dt><dd>Free / grab hero</dd>
        <dt>M</dt><dd>Menu</dd>
      </dl>
    </details>
  </form>
  <button type="button" class="menu-toggle" aria-expanded="false"
    aria-controls="menu-panel">Menu</button>`;

/** Panel for adding, removing and customising sprites */
export class Menu {
  private readonly root = document.createElement("div");
  private readonly panel: HTMLFormElement;
  private readonly toggleButton: HTMLButtonElement;
  private count = -1;

  constructor(
    parent: Element,
    private readonly actions: Actions,
  ) {
    this.root.className = "menu";
    this.root.innerHTML = HTML;
    parent.append(this.root);
    this.panel = this.find("form");
    this.toggleButton = this.find(".menu-toggle");

    this.choose("character", "lilFella");
    this.choose("colour", `${CHARACTERS.lilFella.tint}`);
    this.showAttachment("attached");

    this.toggleButton.addEventListener("click", () => this.toggle());
    this.action("remove").addEventListener("click", actions.remove);
    this.action("hero").addEventListener("click", actions.toggleHero);
    this.action("play").addEventListener("click", actions.play);
    this.panel.addEventListener("submit", (e) => {
      e.preventDefault();
      this.add();
    });
    // each character starts off in its own colour
    this.panel.addEventListener("change", ({ target }) => {
      const { name, value } = target as HTMLInputElement;
      if (name !== "character") return;
      this.choose("colour", `${CHARACTERS[value as CharacterId].tint}`);
    });
    // otherwise Space would press a clicked button again, instead of being a
    // shortcut. Clicks made with the keyboard have no detail.
    this.root.addEventListener("click", ({ detail, target }) => {
      if (detail > 0) (target as Element).closest("button")?.blur();
    });
    this.root.addEventListener("keydown", ({ key }) => {
      if (key === "Escape" && !this.panel.hidden) this.toggle();
    });
  }

  /** Adds a sprite with the chosen look */
  add() {
    const chosen = new FormData(this.panel);
    this.actions.add({
      character: chosen.get("character") as CharacterId,
      tint: Number(chosen.get("colour")),
    });
  }

  /** `failed` if the game couldn't be loaded */
  showGame(state: "ready" | "loading" | "failed") {
    const button = this.action("play");
    button.ariaDisabled = `${state === "loading"}`;
    button.textContent = PLAY_LABELS[state];
  }

  close() {
    if (!this.panel.hidden) this.toggle();
  }

  toggle() {
    const hadFocus = this.panel.contains(document.activeElement);
    this.panel.hidden = !this.panel.hidden;
    this.toggleButton.ariaExpanded = `${!this.panel.hidden}`;
    this.toggleButton.textContent = this.panel.hidden ? "Menu" : "Close";
    if (hadFocus) this.toggleButton.focus();
  }

  showCount(count: number) {
    if (count === this.count) return;
    this.count = count;
    this.find("output").textContent = `${count} of ${MAX_SPRITES} sprites`;
    // unlike `disabled`, this doesn't take the focus away
    this.action("add").ariaDisabled = `${count >= MAX_SPRITES}`;
    this.action("remove").ariaDisabled = `${count <= 1}`;
  }

  showAttachment(attachment: Attachment) {
    this.action("hero").textContent =
      attachment === "free" ? "Grab hero" : "Let go of hero";
  }

  private choose(name: string, value: string) {
    this.find<HTMLInputElement>(
      `input[name="${name}"][value="${value}"]`,
    ).checked = true;
  }

  private action(name: string) {
    return this.find<HTMLButtonElement>(`[data-action="${name}"]`);
  }

  private find<T extends Element>(selector: string) {
    return this.root.querySelector<T>(selector)!;
  }
}
