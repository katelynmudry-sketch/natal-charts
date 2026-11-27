import { describe, expect, it } from 'vitest';
import { parseRows, readPasted } from '../lib/excel/parse';

const row = (o: Record<string, unknown>) => ({
  Name: 'Test Person One',
  Contact: 'test1@example.com',
  DOB: '1990-01-15',
  Time: '2:15 PM',
  Location: 'Toronto, Ontario, Canada',
  'Paid Y/N': 'Y',
  ...o,
});

const one = (o: Record<string, unknown>) => {
  const r = parseRows([row(o)]);
  return r;
};

describe('parseRows times', () => {
  it('parses 12 hour and 24 hour text to HH:mm', () => {
    expect(one({ Time: '2:15 PM' }).rows[0].time).toBe('14:15');
    expect(one({ Time: '14:15' }).rows[0].time).toBe('14:15');
    expect(one({ Time: '12:05 AM' }).rows[0].time).toBe('00:05');
    expect(one({ Time: '12:30 pm' }).rows[0].time).toBe('12:30');
  });
  it('parses an Excel time fraction', () => {
    expect(one({ Time: 0.59375 }).rows[0].time).toBe('14:15');
  });
  it('treats unknown and blank as null', () => {
    expect(one({ Time: 'unknown' }).rows[0].time).toBeNull();
    expect(one({ Time: 'UNKNOWN' }).rows[0].time).toBeNull();
    expect(one({ Time: '' }).rows[0].time).toBeNull();
    expect(one({ Time: undefined }).rows[0].time).toBeNull();
  });
  it('errors on a time it cannot read, without dropping the row silently', () => {
    const r = one({ Time: 'around lunch' });
    expect(r.rows).toHaveLength(0);
    expect(r.errors[0].message).toMatch(/time/i);
  });
});

describe('parseRows dates', () => {
  it('parses an Excel date serial', () => {
    expect(one({ DOB: 32888 }).rows[0].date).toBe('1990-01-15');
  });
  it('parses ISO text', () => {
    const r = one({ DOB: '1990-01-15' }).rows[0];
    expect(r.date).toBe('1990-01-15');
    expect(r.dateAmbiguous).toBe(false);
  });
  it('flags 03/04/1990 as ambiguous', () => {
    expect(one({ DOB: '03/04/1990' }).rows[0].dateAmbiguous).toBe(true);
  });
  it('does not flag a slash date where one reading is impossible', () => {
    const a = one({ DOB: '15/04/1990' }).rows[0];
    expect(a.date).toBe('1990-04-15');
    expect(a.dateAmbiguous).toBe(false);
    const b = one({ DOB: '04/15/1990' }).rows[0];
    expect(b.date).toBe('1990-04-15');
    expect(b.dateAmbiguous).toBe(false);
  });
  it('does not flag a slash date where day and month are equal', () => {
    expect(one({ DOB: '03/03/1990' }).rows[0].dateAmbiguous).toBe(false);
  });
  it('rejects an impossible date', () => {
    const r = one({ DOB: '1990-02-31' });
    expect(r.rows).toHaveLength(0);
    expect(r.errors[0].message).toMatch(/date/i);
  });
});

describe('parseRows rows', () => {
  it('keeps paid Y, y, yes and YES; skips others without error', () => {
    const r = parseRows([
      row({ 'Paid Y/N': 'y' }),
      row({ 'Paid Y/N': 'YES' }),
      row({ 'Paid Y/N': 'N' }),
      row({ 'Paid Y/N': 'no' }),
      row({ 'Paid Y/N': '' }),
    ]);
    expect(r.rows).toHaveLength(2);
    expect(r.errors).toHaveLength(0);
  });
  it('matches headers regardless of case and spacing', () => {
    const r = parseRows([
      { ' name ': 'Test Person Two', CONTACT: 'a@b.c', dob: '1985-06-01', TIME: '', location: 'Paris, France', 'paid y/n': 'Y', Extra: 'ignored' },
    ]);
    expect(r.rows[0].fullName).toBe('Test Person Two');
    expect(r.rows[0].location).toBe('Paris, France');
  });
  it('reports a bad row but still parses the next good one, with spreadsheet row numbers', () => {
    const r = parseRows([row({ DOB: 'not a date' }), row({ Name: 'Test Person Three' })]);
    expect(r.errors[0].rowNumber).toBe(2);
    expect(r.rows).toHaveLength(1);
    expect(r.rows[0].rowNumber).toBe(3);
  });
  it('ignores fully blank rows without error', () => {
    const r = parseRows([{ Name: '', Contact: '', DOB: '', Time: '', Location: '', 'Paid Y/N': '' }, row({})]);
    expect(r.errors).toHaveLength(0);
    expect(r.rows).toHaveLength(1);
  });
  it('errors when a paid row has no name', () => {
    expect(one({ Name: '' }).errors).toHaveLength(1);
  });
});

describe('messy real-world entries', () => {
  it('treats any time containing "unknown" as unknown, notes included', () => {
    expect(one({ Time: 'Time Unknown' }).rows[0].time).toBeNull();
    expect(one({ Time: 'Time Unknown (thinks AM after 6)' }).rows[0].time).toBeNull();
    expect(one({ Time: 'Time Unknown (evening)' }).rows[0].time).toBeNull();
    expect(one({ Time: 'n/a' }).rows[0].time).toBeNull();
  });
  it('reads dates written with a month name', () => {
    expect(one({ DOB: 'Sept 4/1996' }).rows[0].date).toBe('1996-09-04');
    expect(one({ DOB: 'September 4, 1996' }).rows[0].date).toBe('1996-09-04');
    expect(one({ DOB: '4 Sep 1996' }).rows[0].date).toBe('1996-09-04');
    expect(one({ DOB: 'Sep. 4th 1996' }).rows[0].date).toBe('1996-09-04');
    expect(one({ DOB: 'Sept 4/1996' }).rows[0].dateAmbiguous).toBe(false);
  });
  it('rejects a month name with an impossible day', () => {
    expect(one({ DOB: 'Feb 31 1996' }).errors).toHaveLength(1);
  });
  it('keeps a paid row with no location so it can be fixed on the review screen', () => {
    const r = one({ Location: '' });
    expect(r.errors).toHaveLength(0);
    expect(r.rows[0].location).toBe('');
  });
});

describe('rows with no birth details', () => {
  it('silently ignores a paid row that is completely empty', () => {
    const r = parseRows([{ Name: '', Contact: '', DOB: '', Time: '', Location: '', 'Paid Y/N': 'Y' }]);
    expect(r.rows).toHaveLength(0);
    expect(r.errors).toHaveLength(0);
    expect(r.skipped).toHaveLength(0);
  });
  it('skips a named row with no date and no location, and lists it as a note, not an error', () => {
    const r = parseRows([{ Name: 'Test Person Four', Contact: 'x@example.com', DOB: '', Time: '', Location: '', 'Paid Y/N': 'Y' }]);
    expect(r.rows).toHaveLength(0);
    expect(r.errors).toHaveLength(0);
    expect(r.skipped[0].rowNumber).toBe(2);
    expect(r.skipped[0].message).toMatch(/no birth details/i);
  });
  it('still reports an error when there is a location but no date', () => {
    const r = parseRows([{ Name: 'Test Person Five', Contact: '', DOB: '', Time: '', Location: 'Paris, France', 'Paid Y/N': 'Y' }]);
    expect(r.errors).toHaveLength(1);
  });
});

describe('readPasted', () => {
  it('reads tab separated rows with a header row', () => {
    const text = 'Name\tContact\tDOB\tTime\tLocation\tPaid Y/N\nJane Doe\tj@x.com\t1990-04-12\t2:15 PM\tPortland, OR\tY';
    const { rows } = parseRows(readPasted(text));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ fullName: 'Jane Doe', date: '1990-04-12', time: '14:15', location: 'Portland, OR' });
  });
  it('assumes the standard column order when there is no header row', () => {
    const { rows } = parseRows(readPasted('Jane Doe\tj@x.com\t1990-04-12\tunknown\tPortland, OR\tY'));
    expect(rows[0]).toMatchObject({ fullName: 'Jane Doe', time: null });
  });
});

describe('readPasted without a paid column', () => {
  it('counts every pasted row as paid', () => {
    const { rows } = parseRows(readPasted('Name\tContact\tDOB\tTime\tLocation\nJane Doe\tj@x.com\t1990-04-12\t2:15 PM\tPortland, OR'));
    expect(rows).toHaveLength(1);
  });
  it('counts rows as paid when the paid column is blank', () => {
    const { rows } = parseRows(readPasted('Jane Doe\tj@x.com\t1990-04-12\t2:15 PM\tPortland, OR\t'));
    expect(rows).toHaveLength(1);
  });
});

describe('readPasted with comma separated (CSV) text', () => {
  const expected = { fullName: 'Jane Doe', contact: 'j@x.com', date: '1990-04-12', time: '14:15', location: 'Portland, OR' };
  const read = (text: string) => parseRows(readPasted(text)).rows;

  it('reads a CSV with a header row and a quoted location', () => {
    const rows = read('Name,Contact,DOB,Time,Location,Paid Y/N\nJane Doe,j@x.com,1990-04-12,2:15 PM,"Portland, OR",Y');
    expect(rows).toEqual([expect.objectContaining(expected)]);
  });
  it('reads CSV rows without a header row', () => {
    expect(read('Jane Doe,j@x.com,1990-04-12,2:15 PM,"Portland, OR",Y')).toEqual([expect.objectContaining(expected)]);
  });
  it('keeps commas inside an unquoted location', () => {
    expect(read('Name,Contact,DOB,Time,Location,Paid Y/N\nJane Doe,j@x.com,1990-04-12,2:15 PM,Portland, OR,Y')).toEqual([
      expect.objectContaining(expected),
    ]);
  });
  it('counts rows as paid when there is no paid column, even with an unquoted location', () => {
    expect(read('Name,Contact,DOB,Time,Location\nJane Doe,j@x.com,1990-04-12,2:15 PM,Portland, OR')).toEqual([
      expect.objectContaining(expected),
    ]);
    expect(read('Jane Doe,j@x.com,1990-04-12,2:15 PM,Portland, OR')).toEqual([expect.objectContaining(expected)]);
  });
  it('reads comma rows typed under the inserted tab headers', () => {
    expect(read('Name\tContact\tDOB\tTime\tLocation\tPaid Y/N\nJane Doe,j@x.com,1990-04-12,2:15 PM,"Portland, OR",Y')).toEqual([
      expect.objectContaining(expected),
    ]);
  });
  it('still skips unpaid CSV rows', () => {
    expect(read('Jane Doe,j@x.com,1990-04-12,2:15 PM,"Portland, OR",N')).toEqual([]);
  });
  it('reads a quoted date with a comma and doubled quotes', () => {
    const rows = read('"Jane ""JJ"" Doe",j@x.com,"April 12, 1990",2:15 PM,"Portland, OR",Y');
    expect(rows[0]).toMatchObject({ fullName: 'Jane "JJ" Doe', date: '1990-04-12' });
  });
});
