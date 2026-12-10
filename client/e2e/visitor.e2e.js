import { test, expect } from '@playwright/test';

/**
 * Sends a question from the message box (Welcome or the chat).
 * @param {import('@playwright/test').Page} page
 * @param {string} text The question to send.
 */
async function ask(page, text) {
  await page.getByRole('textbox', { name: 'Message' }).fill(text);
  await page.getByRole('button', { name: 'Send message' }).click();
}

/**
 * Opens Settings, flips one switch and goes back.
 * @param {import('@playwright/test').Page} page
 * @param {string} label The switch's label.
 */
async function flipSetting(page, label) {
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('switch', { name: label }).click();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
}

test('a starter question on Welcome opens the chat with Alexander\'s reply', async ({ page }) => {
  await page.goto('/');
  const starter = page.locator('.welcome__suggestions button').first();
  const question = (await starter.innerText()).replace(/^\d+\s*/, '').trim();
  await starter.click();

  await expect(page).toHaveURL(/\/chat$/);
  await expect(page.locator('.chat-message--user')).toContainText(question);
  await expect(page.locator('.chat-message--bot .chat-message__text').first()).not.toBeEmpty();
});

test('a written reply answers a known question', async ({ page }) => {
  await page.goto('/');
  await ask(page, 'Tell me about your horse');
  await expect(page.locator('.chat-message--bot')).toContainText('Bucephalus');
});

test('Settings switches Dark mode', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'Settings' }).click();
  const darkMode = page.getByRole('switch', { name: 'Dark mode' });
  await darkMode.click();
  await expect(darkMode).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('Student mode shows the ancient sources', async ({ page }) => {
  await page.goto('/');
  await flipSetting(page, 'Student mode');
  await ask(page, 'Tell me about your horse');
  await expect(page.locator('.chat-message__sources')).toContainText('Plutarch');
});

test('a museum object link opens Welcome on that object', async ({ page }) => {
  await page.goto('/?object=coin');
  const askButton = page.getByRole('button', { name: /Ask about this: Are you a god\?/ });
  await expect(askButton).toBeVisible();
  await askButton.click();
  await expect(page).toHaveURL(/\/chat$/);
  await expect(page.locator('.chat-message--bot .chat-message__text').first()).not.toBeEmpty();
});
