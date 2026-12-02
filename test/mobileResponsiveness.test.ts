import chai from "chai";

const { expect } = chai;

/**
 * Mobile responsiveness guards for the game UI (issue #54).
 *
 * The layout defects these tests pin were measured live at phone
 * viewports (390x844, 360x640, and 844x390 landscape) before the fix:
 * - #menu rendered 40px wider than its width (no border-box), so its
 *   edges were clipped by #app's overflow: hidden (364px in a 360px
 *   viewport);
 * - #menu is taller than short viewports (~980px tall in 844x390
 *   landscape) and could not be scrolled, so the Play button was
 *   unreachable;
 * - .form-element was 42px tall and the toast close button ~21x18px,
 *   both below the 44px minimum touch-target size.
 *
 * The tests read public/style.css from disk (same convention as
 * AppUI.test.ts) so the rules stay pinned without a browser.
 */
describe("Mobile responsiveness of UI elements", function () {
    async function readStylesheet(): Promise<string> {
        const { readFileSync } = await import("node:fs");
        const { resolve } = await import("node:path");
        return readFileSync(resolve(process.cwd(), "public/style.css"), "utf8");
    }

    /** Extract the body of a top-level rule like `.form-element { ... }`. */
    function ruleBody(stylesheet: string, selector: string): string {
        const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const match = stylesheet.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`));
        if (!match) {
            throw new Error(`The ${selector} style must be defined.`);
        }
        return match[1];
    }

    /** Extract a whole @media block by brace matching. */
    function mediaBlock(stylesheet: string, query: string): string {
        const start = stylesheet.indexOf(`@media ${query}`);
        if (start === -1) {
            throw new Error(`The @media ${query} block must be defined.`);
        }
        const open = stylesheet.indexOf("{", start);
        let depth = 0;
        for (let i = open; i < stylesheet.length; i++) {
            if (stylesheet[i] === "{") depth++;
            if (stylesheet[i] === "}") {
                depth--;
                if (depth === 0) return stylesheet.slice(open + 1, i);
            }
        }
        throw new Error(`The @media ${query} block is not closed.`);
    }

    function px(rule: string, property: string): number {
        const match = rule.match(new RegExp(`${property}\\s*:\\s*(\\d+)px`));
        if (!match) {
            throw new Error(`The ${property} must be set in pixels.`);
        }
        return parseInt(match[1], 10);
    }

    it("keeps form controls at least 44px tall (minimum touch target)", async function () {
        const stylesheet = await readStylesheet();
        const rule = ruleBody(stylesheet, ".form-element");
        // padding: 12px (vertical) + line-height: 20px + 1px border top/bottom.
        const paddingMatch = rule.match(/padding\s*:\s*(\d+)px/);
        if (!paddingMatch) {
            throw new Error("The .form-element vertical padding must be explicit.");
        }
        const padding = parseInt(paddingMatch[1], 10);
        const lineHeight = px(rule, "line-height");
        const height = padding * 2 + lineHeight + 2;
        expect(height, "form controls must be at least 44px tall").to.be.at.least(44);
    });

    it("keeps input text at 16px so iOS Safari does not zoom on focus", async function () {
        const stylesheet = await readStylesheet();
        const rule = ruleBody(stylesheet, ".form-element");
        expect(px(rule, "font-size")).to.equal(16);
    });

    it("gives the toast close button a 44x44px touch target", async function () {
        const stylesheet = await readStylesheet();
        const rule = ruleBody(stylesheet, ".toast-close-btn");
        expect(px(rule, "min-width"), "close button min-width").to.be.at.least(44);
        expect(px(rule, "min-height"), "close button min-height").to.be.at.least(44);
    });

    it("sizes the menu with border-box and lets it scroll inside the app", async function () {
        const stylesheet = await readStylesheet();
        const rule = ruleBody(stylesheet, "#menu");
        expect(rule).to.include("box-sizing: border-box");
        expect(rule).to.include("overflow-y: auto");
        expect(rule).to.include("max-height: 100%");
    });

    it("caps the game area on narrow screens so the menu stays reachable", async function () {
        const stylesheet = await readStylesheet();
        const block = mediaBlock(stylesheet, "(max-width: 599px)");
        expect(block).to.include("#game-container");
        expect(block).to.match(/#game-container\s*\{[^}]*height:\s*45vh/);
        expect(block).to.match(/#game-container canvas\s*\{[^}]*max-height:\s*100%/);
        expect(block).to.match(/#menu\s*\{[^}]*flex:\s*1 1 auto/);
    });

    it("compacts the menu on very narrow phones", async function () {
        const stylesheet = await readStylesheet();
        const block = mediaBlock(stylesheet, "(max-width: 400px)");
        expect(block).to.include("#menu");
    });

    it("compacts the layout for short (landscape) viewports", async function () {
        const stylesheet = await readStylesheet();
        const block = mediaBlock(stylesheet, "(max-height: 500px)");
        expect(block).to.include("#menu");
        expect(block).to.include("#game-container");
    });
});
