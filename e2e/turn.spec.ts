import { expect, test } from '@playwright/test';

import { hostRoom, joinRoom } from './duo-steps';
import { startRelayWith, stopRelay } from './relay-process';
import { callOf, expectTalking, spyOnVoice } from './voice-spy';

// Runs only with a real coturn: E2E_TURN_URLS and E2E_TURN_SECRET (see README, TURN).
test.beforeAll(() =>
  startRelayWith({
    TURN_URLS: process.env.E2E_TURN_URLS ?? '',
    TURN_SECRET: process.env.E2E_TURN_SECRET ?? '',
  })
);
test.afterAll(stopRelay);

test('a friend who can only use TURN still talks over UDP with one who can go direct', async ({
  page,
  browser,
}) => {
  await spyOnVoice(page, false, true);
  const link = await hostRoom(page, 'wiggle-snakes');
  const friend = await (await browser.newContext()).newPage();
  await spyOnVoice(friend);
  await joinRoom(friend, link, () =>
    expect(friend.getByRole('button', { name: 'Super power' })).toBeVisible({ timeout: 3000 })
  );
  for (const screen of [page, friend]) await expectTalking(screen);
  const forced = await callOf(page);
  console.log(`turn getStats: ${JSON.stringify({ forced, direct: await callOf(friend) })}`);
  expect(forced).toMatchObject({ localType: 'relay', relayProtocol: 'udp', remote: 'udp' });
  await friend.context().close();
});
