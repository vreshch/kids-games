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

test('two friends talk through TURN over UDP when no direct path is allowed', async ({
  page,
  browser,
}) => {
  await spyOnVoice(page, false, true);
  const link = await hostRoom(page, 'wiggle-snakes');
  const friend = await (await browser.newContext()).newPage();
  await spyOnVoice(friend, false, true);
  await joinRoom(friend, link, () =>
    expect(friend.getByRole('button', { name: 'Super power' })).toBeVisible({ timeout: 3000 })
  );
  for (const screen of [page, friend]) {
    await expectTalking(screen);
    const call = await callOf(screen);
    console.log(`turn getStats: ${JSON.stringify(call)}`);
    expect(call).toMatchObject({ localType: 'relay', remoteType: 'relay', relayProtocol: 'udp' });
  }
  await friend.context().close();
});
