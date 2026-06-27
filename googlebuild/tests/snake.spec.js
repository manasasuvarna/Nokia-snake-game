const { test, expect } = require('@playwright/test');

test.describe('Nokia 3310 Snake II Game Tests', () => {
    test.beforeEach(async ({ page }) => {
        // Load the local snake game
        await page.goto('/');
    });

    test('should show the boot animation on start and then the menu', async ({ page }) => {
        // Verify boot container exists
        const bootScreen = page.locator('#screen-boot');
        await expect(bootScreen).toBeVisible();
        await expect(bootScreen).toContainText('ANTIGRAVITY');

        // Wait for boot sequence timeout (3.5s in code)
        await page.waitForTimeout(4000);

        // Verify menu is visible and active
        const menuScreen = page.locator('#screen-menu');
        await expect(menuScreen).toBeVisible();
        await expect(menuScreen.locator('.menu-item.active')).toContainText('1. Play Game');
    });

    test('should allow menu navigation and view other screens', async ({ page }) => {
        // Wait for boot screen to clear
        await page.waitForTimeout(4000);

        // Press down arrow twice or click on the keypad "8" key to select "3. High Scores"
        const btnDown = page.locator('#key-8');
        await btnDown.click();
        await btnDown.click();

        // Check if menu-item "3. High Scores" is active
        const activeMenuItem = page.locator('#screen-menu .menu-item.active');
        await expect(activeMenuItem).toContainText('3. High Scores');

        // Select it (click button 5 or soft left key)
        const selectBtn = page.locator('#key-5');
        await selectBtn.click();

        // Verify high score screen is visible
        const highscoreScreen = page.locator('#screen-highscores');
        await expect(highscoreScreen).toBeVisible();
        await expect(highscoreScreen.locator('#highscore-display-val')).toContainText('0000');

        // Back out of high score screen (click soft-right key)
        const backBtn = page.locator('#key-soft-right');
        await backBtn.click();

        // Verify menu is back
        const menuScreen = page.locator('#screen-menu');
        await expect(menuScreen).toBeVisible();
    });

    test('should start game, allow directional control, and trigger game over', async ({ page }) => {
        // Wait for boot
        await page.waitForTimeout(4000);

        // Start game (click "5" or Soft Left on the main menu option 1)
        const selectBtn = page.locator('#key-5');
        await selectBtn.click();

        // Verify game screen is visible
        const gameScreen = page.locator('#screen-game');
        await expect(gameScreen).toBeVisible();

        // Let the snake run for a moment (moving right by default)
        await page.waitForTimeout(500);

        // Press down (either keypad 8 or arrow down) to move down
        await page.keyboard.press('ArrowDown');
        
        // Wait to make sure the direction register and it crashes into the bottom/right solid wall
        // The board is 13 rows high. The snake starts around index (5,6) going right, then we pressed Down.
        // It will take about 7 steps to hit the bottom wall (7 * 140ms = ~1 sec)
        await page.waitForTimeout(2000);

        // Verify game over screen is shown
        const gameoverScreen = page.locator('#screen-gameover');
        await expect(gameoverScreen).toBeVisible();
        await expect(gameoverScreen.locator('#gameover-score')).toContainText('0');
    });
});
