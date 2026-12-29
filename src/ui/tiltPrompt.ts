import "./tiltPrompt.css";

const HTML = `
  <h2></h2>
  <p></p>
  <button type="button" data-action="yes">Turn on tilt</button>
  <button type="button" data-action="no"></button>`;

const PROBLEMS = {
  denied:
    "Your browser didn't allow it. To be asked again, you may need to close the browser and come back.",
  missing: "This device isn't saying which way it's being tipped.",
};

/** Asks before the browser does, as it only listens to taps on a button */
export class TiltPrompt {
  private readonly root = document.createElement("section");

  constructor(
    parent: Element,
    private readonly turnOn: () => void,
  ) {
    this.root.className = "tilt-prompt";
    this.root.hidden = true;
    this.root.ariaLive = "polite";
    this.root.innerHTML = HTML;
    parent.append(this.root);
    this.button("yes").addEventListener("click", () => {
      this.hide();
      this.turnOn();
    });
    this.button("no").addEventListener("click", () => this.hide());
  }

  ask() {
    this.show(
      "Tip your phone to slide everyone about?",
      "Your browser will ask if that's okay. It's only used for the slope, and never leaves your phone.",
      true,
    );
  }

  explain(problem: keyof typeof PROBLEMS) {
    this.show("Tilt isn't working", PROBLEMS[problem], false);
  }

  hide() {
    this.root.hidden = true;
  }

  private show(heading: string, message: string, isQuestion: boolean) {
    this.root.querySelector("h2")!.textContent = heading;
    this.root.querySelector("p")!.textContent = message;
    this.button("yes").hidden = !isQuestion;
    this.button("no").textContent = isQuestion ? "Not now" : "Okay";
    this.root.hidden = false;
  }

  private button(name: string) {
    return this.root.querySelector<HTMLButtonElement>(
      `[data-action="${name}"]`,
    )!;
  }
}
