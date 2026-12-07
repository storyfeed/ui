import { imageClasses, type ImageSize } from '../shared/body';
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { FeedNode } from '../shared/types';
import { readPage, type FeedPageLike } from '../shared/page';
import { FeedProvider } from './context';
import FeedNodeView from './FeedNode';
import type { NodeProps } from './FeedItem';
import { useFeedDays } from './useRelativeTime';
import { ARRIVAL_CLASSES, ARRIVAL_MS, arrivals, awayFromTop, type Arrival } from '../shared/motion';
export interface FeedStreamProps extends NodeProps {
    className?: string;
    style?: CSSProperties & Record<`--${string}`, string | number>;
    imageSize?: ImageSize;
    items?: FeedNode[];
    nextCursor?: string | null;
    /** A whole page in place of `items` and `nextCursor`: core's JSON, with the nodes under `data` (#95) or `items`. */
    page?: FeedPageLike;
    loadingMore?: boolean;
    grouped?: boolean;
    dividers?: Record<string, string>;
    dividerStyle?: 'dot' | 'branch';
    onLoadMore?: () => void;
    empty?: ReactNode;
}
function Divider({
    label,
    kind,
    role,
}: {
    label: string;
    kind: 'dot' | 'branch';
    role?: 'listitem';
}) {
    // The stroke gradient needs an id unique on the page; React's ids may hold characters a url() reference shouldn't.
    const gradient = `sf-branch-${useId().replace(/[^\w-]/g, '')}`;
    return (
        <div
            role={role}
            className={`sf-row sf-divider relative flex items-start gap-(--sf-gap-v) ${kind === 'dot' ? 'sf-divider--dot [&_.sf-rail>div:last-child]:mt-[calc(var(--spacing)*1.625)]' : 'sf-divider--branch'}`}
        >
            <div className="sf-rail relative flex w-(--sf-gutter-v) shrink-0 flex-col items-center self-stretch">
                {kind === 'dot' ? (
                    <div
                        aria-hidden="true"
                        className="sf-rail__node mt-[calc(var(--spacing)*1.625)] size-1.5 shrink-0 rounded-full border border-border bg-background"
                    />
                ) : (
                    // The curve is the corner of a 1px rect on the rail line's column, darkening from the rail's colour to the label's;
                    // the line continues from its end, leaving a gap above it.
                    <svg
                        aria-hidden="true"
                        className="sf-rail__branch absolute top-[calc(0.5625em-0.5px)] left-[calc(50%-0.5px)] h-2 w-[calc(50%+0.5px+var(--sf-gap-v)-var(--spacing)*1.5)] overflow-hidden"
                    >
                        <defs>
                            <linearGradient
                                id={gradient}
                                gradientUnits="userSpaceOnUse"
                                x1="0"
                                y1="0"
                                x2="100%"
                                y2="0"
                            >
                                <stop offset="0" className="[stop-color:var(--sf-rail,var(--border))]" />
                                <stop offset="1" className="[stop-color:var(--color-muted-foreground)]" />
                            </linearGradient>
                        </defs>
                        <rect
                            x="0.5"
                            y="0.5"
                            width="200%"
                            height="200%"
                            rx="0.5em"
                            className="fill-none stroke-1"
                            stroke={`url(#${gradient})`}
                        />
                    </svg>
                )}
                <div
                    aria-hidden="true"
                    data-sf-rail-line="" className={`sf-rail__line w-[var(--sf-rail-line-width,1px)] flex-1 bg-[var(--sf-rail,var(--border))] ${kind === 'dot' ? 'mt-1' : 'mt-[calc(0.5625em-0.5px+var(--spacing)*2)]'}`}
                />
            </div>
            <h2 data-sf-day="" className="sf-day m-0 border-0 pt-0 pb-5 text-xs leading-[1.6] font-semibold tracking-[0.05em] text-muted-foreground uppercase">
                {label}
            </h2>
        </div>
    );
}
export default function FeedStream({
    imageSize,
    items: given,
    page,
    className = '',
    style,
    nextCursor: givenCursor,
    loadingMore = false,
    grouped = true,
    rail,
    childRail,
    dividers = {},
    dividerStyle = 'branch',
    onLoadMore,
    empty = 'No activity yet.',
    ...renderers
}: FeedStreamProps) {
    const read = readPage(page);
    const items = given ?? read.items;
    const nextCursor = givenCursor ?? read.nextCursor;
    // Nodes that join after the first render ease in: Live arrivals at the
    // head, a new page below (ui#30). The first render, and a reset, draw still.
    const ids = items.map((item) => item.id);
    const [drawn, setDrawn] = useState(ids);
    const [arrived, setArrived] = useState<Map<string, Arrival>>(() => new Map());
    // Live arrivals that wait behind the "N new" pill while the reader is
    // scrolled away from the top, so the rows being read never move.
    const [held, setHeld] = useState<Set<string>>(() => new Set());
    const root = useRef<HTMLDivElement>(null);
    if (ids.length !== drawn.length || ids.some((id, i) => id !== drawn[i])) {
        const found = arrivals(drawn, ids);
        const head = [...found].filter(([, kind]) => kind === 'head').map(([id]) => id);
        // Once some wait, every later arrival waits behind them. Reading the
        // DOM here is safe: a node only arrives after the first, mounted render.
        const hold = head.length > 0 && (held.size > 0 || awayFromTop(root.current));
        if (hold) head.forEach((id) => found.delete(id));
        if (hold || held.size > 0) setHeld(new Set([...(hold ? head : []), ...held].filter((id) => ids.includes(id))));
        setDrawn(ids);
        if (found.size > 0) setArrived((now) => new Map([...now, ...found]));
    }
    const shown = held.size > 0 ? items.filter((item) => !held.has(item.id)) : items;
    const days = useFeedDays(shown);
    /** Tapping the pill brings the reader to the top, where the waiting rows ease in. */
    const showNew = () => {
        if (awayFromTop(root.current)) root.current?.scrollIntoView({ block: 'start' });
        setArrived((now) => new Map([...now, ...[...held].map((id) => [id, 'head'] as const)]));
        setHeld(new Set());
    };
    useEffect(() => {
        if (arrived.size === 0) return;
        const settle = setTimeout(() => setArrived(new Map()), ARRIVAL_MS);
        return () => clearTimeout(settle);
    }, [arrived]);
    const arrival = (id: string) => {
        const kind = arrived.get(id);

        return kind ? ARRIVAL_CLASSES[kind] : undefined;
    };
    return (
        <FeedProvider FEED_IMAGE_SIZE={imageSize ?? 'full'}>
            <div
                ref={root}
                data-sf-feed=""
                className={`sf-feed [--spacing:calc(var(--sf-font-size,1rem)/4)] [--text-xs:calc(var(--sf-font-size,1rem)*0.75)] [--text-sm:calc(var(--sf-font-size,1rem)*0.875)] [--text-base:var(--sf-font-size,1rem)] [--sf-gutter-v:var(--sf-gutter,--spacing(8))] [--sf-gap-v:var(--sf-gap,--spacing(3))] [--sf-disc-v:var(--sf-disc,--spacing(8))] [--sf-badge-v:var(--sf-badge,--spacing(3.5))] [--sf-badge-face-v:var(--sf-badge-face,--spacing(4.5))] text-base leading-[1.6] text-muted-foreground ${imageClasses({}, imageSize) ?? ''} ${className}`}
                style={style}
            >
                {held.size > 0 && (
                    // A zero-height sticky row, so the pill floats over the rows being read without moving them.
                    <div className="sf-new sticky top-2 z-10 flex h-0 items-start justify-center">
                        <button
                            type="button"
                            className="sf-new__pill cursor-pointer rounded-full border border-border bg-background px-3 py-1 text-sm leading-[1.6] font-medium text-foreground shadow-sm hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring motion-safe:transition-opacity motion-safe:duration-200 motion-safe:ease-out starting:opacity-0"
                            onClick={showNew}
                        >
                            {held.size} new
                        </button>
                    </div>
                )}
                {!shown.length ? (
                    <div className="sf-empty rounded-lg border border-dashed border-border p-10 text-center text-muted-foreground">
                        {empty}
                    </div>
                ) : (
                    <div role="list">
                        {days.map((day, dayIndex) => (
                            <section key={`${day.label}:${dayIndex}`}>
                                {grouped && day.label !== null && (
                                    <Divider
                                        role="listitem"
                                        label={day.label}
                                        kind={dividerStyle}
                                    />
                                )}
                                {day.items.map((item, i) => (
                                    <div key={item.id} role="listitem" className={arrival(item.id)}>
                                        {dividers[item.id] && (
                                            <Divider
                                                label={dividers[item.id]}
                                                kind={dividerStyle}
                                            />
                                        )}
                                        <FeedNodeView
                                            item={item}
                                            isLast={
                                                dayIndex === days.length - 1 &&
                                                i === day.items.length - 1 &&
                                                !nextCursor
                                            }
                                            rail={rail}
                                            childRail={childRail}
                                            {...renderers}
                                        />
                                    </div>
                                ))}
                            </section>
                        ))}
                        {nextCursor && (
                            <div role="listitem" className="sf-row relative flex items-start gap-(--sf-gap-v)">
                                <div className="sf-rail flex w-(--sf-gutter-v) shrink-0 flex-col items-center self-stretch">
                                    <div
                                        aria-hidden="true"
                                        data-sf-rail-line="" className="sf-rail__line mt-[var(--sf-rail-line-offset,--spacing(1))] w-[var(--sf-rail-line-width,1px)] flex-1 bg-[var(--sf-rail,var(--border))]"
                                    />
                                </div>
                                <button
                                    type="button"
                                    className="sf-more cursor-pointer rounded-md border border-border bg-transparent px-3 py-1.5 text-sm font-medium text-muted-foreground enabled:hover:bg-muted enabled:hover:text-foreground disabled:cursor-default disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ring"
                                    disabled={loadingMore}
                                    onClick={onLoadMore}
                                >
                                    {loadingMore
                                        ? 'Loading…'
                                        : 'Load older activity'}
                                </button>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </FeedProvider>
    );
}
