import { expect, test, type Browser } from '@playwright/test';

import { hostRoom, joinRoom } from './duo-steps';
import { startRelay, stopRelay } from './relay-process';
import { callOf, expectTalking, spyOf, spyOnVoice } from './voice-spy';

// Runs after the duo tests (see playwright.config.ts): both own the relay on port 3001.
test.describe.configure({ mode: 'serial' });

test.beforeAll(startRelay);
test.afterAll(stopRelay);

/** A friend on another phone: own storage, own microphone. */
async function friendOf(browser: Browser, link: string, ready: string, deny = false) {
  const friend = await (await browser.newContext()).newPage();
  await spyOnVoice(friend, deny);
  await joinRoom(friend, link, () =>
    expect(friend.getByRole('button', { name: ready })).toBeVisible({ timeout: 3000 })
  );
  return friend;
}

test('wiggle snakes: two friends talk over UDP and each can mute', async ({ page, browser }) => {
  await spyOnVoice(page);
  const friend = await friendOf(browser, await hostRoom(page, 'wiggle-snakes'), 'Super power');
  for (const screen of [page, friend]) {
    const call = await expectTalking(screen);
    console.log(`voice getStats: ${JSON.stringify(call)}`);
  }

  const mic = page.getByRole('button', { name: 'Mute my microphone' });
  await expect(mic).toHaveAttribute('aria-pressed', 'false');
  await mic.click();
  await expect(mic).toHaveAttribute('aria-pressed', 'true');
  expect((await callOf(page))!.micOn).toBe(false);

  const speaker = friend.getByRole('button', { name: 'Mute my friend' });
  expect((await spyOf(friend)).speakerMuted).toBe(false);
  await speaker.click();
  await expect(speaker).toHaveAttribute('aria-pressed', 'true');
  expect((await spyOf(friend)).speakerMuted).toBe(true);

  await friend.context().close();
  await expect.poll(async () => (await spyOf(page)).open).toBe(0);
});

test('tanky town: the same two buttons and a UDP call', async ({ page, browser }) => {
  await spyOnVoice(page);
  const friend = await friendOf(browser, await hostRoom(page, 'tanky-town'), 'Mute my friend');
  for (const screen of [page, friend]) {
    await expect(screen.getByRole('button', { name: 'Mute my microphone' })).toBeVisible();
    await expectTalking(screen);
  }
  await friend.context().close();
});

test('voice off on the play-together screen: no microphone and no call', async ({
  page,
  browser,
}) => {
  await spyOnVoice(page);
  await page.goto('/wiggle-snakes');
  const toggle = page.getByRole('switch', { name: 'Talk with my friend' });
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
  await expect(async () => {
    if ((await toggle.getAttribute('aria-checked')) === 'true') await toggle.click();
    await expect(toggle).toHaveAttribute('aria-checked', 'false', { timeout: 500 });
  }).toPass({ timeout: 10_000 });
  const friend = await friendOf(
    browser,
    await hostRoom(page, 'wiggle-snakes', false),
    'Super power'
  );
  await expect(page.getByRole('button', { name: 'Super power' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Mute my microphone' })).toBeHidden();
  expect(await spyOf(page)).toMatchObject({ mics: 0, pcs: 0 });
  expect(await spyOf(friend)).toMatchObject({ mics: 1, pcs: 0 });
  await friend.context().close();
});

test('a blocked microphone: the game goes on, the friend is heard, the mic button stays on', async ({
  page,
  browser,
}) => {
  await spyOnVoice(page);
  const link = await hostRoom(page, 'wiggle-snakes');
  const friend = await friendOf(browser, link, 'Super power', true);
  const blocked = friend.getByRole('button', { name: 'Turn on my microphone' });
  await expect(blocked).toBeVisible();
  await expect(blocked).toBeEnabled();
  await expect(friend.getByRole('button', { name: 'Mute my friend' })).toBeEnabled();
  await expectTalking(friend);
  await friend.context().close();
});
