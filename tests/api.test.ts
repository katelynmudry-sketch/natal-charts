import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handlers, type SaveItem } from '../lib/api';
import { memoryStore } from '../lib/store';
import { buildChart } from '../lib/astro/chart';
import { assertPublicSafe, type PrivateRecord, type PublicChart } from '../lib/records';

const chart = buildChart({ date: '1990-01-15', time: '14:15', zone: 'America/Toronto', latitude: 43.65, longitude: -79.38 });

const item = (over: Partial<SaveItem['record']> = {}): SaveItem => ({
  record: {
    fullName: 'Maria Santos',
    contact: 'maria@example.com',
    date: '1990-01-15',
    time: '14:15',
    location: 'Toronto, Ontario, Canada',
    placeLabel: 'Toronto, Ontario, Canada',
    latitude: 43.65,
    longitude: -79.38,
    zone: 'America/Toronto',
    paid: true,
    event: 'solarium',
    herbalAlly: { text: '', link: '' },
    ...over,
  },
  chart,
});

beforeEach(() => {
  vi.stubEnv('ADMIN_PASSWORD', 'correct horse');
  vi.stubEnv('SESSION_SECRET', 'test-secret');
});
afterEach(() => vi.unstubAllEnvs());

describe('login', () => {
  it('gives a session token for the right password and 401 for a wrong one', () => {
    const h = handlers(memoryStore());
    expect(h.login('correct horse').status).toBe(200);
    expect(h.login('correct horse').token).toBeTruthy();
    const bad = h.login('nope');
    expect(bad.status).toBe(401);
    expect(bad.token).toBeUndefined();
  });
});

describe('auth on every admin route', () => {
  it('returns 401 and leaks nothing without a session', async () => {
    const store = memoryStore();
    const h = handlers(store);
    const saved = await h.save(true, [item()]);
    const slug = (saved.body as PrivateRecord[])[0].slug;

    for (const res of [
      await h.list(false),
      await h.save(false, [item()]),
      await h.getOne(false, slug),
      await h.saveOne(false, slug, item()),
    ]) {
      expect(res.status).toBe(401);
      expect(JSON.stringify(res.body)).not.toContain('Maria');
      expect(JSON.stringify(res.body)).not.toContain('maria@example.com');
    }
  });
});

describe('save', () => {
  it('creates a private record and a public chart with a random slug', async () => {
    const store = memoryStore();
    const res = await handlers(store).save(true, [item()]);
    expect(res.status).toBe(200);
    const [rec] = res.body as PrivateRecord[];
    expect(rec.slug).toMatch(/^[A-Za-z0-9_-]{10,}$/);
    expect(rec.initials).toBe('MS');
    const pub = (await store.getPublic(rec.slug)) as PublicChart;
    expect(pub.displayName).toBe('Maria S.');
    expect(() => assertPublicSafe(pub)).not.toThrow();
    const json = JSON.stringify(pub);
    for (const secret of ['Maria Santos', 'maria@example.com', '1990-01-15', 'Toronto']) expect(json).not.toContain(secret);
  });

  it('keeps the same slug and does not add a record when the same person is saved again', async () => {
    const store = memoryStore();
    const h = handlers(store);
    const a = ((await h.save(true, [item()])).body as PrivateRecord[])[0];
    const b = ((await h.save(true, [item({ time: '15:00' })])).body as PrivateRecord[])[0];
    expect(b.slug).toBe(a.slug);
    expect(b.createdAt).toBe(a.createdAt);
    expect(await store.listPrivate()).toHaveLength(1);
  });

  it('gives people with the same initials MS and MS-2, within one batch and across batches', async () => {
    const store = memoryStore();
    const h = handlers(store);
    const first = (await h.save(true, [item(), item({ fullName: 'Mark Smith' })])).body as PrivateRecord[];
    expect(first.map((r) => r.initials)).toEqual(['MS', 'MS-2']);
    const later = (await h.save(true, [item({ fullName: 'Mia Stone' })])).body as PrivateRecord[];
    expect(later[0].initials).toBe('MS-3');
  });

  it('rejects the whole request, saving nothing, when a public payload has a private field', async () => {
    const store = memoryStore();
    const bad = { ...item(), chart: { ...chart, dob: '1990-01-15' } } as unknown as SaveItem;
    const res = await handlers(store).save(true, [item({ fullName: 'Good Person' }), bad]);
    expect(res.status).toBe(400);
    expect(await store.listPrivate()).toHaveLength(0);
  });

  it('rejects records that are missing required fields', async () => {
    const res = await handlers(memoryStore()).save(true, [item({ fullName: '  ' })]);
    expect(res.status).toBe(400);
  });

  it('rejects an unknown slug instead of inventing one', async () => {
    const res = await handlers(memoryStore()).save(true, [{ ...item(), record: { ...item().record, slug: 'madeupslug123' } }]);
    expect(res.status).toBe(400);
  });
});

describe('single record', () => {
  it('returns one record and 404 for an unknown slug', async () => {
    const h = handlers(memoryStore());
    const rec = ((await h.save(true, [item()])).body as PrivateRecord[])[0];
    expect((await h.getOne(true, rec.slug)).status).toBe(200);
    expect((await h.getOne(true, 'nopenopenope')).status).toBe(404);
  });

  it('keeps slug and initials when the name changes, and updates the public chart', async () => {
    const store = memoryStore();
    const h = handlers(store);
    const rec = ((await h.save(true, [item()])).body as PrivateRecord[])[0];
    const res = await h.saveOne(true, rec.slug, item({ fullName: 'Maria Santos-Lopez', time: '09:30' }));
    expect(res.status).toBe(200);
    const edited = res.body as PrivateRecord;
    expect(edited.slug).toBe(rec.slug);
    expect(edited.initials).toBe('MS');
    expect(edited.time).toBe('09:30');
    expect((await store.getPublic(rec.slug))?.displayName).toBe('Maria S.');
    expect(await store.listPrivate()).toHaveLength(1);
  });

  it('returns 404 when editing an unknown slug', async () => {
    expect((await handlers(memoryStore()).saveOne(true, 'nopenopenope', item())).status).toBe(404);
  });
});

describe('store failures', () => {
  it('returns a clear 500 message instead of throwing when the store fails', async () => {
    const broken = { ...memoryStore(), putPrivate: async () => { throw new Error('blob down'); } };
    const res = await handlers(broken).save(true, [item()]);
    expect(res.status).toBe(500);
    expect((res.body as { error: string }).error).toMatch(/try again/i);
    expect(JSON.stringify(res.body)).not.toContain('blob down');
  });
  it('writes the private record before the public chart, so a failure leaves no orphan public page', async () => {
    const store = memoryStore();
    const broken = { ...store, putPrivate: async () => { throw new Error('x'); } };
    await handlers(broken).save(true, [item()]);
    expect(await store.listPrivate()).toHaveLength(0);
  });
  it('matches the same person even with repeated spaces in the name', async () => {
    const store = memoryStore();
    const h = handlers(store);
    await h.save(true, [item()]);
    await h.save(true, [item({ fullName: 'Maria   Santos' })]);
    expect(await store.listPrivate()).toHaveLength(1);
  });
});
