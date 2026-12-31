import { CHARACTERS, COLOURS } from "../game/looks";
import type { Look } from "../game/looks";
import type { Attachment } from "../input/heroControls";
import { MAX_SPRITES } from "../sim/world";
import type { CharacterId } from "../sim/world";

type Actions = {
  add: (look: Look) => void;
  shockwave: () => void;
  shuffle: () => void;
  toggleHero: () => void;
  /** Only on something that can be tipped */
  toggleTilt?: () => void;
  sendNewest: () => void;
  sendEveryone: () => void;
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

const HTML = `
  <form class="menu-panel" aria-label="Menu" tabindex="-1">
    <button type="button" data-action="play">Play Friendly Fire</button>
    <a class="menu-link" href="/pulling-faces/">Play Pulling faces</a>
    <fieldset>
      <legend>Character</legend>
      ${characterOptions.join("")}
    </fieldset>
    <fieldset>
      <legend>Colour</legend>
      ${colourOptions.join("")}
    </fieldset>
    <button type="submit" data-action="add">Add</button>
    <div class="menu-row">
      <button type="button" data-action="shockwave">Shockwave</button>
      <button type="button" data-action="shuffle">Shuffle</button>
    </div>
    <button type="button" data-action="tilt" hidden></button>
    <button type="button" data-action="hero"></button>
    <button type="button" data-action="newest">Send newest home</button>
    <button type="button" data-action="everyone">Send everyone home</button>
    <output class="menu-count"></output>
    <details class="menu-keys">
      <summary>Keyboard shortcuts</summary>
      <dl>
        <dt>Arrows / WASD</dt><dd>Move</dd>
        <dt>Space</dt><dd>Shockwave</dd>
        <dt>X</dt><dd>Shuffle</dd>
        <dt>+ / -</dt><dd>Add / remove</dd>
        <dt>F</dt><dd>Let go / pick up</dd>
        <dt>M</dt><dd>This menu</dd>
      </dl>
    </details>
  </form>`;

/**
 * Everything that can be done at the picnic and the campfire, for anyone using
 * a screen reader or the Tab key. It only shows up while it's being used.
 */
export class Menu {
  private readonly root = document.createElement("div");
  private readonly panel: HTMLFormElement;
  private count = -1;

  constructor(
    parent: Element,
    private readonly actions: Actions,
  ) {
    this.root.className = "menu";
    this.root.innerHTML = HTML;
    parent.append(this.root);
    this.panel = this.find("form");

    this.choose("character", "lilFella");
    this.choose("colour", `${CHARACTERS.lilFella.tint}`);
    this.showAttachment("attached");
    this.showTilt(false);

    const onClick = (name: string, action: () => void) =>
      this.action(name).addEventListener("click", action);
    onClick("play", () => {
      this.close();
      actions.play();
    });
    onClick("shockwave", actions.shockwave);
    onClick("shuffle", actions.shuffle);
    if (actions.toggleTilt) {
      this.action("tilt").hidden = false;
      onClick("tilt", actions.toggleTilt);
    }
    onClick("hero", actions.toggleHero);
    onClick("newest", actions.sendNewest);
    onClick("everyone", actions.sendEveryone);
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
    this.root.addEventListener("keydown", ({ key }) => {
      if (key === "Escape") this.close();
    });
  }

  toggle() {
    if (this.root.contains(document.activeElement)) this.close();
    else this.action("play").focus();
  }

  showCount(count: number) {
    if (count === this.count) return;
    this.count = count;
    this.find("output").textContent = `${count} of ${MAX_SPRITES} sprites`;
    // unlike `disabled`, this doesn't take the focus away
    this.action("add").ariaDisabled = `${count >= MAX_SPRITES}`;
    this.action("newest").ariaDisabled = `${count <= 1}`;
    this.action("everyone").ariaDisabled = `${count <= 1}`;
  }

  showAttachment(attachment: Attachment) {
    this.action("hero").textContent =
      attachment === "free" ? "Pick up the dog" : "Let go of the dog";
  }

  showTilt(isOn: boolean) {
    this.action("tilt").textContent = isOn ? "Turn off tilt" : "Turn on tilt";
  }

  /** Adds a sprite with the chosen look */
  private add() {
    const chosen = new FormData(this.panel);
    this.actions.add({
      character: chosen.get("character") as CharacterId,
      tint: Number(chosen.get("colour")),
    });
  }

  private close() {
    (document.activeElement as HTMLElement | null)?.blur();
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
