import type { PrivateRecord } from './records';

/** Applies edits to a record. The link (slug), file initials and creation time never change. */
export function applyEdit(rec: PrivateRecord, changes: Partial<PrivateRecord>, now: Date = new Date()): PrivateRecord {
  return {
    ...rec,
    ...changes,
    slug: rec.slug,
    initials: rec.initials,
    createdAt: rec.createdAt,
    updatedAt: now.toISOString(),
  };
}
