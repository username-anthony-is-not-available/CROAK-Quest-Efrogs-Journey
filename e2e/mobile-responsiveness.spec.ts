import { test, expect } from '@playwright/test';

/**
 * Mobile responsiveness (issue #54).
 *
 * Measured before the fix at these viewports:
 * - 360x640: #menu rendered 364px wide in a 360px viewport (no
 *   border-box) and its top was clipped above the fold with no scroll.
 * - 844x390 landscape: #menu was 978px tall in a 390px viewport and the
 *   Play button sat below the fold with no way to reach it.
 * - .form-element was 42px tall and the toast close button ~21x18px,
 *   both below the 44px minimum touch-target size.
 *
 * A control counts as reachable when it is visible in the viewport, or
 * becomes visible after scrolling #menu to the bottom (the menu scrolls
 * internally on short screens).
 */
test.describe('Mobile responsiveness', () => {
    async function assertNoHorizontalOverflow(page: any) {
        const overflow = await page.evaluate(() => ({
            docScrollWidth: document.documentElement.scrollWidth,
            innerWidth: window.innerWidth,
        }));
        expect(
            overflow.docScrollWidth,
            'page must not scroll horizontally',
        ).toBeLessThanOrEqual(overflow.innerWidth);
    }

    async function assertMenuFitsViewport(page: any) {
        const box = await page.locator('#menu').boundingBox();
        expect(box).not.toBeNull();
        const viewport = page.viewportSize();
        expect(box!.x, 'menu must not start left of the viewport').toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width, 'menu must not extend past the viewport').toBeLessThanOrEqual(viewport!.width);
    }

    async function assertPlayButtonReachable(page: any) {
        const playBtn = page.getByRole('button', { name: 'Play Now' });
        await expect(playBtn).toBeAttached();
        const viewport = page.viewportSize();
        const inViewport = async () => {
            const box = await playBtn.boundingBox();
            return (
                box !== null &&
                box.y >= 0 &&
                box.y + box.height <= viewport!.height
            );
        };
        if (!(await inViewport())) {
            await page.locator('#menu').evaluate((el: HTMLElement) => {
                el.scrollTop = el.scrollHeight;
            });
        }
        expect(await inViewport(), 'Play button must be inside the viewport (directly or after scrolling #menu)').toBe(true);
    }

    async function assertTouchTargets(page: any) {
        const formHeight = await page.locator('.form-element').first().evaluate((el: HTMLElement) => {
            return Math.round(el.getBoundingClientRect().height);
        });
        expect(formHeight, 'form controls must be at least 44px tall').toBeGreaterThanOrEqual(44);

        // Trigger an error toast (no wallet provider in the test browser)
        // so the close button exists to measure.
        await page.getByRole('button', { name: 'Connect Wallet' }).click();
        const closeBtn = page.locator('.toast-close-btn');
        await expect(closeBtn).toBeVisible();
        const closeBox = await closeBtn.boundingBox();
        expect(closeBox!.width, 'toast close button must be at least 44px wide').toBeGreaterThanOrEqual(44);
        expect(closeBox!.height, 'toast close button must be at least 44px tall').toBeGreaterThanOrEqual(44);
    }

    test.describe('phone portrait 390x844', () => {
        test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

        test('menu fits, controls are reachable, no horizontal overflow', async ({ page }) => {
            await page.goto('/');
            await expect(page.locator('#game-container canvas')).toBeVisible();
            await assertNoHorizontalOverflow(page);
            await assertMenuFitsViewport(page);
            await assertPlayButtonReachable(page);
            await assertTouchTargets(page);
        });
    });

    test.describe('small phone 360x640', () => {
        test.use({ viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true });

        test('menu fits and Play is reachable by scrolling the menu', async ({ page }) => {
            await page.goto('/');
            await expect(page.locator('#game-container canvas')).toBeVisible();
            await assertNoHorizontalOverflow(page);
            await assertMenuFitsViewport(page);
            await assertPlayButtonReachable(page);
        });
    });

    test.describe('landscape phone 844x390', () => {
        test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

        test('menu fits and Play is reachable by scrolling the menu', async ({ page }) => {
            await page.goto('/');
            await expect(page.locator('#game-container canvas')).toBeVisible();
            await assertNoHorizontalOverflow(page);
            await assertMenuFitsViewport(page);
            await assertPlayButtonReachable(page);
        });
    });
});
