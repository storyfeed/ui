import type { FeedDateOptions } from './dateParts';
import { dayDiff, dayParts, showYear } from './dateParts';

export function dayLabel(date: Date, pinned: number | null, o: FeedDateOptions = {}): string {
    const today = new Date(pinned ?? Date.now());
    const diffDays = dayDiff(today, date, o.timeZone);

    if (diffDays === 0) {
        return 'Today';
    }

    if (diffDays === 1) {
        return 'Yesterday';
    }

    if (diffDays < 7) {
        return date.toLocaleDateString(undefined, { weekday: 'long', timeZone: o.timeZone });
    }

    return date.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        ...(showYear(date, today, o) ? { year: 'numeric' as const } : {}),
        timeZone: o.timeZone,
    });
}

/**
 * A dateless node (`published_at: null`) starts no day and doesn't end one: it
 * joins the day before it, and the next dated node on that day joins too. One
 * at the top of the page sits in a day with no label, which draws no divider.
 */
export function feedDays<T extends { published_at: string | null }>(
    items: T[],
    pinned: number | null,
    o: FeedDateOptions = {},
) {
    const days: { label: string | null; items: T[] }[] = [];
    let currentKey: string | null = null;

    for (const item of items) {
        if (item.published_at === null) {
            if (days.length === 0) {days.push({ label: null, items: [] });}
        } else {
            const date = new Date(item.published_at);
            const { y, m, d } = dayParts(date, o.timeZone);
            const key = `${y}-${m}-${d}`;

            if (key !== currentKey) {
                currentKey = key;
                days.push({ label: dayLabel(date, pinned, o), items: [] });
            }
        }

        days[days.length - 1]!.items.push(item);
    }

    return days;
}

export function refreshDelay(iso: string, now: number): number {
    const age = now - new Date(iso).getTime();

    return age < 60_000 ? 1_000 : age < 3_600_000 ? 60_000 : 3_600_000;
}
