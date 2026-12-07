import { messages } from './messages';
import type { FeedDateOptions } from './dateParts';
import { dayDiff, showYear } from './dateParts';

/** Calendar rungs use the same local timezone as the absolute hover label. */
export function formatTimestamp(
    iso: string,
    now: number,
    locale?: string,
    o: FeedDateOptions = {},
): string {
    const date = new Date(iso);
    const today = new Date(now);
    const tz = o.timeZone;
    const clock = date.toLocaleTimeString(locale, {
        hour: 'numeric',
        minute: '2-digit',
        timeZone: tz,
    });
    const diff = dayDiff(today, date, tz);

    if (diff === 0) {
        const seconds = Math.max(0, Math.floor((now - date.getTime()) / 1000));

        if (seconds < 45) {return 'just now';}

        const minutes = Math.max(1, Math.floor(seconds / 60));

        return new Intl.RelativeTimeFormat(locale, {
            numeric: 'always',
        }).format(
            seconds < 3600 ? -minutes : -Math.floor(seconds / 3600),
            seconds < 3600 ? 'minute' : 'hour',
        );
    }

    if (diff === 1)
        {return `${messages.yesterday}, ${clock}`;}

    const part = (opts: Intl.DateTimeFormatOptions) => date.toLocaleDateString(locale, { ...opts, timeZone: tz });
    const day = `${part({ day: 'numeric' })} ${part({ month: 'short' })}`;

    return showYear(date, today, o)
        ? `${day} ${part({ year: 'numeric' })}, ${clock}`
        : `${part({ weekday: 'short' })} ${day}, ${clock}`;
}
