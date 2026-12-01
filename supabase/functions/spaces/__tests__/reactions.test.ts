import { assertEquals } from 'jsr:@std/assert@1';
import { call, localDeps } from '../../_shared/__tests__/local.ts';
import { couple } from '../../_shared/__tests__/fixtures.ts';
import { spacesHandler } from '../index.ts';

Deno.test('event reactions validate emoji and toggle independently for members', async () => {
  const deps = await localDeps();
  const h = spacesHandler(deps);
  const { a, b, c, spaceId } = await couple(deps);
  const event = await call(h, a, 'POST', `/spaces/spaces/${spaceId}/events`, { title: 'Dinner', date: '2025-05-03', time: null, endTime: null, alert: 'none', ownerId: null });
  const path = `/spaces/spaces/${spaceId}/events/${event.body.id}/reactions`;
  for (const emoji of ['', 'a', '😀😀', '1', '😀a', '😀\n']) {
    assertEquals((await call(h, a, 'POST', path, { emoji })).body.error.code, 'INVALID_REQUEST');
  }
  assertEquals((await call(h, c, 'POST', path, { emoji: '😀' })).status, 404);
  const key = crypto.randomUUID();
  assertEquals((await call(h, a, 'POST', path, { emoji: '😀' }, key)).status, 204);
  assertEquals((await call(h, a, 'POST', path, { emoji: '😀' }, key)).status, 204);
  assertEquals((await call(h, a, 'POST', path, { emoji: '👨‍👩‍👧' })).status, 204);
  assertEquals((await call(h, b, 'POST', path, { emoji: '😀' })).status, 204);
  const snapshot = await call(h, b, 'GET', `/spaces/spaces/${spaceId}/snapshot`);
  assertEquals(snapshot.body.eventReactions.length, 3);
  assertEquals((await call(h, a, 'POST', path, { emoji: '😀' })).status, 204);
  const after = await call(h, b, 'GET', `/spaces/spaces/${spaceId}/snapshot`);
  assertEquals(after.body.eventReactions.length, 2);
});
