/** Date display options: a fixed IANA zone (viewer-local when unset) and whether to show the year ('auto' only when it isn't the current one). */
export interface FeedDateOptions { timeZone?: string; year?: 'auto' | 'always' | 'never' }

/** The calendar day of `date` in `timeZone` (viewer-local when unset), as y/m/d numbers. */
export function dayParts(date: Date, timeZone?: string): { y: number; m: number; d: number } {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: 'numeric', day: 'numeric' })
        .formatToParts(date).map((x) => [x.type, Number(x.value)]));

    return { y: p.year, m: p.month, d: p.day };
}

/** Whole days between two dates' calendar days in `timeZone`. */
export function dayDiff(a: Date, b: Date, timeZone?: string): number {
    const u = (x: Date) => { const { y, m, d } = dayParts(x, timeZone);

 return Date.UTC(y, m - 1, d); };

    return Math.round((u(a) - u(b)) / 86_400_000);
}

export function showYear(date: Date, now: Date, o: FeedDateOptions = {}): boolean {
    const year = o.year ?? 'auto';

    return year === 'always' || (year === 'auto' && dayParts(date, o.timeZone).y !== dayParts(now, o.timeZone).y);
}
