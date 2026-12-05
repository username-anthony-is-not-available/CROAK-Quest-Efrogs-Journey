import chai from "chai";
import { resolveMenuShortcut, KEYBOARD_SHORTCUTS } from "../src/game/keyboardShortcuts.ts";

const { expect } = chai;

describe("Keyboard navigation for game controls (#48)", function () {
    describe("resolveMenuShortcut", function () {
        it("Enter in the bet amount field plays when the Play button is enabled", function () {
            expect(
                resolveMenuShortcut(
                    { key: "Enter" },
                    "bet-input",
                    { canPlay: true, hasToast: false }
                )
            ).to.equal("play");
        });

        it("Enter in the bet amount field does nothing when the Play button is disabled", function () {
            // The wallet may be disconnected, a game may be running, or a
            // transaction may be pending: a stray Enter must never bet.
            expect(
                resolveMenuShortcut(
                    { key: "Enter" },
                    "bet-input",
                    { canPlay: false, hasToast: false }
                )
            ).to.equal(null);
        });

        it("ignores modified keys so typing and browser shortcuts keep working", function () {
            expect(
                resolveMenuShortcut(
                    { key: "Enter", ctrlKey: true },
                    "bet-input",
                    { canPlay: true, hasToast: false }
                )
            ).to.equal(null);
            expect(
                resolveMenuShortcut(
                    { key: "Enter", metaKey: true },
                    "bet-input",
                    { canPlay: true, hasToast: false }
                )
            ).to.equal(null);
            expect(
                resolveMenuShortcut(
                    { key: "Escape", altKey: true },
                    "document",
                    { canPlay: false, hasToast: true }
                )
            ).to.equal(null);
        });

        it("Escape dismisses the notification toast while one is shown", function () {
            expect(
                resolveMenuShortcut(
                    { key: "Escape" },
                    "document",
                    { canPlay: false, hasToast: true }
                )
            ).to.equal("dismiss-toast");
        });

        it("Escape does nothing when no notification is shown", function () {
            expect(
                resolveMenuShortcut(
                    { key: "Escape" },
                    "document",
                    { canPlay: false, hasToast: false }
                )
            ).to.equal(null);
        });

        it("Enter or Space on the focused game canvas moves focus to the menu controls", function () {
            expect(
                resolveMenuShortcut(
                    { key: "Enter" },
                    "game-canvas",
                    { canPlay: false, hasToast: false }
                )
            ).to.equal("focus-menu");
            expect(
                resolveMenuShortcut(
                    { key: " " },
                    "game-canvas",
                    { canPlay: false, hasToast: false }
                )
            ).to.equal("focus-menu");
        });

        it("other keys do nothing in every context", function () {
            expect(
                resolveMenuShortcut({ key: "a" }, "bet-input", { canPlay: true, hasToast: true })
            ).to.equal(null);
            expect(
                resolveMenuShortcut({ key: "Tab" }, "document", { canPlay: true, hasToast: true })
            ).to.equal(null);
            expect(
                resolveMenuShortcut({ key: "ArrowLeft" }, "game-canvas", { canPlay: false, hasToast: false })
            ).to.equal(null);
        });
    });

    describe("KEYBOARD_SHORTCUTS help list", function () {
        it("documents every resolver action exactly once", function () {
            const actions = KEYBOARD_SHORTCUTS.map((shortcut) => shortcut.action);
            for (const action of ["play", "dismiss-toast", "focus-menu"] as const) {
                expect(actions.filter((a) => a === action)).to.have.lengthOf(1);
            }
        });

        it("gives every entry keys, an action, and a description", function () {
            expect(KEYBOARD_SHORTCUTS.length).to.be.at.least(3);
            for (const shortcut of KEYBOARD_SHORTCUTS) {
                expect(shortcut.keys.trim()).to.not.equal("");
                expect(shortcut.action.trim()).to.not.equal("");
                expect(shortcut.description.trim()).to.not.equal("");
            }
        });
    });

    describe("wiring in the app shell", function () {
        it("wraps the bet input and Play Now button in a submit form", async function () {
            const { readFileSync } = await import("node:fs");
            const { resolve } = await import("node:path");
            const appSource = readFileSync(resolve(process.cwd(), "src/App.tsx"), "utf8");

            const form = appSource.match(/<form\b[\s\S]*?<\/form>/)?.[0];
            if (!form) {
                throw new Error("The bet input and Play Now button should be wrapped in a <form>.");
            }

            expect(form).to.include("onSubmit={handlePlaySubmit}");
            expect(form).to.include('aria-label="Bet amount in CROAK tokens"');
            expect(form).to.include('type="submit"');
            expect(form).to.include("Play Now");
        });

        it("dismisses the notification toast on Escape", async function () {
            const { readFileSync } = await import("node:fs");
            const { resolve } = await import("node:path");
            const appSource = readFileSync(resolve(process.cwd(), "src/App.tsx"), "utf8");

            expect(appSource).to.include("addEventListener('keydown'");
            expect(appSource).to.include("resolveMenuShortcut(event, 'document'");
            expect(appSource).to.include("'dismiss-toast'");
        });

        it("renders the keyboard-shortcuts help in the menu", async function () {
            const { readFileSync } = await import("node:fs");
            const { resolve } = await import("node:path");
            const appSource = readFileSync(resolve(process.cwd(), "src/App.tsx"), "utf8");

            expect(appSource).to.include("Keyboard Shortcuts");
            expect(appSource).to.include('id="keyboard-shortcuts"');
            expect(appSource).to.include("KEYBOARD_SHORTCUTS.map");
        });

        it("makes the game canvas focusable with a label and a key handler", async function () {
            const { readFileSync } = await import("node:fs");
            const { resolve } = await import("node:path");
            const phaserGameSource = readFileSync(resolve(process.cwd(), "src/game/PhaserGame.tsx"), "utf8");

            expect(phaserGameSource).to.include('id="game-container"');
            expect(phaserGameSource).to.include("tabIndex={0}");
            expect(phaserGameSource).to.include('aria-label="CROAK Quest game canvas');
            expect(phaserGameSource).to.include("resolveMenuShortcut(event, 'game-canvas'");
            expect(phaserGameSource).to.include("onGameCanvasActivate");
        });

        it("shows a visible focus indicator for keyboard users", async function () {
            const { readFileSync } = await import("node:fs");
            const { resolve } = await import("node:path");
            const stylesheet = readFileSync(resolve(process.cwd(), "public/style.css"), "utf8");

            const focusRule = stylesheet.match(/:focus-visible\s*\{([^}]*)\}/);
            const rule = focusRule?.[1];
            if (!rule) {
                throw new Error("A :focus-visible style must be defined.");
            }

            expect(rule).to.include("outline:");
            expect(stylesheet).to.include(".form-element:focus-visible");
            expect(stylesheet).to.include("#game-container:focus-visible");
        });
    });
});
