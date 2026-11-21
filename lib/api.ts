import { nanoid } from 'nanoid';
import type { Chart } from './astro/chart';
import { checkPassword, createSession } from './auth';
import { initialsOf, personKey, uniqueInitials } from './names';
import { assertPublicSafe, toPublicChart, type PrivateRecord } from './records';
import type { Store } from './store';

export type RecordInput = Omit<PrivateRecord, 'slug' | 'initials' | 'createdAt' | 'updatedAt'> & { slug?: string };

export interface SaveItem {
  record: RecordInput;
  chart: Chart;
}

export interface ApiResult {
  status: number;
  body: unknown;
}

const ok = (body: unknown): ApiResult => ({ status: 200, body });
const fail = (status: number, message: string): ApiResult => ({ status, body: { error: message } });
const UNAUTHORIZED = fail(401, 'Not signed in.');


function validate(item: SaveItem): string | null {
  const r = item?.record;
  if (!r || !item.chart) return 'Missing record or chart.';
  if (typeof r.fullName !== 'string' || !r.fullName.trim()) return 'Name is required.';
  if (typeof r.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.date)) return 'Date must be YYYY-MM-DD.';
  if (r.time !== null && !(typeof r.time === 'string' && /^\d{2}:\d{2}$/.test(r.time))) return 'Time must be HH:mm or null.';
  if (typeof r.location !== 'string' || !r.location.trim()) return 'Location is required.';
  if (typeof r.latitude !== 'number' || typeof r.longitude !== 'number' || !r.zone) return 'Place coordinates and time zone are required.';
  if (typeof r.event !== 'string' || !r.event) return 'Event is required.';
  return null;
}

/** Turns an unexpected store failure into a clear message. Details stay in the server log, never in the reply. */
async function guard(run: () => Promise<ApiResult>): Promise<ApiResult> {
  try {
    return await run();
  } catch (e) {
    console.error('Admin API store error:', e);
    return fail(500, 'Could not reach storage. Try again in a moment.');
  }
}

export function handlers(store: Store) {
  /** Writes a batch. Validates everything first so a bad item saves nothing. */
  async function upsert(items: SaveItem[], forcedSlug?: string): Promise<ApiResult> {
    for (const it of items) {
      const problem = validate(it);
      if (problem) return fail(400, problem);
    }

    const existing = await store.listPrivate();
    const bySlug = new Map(existing.map((r) => [r.slug, r]));
    const byPerson = new Map(existing.map((r) => [personKey(r.fullName, r.date), r]));
    const taken = new Set(existing.map((r) => r.initials));
    const now = new Date().toISOString();

    const planned: { rec: PrivateRecord; pub: ReturnType<typeof toPublicChart> }[] = [];
    for (const it of items) {
      const wanted = forcedSlug ?? it.record.slug;
      let prior: PrivateRecord | undefined;
      if (wanted) {
        prior = bySlug.get(wanted);
        if (!prior) return fail(forcedSlug ? 404 : 400, 'Unknown chart link.');
      } else {
        prior = byPerson.get(personKey(it.record.fullName, it.record.date));
      }

      const { slug: _ignored, ...fields } = it.record;
      let initials: string;
      if (prior) {
        initials = prior.initials;
      } else {
        initials = uniqueInitials(initialsOf(fields.fullName), taken);
        taken.add(initials);
      }
      const rec: PrivateRecord = {
        ...fields,
        herbalAlly: fields.herbalAlly ?? { text: '', link: '' },
        paid: true,
        slug: prior?.slug ?? nanoid(12),
        initials,
        createdAt: prior?.createdAt ?? now,
        updatedAt: now,
      };
      const pub = toPublicChart(rec, it.chart);
      try {
        assertPublicSafe(pub);
      } catch (e) {
        return fail(400, e instanceof Error ? e.message : 'Public chart failed the privacy check.');
      }
      bySlug.set(rec.slug, rec);
      byPerson.set(personKey(rec.fullName, rec.date), rec);
      planned.push({ rec, pub });
    }

    for (const { rec, pub } of planned) {
      await store.putPrivate(rec);
      await store.putPublic(pub);
    }
    return ok(planned.map((p) => p.rec));
  }

  return {
    login(password: string): { status: number; token?: string; body: unknown } {
      if (!checkPassword(password)) return { status: 401, body: { error: 'Wrong password.' } };
      return { status: 200, token: createSession(), body: { ok: true } };
    },
    async list(authed: boolean): Promise<ApiResult> {
      if (!authed) return UNAUTHORIZED;
      return guard(async () => ok(await store.listPrivate()));
    },
    async save(authed: boolean, items: SaveItem[]): Promise<ApiResult> {
      if (!authed) return UNAUTHORIZED;
      if (!Array.isArray(items) || items.length === 0) return fail(400, 'Nothing to save.');
      return guard(() => upsert(items));
    },
    async getOne(authed: boolean, slug: string): Promise<ApiResult> {
      if (!authed) return UNAUTHORIZED;
      return guard(async () => {
        const rec = await store.getPrivate(slug);
        return rec ? ok(rec) : fail(404, 'Not found.');
      });
    },
    async saveOne(authed: boolean, slug: string, item: SaveItem): Promise<ApiResult> {
      if (!authed) return UNAUTHORIZED;
      return guard(async () => {
        const res = await upsert([item], slug);
        return res.status === 200 ? ok((res.body as PrivateRecord[])[0]) : res;
      });
    },
  };
}
