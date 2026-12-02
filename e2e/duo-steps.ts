import { expect, type Page } from '@playwright/test';

/** The host opens the game and taps Play together; returns the link for the friend. */
export async function hostRoom(page: Page, slug: string, open = true) {
  if (open) await page.goto(`/${slug}`);
  // The button only answers once React has hydrated, so retry until the link shows.
  await expect(async () => {
    await page.getByRole('button', { name: /Play together/ }).click({ timeout: 1000 });
    await expect(page.getByText('Waiting for your friend')).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  await expect(page.getByRole('img', { name: 'QR code to join the game' })).toBeVisible();
  const link = await page.getByLabel('Game link').inputValue();
  expect(link).toMatch(new RegExp(`/${slug}\\?room=[a-z0-9]{6}$`));
  return link;
}

/** The friend opens the link and taps Join until `ready` shows. */
export async function joinRoom(friend: Page, link: string, ready: () => Promise<void>) {
  await friend.goto(link);
  await expect(async () => {
    await friend.getByRole('button', { name: /Join your friend/ }).click({ timeout: 1000 });
    await ready();
  }).toPass({ timeout: 15_000 });
}
