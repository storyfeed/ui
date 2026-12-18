import type { ComponentType, CSSProperties } from 'react';
import {
    fallbackOf,
    formsIn as discover,
    isTruncated,
    pictureOf,
    resolve as resolveBodies,
} from '../../shared/body';
import { fileLabel } from '../../shared/fileLabels';
import { isRich, renderProse } from '../../shared/prose';
import { readTable, type TableCell } from '../../shared/table';
import { mediaObjectPicture, pictureShape } from '../../shared/picture';
import { readCallToAction } from '../../shared/callToAction';
import { bodyLink, linkProps, ownLink, type ResolvedLink } from '../../shared/link';
import FeedMedia from '../FeedMedia';
import { imageClasses } from '../../shared/body';
import { useFeedOptions } from '../context';
export { imageOf } from '../../shared/body';
export interface BodyProps {
    payload: Record<string, any>;
    entityLabel?: string | null;
    entityUrl?: string | null;
    /** The entity's own link, which a body link without an href goes to. */
    entityLink?: ResolvedLink | null;
    entityMedia?: Record<string, any> | null;
    imagePlacement?: 'beside' | 'below' | 'figure';
    /** FileAttachment only: `chip` draws a bordered chip with a file icon. */
    appearance?: 'text' | 'chip';
}
/** Source characters only; a host highlighter can use the language class. */
export function Code({ payload }: BodyProps) {
    return (
        <figure className="sf-code-block m-0 min-w-0 max-w-144 [--text-sm:0.875em] [--text-xs:0.75em]">
            {typeof payload.title === 'string' && payload.title !== '' && (
                <figcaption className="sf-code__title mb-2 text-sm font-semibold text-foreground">{payload.title}</figcaption>
            )}
            <div className="sf-code__prose prose max-w-none text-[length:var(--text-sm)] [--tw-prose-pre-code:var(--foreground)] [--tw-prose-pre-bg:var(--muted)]">
                <pre className="sf-code m-0 max-h-[var(--sf-prose-max-h,--spacing(96))] overflow-auto rounded-lg px-4 py-3 font-mono text-[length:1em] leading-[1.55] whitespace-pre" tabIndex={0}><code className={typeof payload.language === 'string' && payload.language !== '' ? `language-${payload.language}` : undefined}>{payload.source ?? ''}</code></pre>
            </div>
        </figure>
    );
}
/** Unknown app-owned intents use the neutral note palette. */
export function Callout({ payload }: BodyProps) {
    const intent = ['info', 'success', 'warning', 'danger'].includes(payload.intent) ? payload.intent : 'note';
    return (
        <aside data-sf-intent={intent} className="sf-callout min-w-0 max-w-128 rounded-lg border border-border bg-muted/50 px-3 py-2 text-sm leading-[1.6] text-foreground [overflow-wrap:anywhere] data-[sf-intent=info]:border-sky-500/25 data-[sf-intent=info]:bg-sky-500/5 data-[sf-intent=info]:text-sky-800 dark:data-[sf-intent=info]:bg-sky-500/10 dark:data-[sf-intent=info]:text-sky-200 data-[sf-intent=success]:border-emerald-500/25 data-[sf-intent=success]:bg-emerald-500/5 data-[sf-intent=success]:text-emerald-800 dark:data-[sf-intent=success]:bg-emerald-500/10 dark:data-[sf-intent=success]:text-emerald-200 data-[sf-intent=warning]:border-amber-500/25 data-[sf-intent=warning]:bg-amber-500/5 data-[sf-intent=warning]:text-amber-800 dark:data-[sf-intent=warning]:bg-amber-500/10 dark:data-[sf-intent=warning]:text-amber-200 data-[sf-intent=danger]:border-red-500/25 data-[sf-intent=danger]:bg-red-500/5 data-[sf-intent=danger]:text-red-800 dark:data-[sf-intent=danger]:bg-red-500/10 dark:data-[sf-intent=danger]:text-red-200 [--text-sm:0.875em] [--text-xs:0.75em]">
            {typeof payload.title === 'string' && payload.title !== '' && (
                <p className="sf-callout__title m-0 mb-1 font-semibold">{payload.title}</p>
            )}
            <p className="sf-callout__content m-0 whitespace-pre-wrap">{payload.content ?? ''}</p>
        </aside>
    );
}
/**
 * `Storyfeed/Body/CallToAction`: an optional heading and a sentence or two,
 * then one action, drawn as a button. A lone action draws as the button
 * alone. A `modal` link asks the host's `FEED_LINK` (Inertia's `Link`) to open
 * it in a modal; a plain anchor ignores it.
 */
export function CallToAction({ payload, entityUrl, entityLink }: BodyProps) {
    const { FEED_LINK: Link = 'a' } = useFeedOptions();
    const cta = readCallToAction(payload, ownLink(entityLink, entityUrl));
    if (!cta) return null;
    const action = (className: string) =>
        cta.action && (
            <Link {...linkProps(cta.action, Link)} data-sf-cta-action="" className={className}>
                {cta.action.label}
                <span aria-hidden="true">→</span>
            </Link>
        );
    if (!cta.subject && !cta.content)
        return action('sf-cta__action inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground no-underline hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [--text-sm:0.875em] [--text-xs:0.75em]');
    return (
        <div className="sf-cta mt-1.5 flex min-w-0 max-w-128 flex-col items-start gap-1 rounded-lg border border-[var(--sf-well-border,color-mix(in_oklab,var(--color-foreground)_8%,transparent))] bg-[var(--sf-well,color-mix(in_oklab,var(--color-card)_55%,transparent))] shadow-sm dark:shadow-none dark:bg-[var(--sf-well,color-mix(in_oklab,var(--color-foreground)_3%,transparent))] p-3 [overflow-wrap:anywhere] [--text-sm:0.875em] [--text-xs:0.75em]">
            {cta.subject && (
                <p className="sf-cta__subject m-0 text-sm font-semibold text-foreground">{cta.subject}</p>
            )}
            {cta.content && (
                <p className="sf-cta__content m-0 text-sm leading-[1.6] whitespace-pre-line text-muted-foreground">{cta.content}</p>
            )}
            {action('sf-cta__action inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground no-underline hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring mt-1.5')}
        </div>
    );
}
export function ComponentBody({ payload }: BodyProps) {
    const { FEED_COMPONENTS: registry = {} } = useFeedOptions();
    const Component =
        typeof payload.name === 'string' &&
        Object.hasOwn(registry, payload.name)
            ? registry[payload.name]
            : undefined;
    return Component ? <Component {...(payload.props ?? {})} /> : null;
}
export function Excerpt({ payload }: BodyProps) {
    return payload.text ? (
        <figure className="sf-excerpt-block m-0 min-w-0 max-w-144 rounded-lg border border-[var(--sf-well-border,color-mix(in_oklab,var(--color-foreground)_8%,transparent))] bg-[var(--sf-well,color-mix(in_oklab,var(--color-card)_55%,transparent))] shadow-sm dark:shadow-none px-4 py-3 dark:bg-[var(--sf-well,color-mix(in_oklab,var(--color-foreground)_3%,transparent))] [--text-sm:0.875em] [--text-xs:0.75em]">
            <blockquote className="sf-excerpt m-0 text-sm whitespace-pre-wrap text-muted-foreground italic">
                {payload.text}
                {isTruncated(payload) && <span aria-hidden="true">…</span>}
            </blockquote>
            {payload.from && (
                <figcaption className="sf-excerpt__from mt-1.5 truncate text-xs text-muted-foreground">
                    {payload.from}
                </figcaption>
            )}
        </figure>
    ) : null;
}
/** A body whose type has no renderer: its `$fallback` line, as plain text. */
export function Fallback({ payload }: BodyProps) {
    return (
        <p className="sf-body-fallback m-0 text-sm text-muted-foreground [overflow-wrap:anywhere] [--text-sm:0.875em] [--text-xs:0.75em]">
            {fallbackOf(payload)}
        </p>
    );
}
export function FileAttachment({ payload, appearance }: BodyProps) {
    const { FEED_FILE_LABELLER: labeller, FEED_FILE_APPEARANCE: defaultAppearance = 'text' } = useFeedOptions();
    const kind = fileLabel(
        { name: payload.name ?? null, mediaType: payload.mediaType ?? null },
        labeller,
    );
    let human: string | null = null;
    if (typeof payload.size === 'number') {
        const units = ['bytes', 'KB', 'MB', 'GB'];
        let value = payload.size,
            unit = 0;
        while (value >= 1000 && unit < units.length - 1) {
            value /= 1000;
            unit++;
        }
        human = `${unit === 0 ? value : value.toFixed(value < 10 ? 1 : 0)} ${units[unit]}`;
    }
    const description = [kind, human].filter(Boolean).join(' · ');
    if ((payload.name || description) && (appearance ?? defaultAppearance) === 'chip') {
        return (
            <p className="sf-file mx-0 -mt-0.5 mb-0 inline-flex max-w-full items-center gap-2 rounded-md border border-border bg-muted/40 px-2.5 py-1.5 text-xs text-muted-foreground [--text-sm:0.875em] [--text-xs:0.75em]">
                <svg className="size-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2zM14 2v5a1 1 0 0 0 1 1h5M10 9H8M16 13H8M16 17H8" />
                </svg>
                {payload.name ?? ''}
                {description && (
                    <span className="sf-file__meta">
                        {payload.name ? ' ' : ''}
                        {description}
                    </span>
                )}
            </p>
        );
    }
    return payload.name || description ? (
        // The name at body size; its kind and size one step smaller (ui#23).
        <p className="sf-file m-0 text-sm text-muted-foreground [--text-sm:0.875em] [--text-xs:0.75em]">
            {payload.name ?? ''}
            {description && (
                <span className="sf-file__meta text-[calc(0.75em/0.875)] leading-(--text-xs--line-height)">
                    {payload.name ? ' ' : ''}
                    {description}
                </span>
            )}
        </p>
    ) : null;
}
const PICTURE_CLASSES =
    'block w-auto h-auto object-contain max-w-[min(100%,var(--sf-image-width,100%))] max-h-[min(var(--sf-image-height,var(--sf-image-max-h,none)),var(--sf-image-max-h,var(--sf-image-height,none)))] rounded-lg';
export function Image({ payload, entityMedia }: BodyProps) {
    const { FEED_MEDIA: Media, FEED_IMAGE_LOADING: loading = 'lazy' } = useFeedOptions();
    const caption =
        typeof payload.caption === 'string' ? payload.caption : null;
    // Its own `src`, else the entity's slot it names (see `pictureOf()`).
    const picture = pictureOf(
        { $body: 'Storyfeed/Body/Image', ...payload },
        entityMedia,
    );
    return picture ? (
        <figure className={`sf-image m-0 [--text-sm:0.875em] [--text-xs:0.75em] ${imageClasses(payload) ?? ''}`}>
            {/* A host's media seam draws this picture too; a row's own picture does not navigate. */}
            {Media ? (
                <Media
                    image={picture}
                    href={null}
                    linkAttributes={{}}
                    className={`${PICTURE_CLASSES} ${imageClasses(payload) ?? ''}`.trim()}
                />
            ) : (
            <img
                className="block w-auto h-auto object-contain max-w-[min(100%,var(--sf-image-width,100%))] max-h-[min(var(--sf-image-height,var(--sf-image-max-h,none)),var(--sf-image-max-h,var(--sf-image-height,none)))] rounded-lg"
                src={picture.src}
                alt={picture.alt}
                width={picture.width ?? undefined}
                height={picture.height ?? undefined}
                loading={loading}
            />
            )}
            {caption && (
                <figcaption className="mt-2 text-xs leading-[1.6] text-muted-foreground">
                    {caption}
                </figcaption>
            )}
        </figure>
    ) : null;
}
export function ItemList({ payload, entityUrl, entityLink }: BodyProps) {
    const { FEED_LINK: Link = 'a' } = useFeedOptions();
    // A string leads nowhere; a link goes to its href, or to the entity's own.
    const link = (value: any) => {
        const to = typeof value === 'string' ? null : bodyLink(value, ownLink(entityLink, entityUrl));
        return { label: typeof value === 'string' ? value : value.label, href: to?.href ?? null, props: to ? linkProps(to, Link) : {} };
    };
    const items = (payload.items ?? []).filter(Boolean).map(link);
    if (!items.length) return null;
    const more = payload.more ? link(payload.more) : null;
    const remaining =
        typeof payload.totalItems === 'number'
            ? Math.max(payload.totalItems - items.length, 0)
            : 0;
    const Tag = payload.ordered ? 'ol' : 'ul';
    return (
        <figure className="sf-list-block m-0 min-w-0 max-w-144 rounded-lg border border-[var(--sf-well-border,color-mix(in_oklab,var(--color-foreground)_8%,transparent))] bg-[var(--sf-well,color-mix(in_oklab,var(--color-card)_55%,transparent))] shadow-sm dark:shadow-none dark:bg-[var(--sf-well,color-mix(in_oklab,var(--color-foreground)_3%,transparent))] px-4 py-3 [--text-sm:0.875em] [--text-xs:0.75em]">
            {payload.title && (
                <figcaption className="sf-list__title mb-1 text-sm font-semibold text-foreground">
                    {payload.title}
                </figcaption>
            )}
            <div className="sf-list__prose prose max-w-none text-[length:var(--text-sm)] [overflow-wrap:anywhere] [--tw-prose-body:var(--muted-foreground)] [--tw-prose-headings:var(--foreground)] [--tw-prose-lead:var(--muted-foreground)] [--tw-prose-links:var(--primary)] [--tw-prose-bold:var(--foreground)] [--tw-prose-counters:var(--muted-foreground)] [--tw-prose-bullets:var(--muted-foreground)] [--tw-prose-hr:var(--border)] [--tw-prose-quotes:var(--foreground)] [--tw-prose-quote-borders:var(--border)] [--tw-prose-captions:var(--muted-foreground)] [--tw-prose-kbd:var(--foreground)] [--tw-prose-code:var(--foreground)] [--tw-prose-pre-code:var(--foreground)] [--tw-prose-pre-bg:var(--muted)] [--tw-prose-th-borders:var(--border)] [--tw-prose-td-borders:var(--border)] [&_table]:text-[length:1em] prose-headings:mt-[1.25em] prose-headings:mb-[0.5em] prose-headings:text-[length:1em] prose-headings:leading-[1.5] prose-h1:font-semibold prose-h2:font-semibold prose-h3:font-medium prose-h4:font-medium [&_h5]:font-medium [&_h6]:font-medium [&_:not(pre)>code]:rounded [&_:not(pre)>code]:bg-muted [&_:not(pre)>code]:px-[0.3em] [&_:not(pre)>code]:py-[0.1em] [&_:not(pre)>code]:font-normal [&_:not(pre)>code]:before:content-none [&_:not(pre)>code]:after:content-none">
                <Tag className="sf-list">
                    {items.map((item: any, i: number) => (
                        <li key={i} className="sf-list__item">
                            {item.href ? (
                                <Link
                                    {...item.props}
                                    className="sf-entity relative inline-block py-[max(0px,calc(12px-0.5lh))] -my-[max(0px,calc(12px-0.5lh))] font-medium text-foreground no-underline underline-offset-2 hover:underline"
                                >
                                    {item.label}
                                </Link>
                            ) : (
                                item.label
                            )}
                        </li>
                    ))}
                </Tag>
            </div>
            {!!(remaining || more) && (
                <figcaption className="sf-list__more mt-1 flex gap-2 text-xs text-muted-foreground">
                    {!!remaining && <span>and {remaining} more</span>}
                    {more?.href ? (
                        <Link
                            {...more.props}
                            className="sf-entity relative inline-block py-[max(0px,calc(12px-0.5lh))] -my-[max(0px,calc(12px-0.5lh))] font-medium text-foreground no-underline underline-offset-2 hover:underline"
                        >
                            {more.label}
                        </Link>
                    ) : (
                        more && <span>{more.label}</span>
                    )}
                </figcaption>
            )}
        </figure>
    );
}
/**
 * `Storyfeed/Body/Table`: a standard table inside Typography's `prose`, footer
 * rows in a `<tfoot>`. Cells are plain text that keeps its line breaks, a
 * number, a link, or nothing (drawn as a dash).
 */
export function Table({ payload, entityUrl, entityLink }: BodyProps) {
    const { FEED_LINK: Link = 'a' } = useFeedOptions();
    const table = readTable(payload);
    if (!table) return null;
    const draw = (cell: TableCell) => {
        if (cell === null)
            return <span className="sf-table__empty text-muted-foreground">—</span>;
        if (typeof cell !== 'object') return cell;
        // A link cell goes to its href, or to the entity's own.
        const to = bodyLink(cell, ownLink(entityLink, entityUrl));
        return to ? (
            <Link
                {...linkProps(to, Link)}
                className="sf-entity relative inline-block py-[max(0px,calc(12px-0.5lh))] -my-[max(0px,calc(12px-0.5lh))] font-medium text-foreground no-underline underline-offset-2 hover:underline"
            >
                {cell.label}
            </Link>
        ) : (
            cell.label
        );
    };
    const sections = (
        [
            ['tbody', table.rows],
            ['tfoot', table.footer],
        ] as const
    ).filter(([, rows]) => rows.length);
    return (
        <figure className="sf-table-block m-0 min-w-0 max-w-144 rounded-lg border border-[var(--sf-well-border,color-mix(in_oklab,var(--color-foreground)_8%,transparent))] bg-[var(--sf-well,color-mix(in_oklab,var(--color-card)_55%,transparent))] shadow-sm dark:shadow-none dark:bg-[var(--sf-well,color-mix(in_oklab,var(--color-foreground)_3%,transparent))] px-4 py-3 [--text-sm:0.875em] [--text-xs:0.75em]">
            {table.title && (
                <figcaption className="sf-table__title mb-1 text-sm font-semibold text-foreground">
                    {table.title}
                </figcaption>
            )}
            <div className="sf-table__prose overflow-x-auto prose [&_th]:font-medium [&_th]:text-muted-foreground [&_td]:text-foreground max-w-none text-[length:var(--text-sm)] [overflow-wrap:anywhere] [--tw-prose-body:var(--muted-foreground)] [--tw-prose-headings:var(--foreground)] [--tw-prose-lead:var(--muted-foreground)] [--tw-prose-links:var(--primary)] [--tw-prose-bold:var(--foreground)] [--tw-prose-counters:var(--muted-foreground)] [--tw-prose-bullets:var(--muted-foreground)] [--tw-prose-hr:var(--border)] [--tw-prose-quotes:var(--foreground)] [--tw-prose-quote-borders:var(--border)] [--tw-prose-captions:var(--muted-foreground)] [--tw-prose-kbd:var(--foreground)] [--tw-prose-code:var(--foreground)] [--tw-prose-pre-code:var(--foreground)] [--tw-prose-pre-bg:var(--muted)] [--tw-prose-th-borders:var(--border)] [--tw-prose-td-borders:var(--border)] [&_table]:text-[length:1em] prose-headings:mt-[1.25em] prose-headings:mb-[0.5em] prose-headings:text-[length:1em] prose-headings:leading-[1.5] prose-h1:font-semibold prose-h2:font-semibold prose-h3:font-medium prose-h4:font-medium [&_h5]:font-medium [&_h6]:font-medium [&_:not(pre)>code]:rounded [&_:not(pre)>code]:bg-muted [&_:not(pre)>code]:px-[0.3em] [&_:not(pre)>code]:py-[0.1em] [&_:not(pre)>code]:font-normal [&_:not(pre)>code]:before:content-none [&_:not(pre)>code]:after:content-none [&_table]:my-0 [&_table]:w-full [&_:is(th,td)]:whitespace-pre-line [&_tfoot_td]:font-semibold [&_tfoot_td]:text-foreground" tabIndex={0}>
                <table className="sf-table">
                    {table.headers.length > 0 && (
                        <thead>
                            <tr>
                                {table.headers.map((header, i) => (
                                    <th key={i}>{header}</th>
                                ))}
                            </tr>
                        </thead>
                    )}
                    {sections.map(([Section, rows]) => (
                        <Section key={Section}>
                            {rows.map((row, r) => (
                                <tr key={r}>
                                    {row.map((cell, c) => (
                                        <td key={c}>{draw(cell)}</td>
                                    ))}
                                </tr>
                            ))}
                        </Section>
                    ))}
                </table>
            </div>
        </figure>
    );
}
export function KeyValue({ payload }: BodyProps) {
    const rows = (payload.items ?? [])
        .map((row: any) => ({
            ...row,
            placeholder:
                'placeholder' in row
                    ? row.placeholder
                    : (payload.$v ?? 1) < 2 && 'missing' in row
                      ? row.missing
                      : 'defaultPlaceholder' in payload
                        ? payload.defaultPlaceholder
                        : (payload.$v ?? 1) < 2
                          ? payload.missing
                          : null,
        }))
        .filter(
            (row: any) =>
                !(row.value === null || row.value === '') ||
                row.placeholder != null,
        );
    const text = (value: unknown) =>
        typeof value === 'boolean' ? (value ? 'Yes' : 'No') : String(value);
    if (!rows.length) return null;
    // $meta.layout 'inline' draws the values as one chip, labels sr-only; $meta.strong names the key to emphasise (default: the first).
    if (payload.$meta?.layout === 'inline') {
        const clamp: unknown[] = payload.$meta?.clamp ?? [];
        const strong = payload.$meta?.strong ?? rows[0].key;
        return (
            <div className="sf-facts sf-facts--inline block w-full max-w-144 rounded-lg border border-[var(--sf-well-border,color-mix(in_oklab,var(--color-foreground)_8%,transparent))] bg-[var(--sf-well,color-mix(in_oklab,var(--color-card)_55%,transparent))] shadow-sm dark:shadow-none dark:bg-[var(--sf-well,color-mix(in_oklab,var(--color-foreground)_3%,transparent))] px-3 py-1.5 text-sm leading-[1.5] tabular-nums [--text-sm:0.875em] [--text-xs:0.75em]">
                <div className="overflow-hidden"><ul className="m-0 -ml-4 flex list-none flex-wrap items-baseline gap-y-0.5 p-0">
                    {rows.map((row: any, index: number) => (
                        <li key={row.key} data-sf-key={row.key} className={`relative max-w-full pl-4 before:absolute before:left-1.5 before:text-muted-foreground/60 before:content-['·'] ${clamp.includes(row.key) ? 'min-w-0 shrink truncate' : 'flex-none whitespace-nowrap'} ${row.key === strong ? 'font-semibold text-foreground' : index === 0 ? 'font-medium text-foreground' : 'text-muted-foreground'}`}>
                            {!String(row.value).startsWith(row.key + ' ') && <span className="sr-only">{row.key}: </span>}
                            {row.value === null || row.value === '' ? row.placeholder : text(row.value)}
                        </li>
                    ))}
                </ul></div>
            </div>
        );
    }
    const disclosure = typeof payload.disclosure === 'string' && payload.disclosure.trim() !== '' ? payload.disclosure : null;
    const Container = disclosure ? 'details' : 'figure';
    const Caption = disclosure ? 'p' : 'figcaption';
    return (
        <Container className="sf-facts @container/facts m-0 flex max-w-128 flex-col rounded-lg border border-[var(--sf-well-border,color-mix(in_oklab,var(--color-foreground)_8%,transparent))] bg-[var(--sf-well,color-mix(in_oklab,var(--color-card)_55%,transparent))] shadow-sm dark:shadow-none dark:bg-[var(--sf-well,color-mix(in_oklab,var(--color-foreground)_3%,transparent))] px-3 py-1.5 text-sm leading-[1.5] [--text-sm:0.875em] [--text-xs:0.75em]">
            {disclosure && <summary className="cursor-pointer rounded-sm py-1 font-medium text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">{disclosure}</summary>}
            {payload.title && (
                <Caption className="sf-facts__title border-b border-border pt-0.75 pb-1.25 font-semibold text-foreground">
                    {payload.title}
                </Caption>
            )}
            <dl className="sf-facts__rows m-0 grid grid-cols-[fit-content(40%)_minmax(0,1fr)] @max-[28rem]/facts:grid-cols-1">
                {rows.map((row: any, i: number) => (
                    <div
                        key={i}
                        className="sf-facts__row col-span-full grid grid-cols-subgrid items-baseline gap-x-4 gap-y-1 border-b border-border py-0.75 last:border-b-0"
                    >
                        <dt className="sf-facts__label [overflow-wrap:anywhere] text-muted-foreground">
                            {row.key}
                        </dt>
                        <dd
                            className={`sf-facts__value m-0 min-w-0 text-left text-foreground tabular-nums [overflow-wrap:anywhere]${row.verbatim ? ` sf-facts__value--verbatim leading-(--text-sm--line-height) font-mono${disclosure ? '' : ' truncate'}` : ''}`}
                            title={
                                row.verbatim && typeof row.value === 'string'
                                    ? row.value
                                    : undefined
                            }
                        >
                            {row.value === null || row.value === '' ? (
                                <span className="sf-facts__value--absent block max-w-full text-muted-foreground italic">
                                    {row.placeholder}
                                </span>
                            ) : row.verbatim ? (
                                text(row.value)
                            ) : (
                                <span className="block max-w-full">
                                    {text(row.value)}
                                </span>
                            )}
                        </dd>
                    </div>
                ))}
            </dl>
        </Container>
    );
}
export function MediaObject({
    payload,
    entityUrl,
    entityLink,
    entityMedia,
    imagePlacement,
}: BodyProps) {
    const {
        FEED_LINK: Link = 'a',
        FEED_MEDIA_OBJECT_PLACEMENT: defaultPlacement = 'beside',
    } = useFeedOptions();
    const placement = imagePlacement ?? defaultPlacement;
    // A figure drops the card: subject, full-width picture, unclamped content,
    // footnote, files. The picture keeps the below position and `order` draws the text after it.
    const figure = placement === 'figure';
    // A string leads nowhere; a link goes to its href, or to the entity's own.
    const link = (value: any) => {
        if (!value) return null;
        const to = typeof value === 'string' ? null : bodyLink(value, ownLink(entityLink, entityUrl));
        return { label: typeof value === 'string' ? value : value.label, href: to?.href ?? null, props: to ? linkProps(to, Link) : {} };
    };
    const subject = link(payload.subject);
    const listed =
        'files' in payload
            ? payload.files
            : (payload.$v ?? 1) < 2
              ? payload.attachments
              : [];
    const files = Array.isArray(listed) ? listed : [];
    const picture = mediaObjectPicture(payload.image, entityMedia);
    const footnote = link(payload.footnote);
    // Beside the text, a picture keeps its own shape (see `shared/picture.ts`).
    const shape = pictureShape(payload.image, picture);
    const frame = {
        icon: { wrapper: 'sf-media-object__image w-16 flex-none', media: 'mt-0! size-16! rounded-md! [&_img]:size-full! [&_img]:max-w-none! [&_img]:max-h-none! [&_img]:object-cover!' },
        ratio: { wrapper: 'sf-media-object__image h-16 w-[calc(--spacing(16)*var(--sf-picture-ratio))] flex-none', media: 'mt-0! size-full! max-w-none! aspect-auto! rounded-md! [&_img]:size-full! [&_img]:max-w-none! [&_img]:max-h-none! [&_img]:object-cover!' },
        free: { wrapper: 'sf-media-object__image w-24 flex-none', media: 'mt-0! w-full! max-w-none! rounded-md! [&_img]:h-auto! [&_img]:max-h-32 [&_img]:object-contain!' },
    }[shape.shape];
    if (!subject?.label && !payload.content && !picture && !files.length) {
        return footnote ? (
            <p className="sf-media-object__footnote mt-0.5 mb-0 text-xs leading-[1.6] text-muted-foreground [--text-sm:0.875em] [--text-xs:0.75em]">
                {footnote.href ? (
                    <Link
                        {...footnote.props}
                        className="relative inline-block py-[max(0px,calc(12px-0.5lh))] -my-[max(0px,calc(12px-0.5lh))] font-medium text-foreground underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                    >
                        {footnote.label}
                    </Link>
                ) : (
                    footnote.label
                )}
            </p>
        ) : null;
    }
    return (
        <div className={figure ? 'sf-media-object mt-0 flex min-w-0 max-w-md flex-wrap items-start gap-3 [--text-sm:0.875em] [--text-xs:0.75em]' : 'sf-media-object mt-1.5 flex min-w-0 max-w-128 flex-wrap items-start gap-3 rounded-lg border border-[var(--sf-well-border,color-mix(in_oklab,var(--color-foreground)_8%,transparent))] bg-[var(--sf-well,color-mix(in_oklab,var(--color-card)_55%,transparent))] shadow-sm dark:shadow-none dark:bg-[var(--sf-well,color-mix(in_oklab,var(--color-foreground)_3%,transparent))] p-3 [--text-sm:0.875em] [--text-xs:0.75em]'}>
            {picture && placement === 'beside' && (
                <div
                    className={frame.wrapper}
                    style={
                        shape.shape === 'ratio'
                            ? ({ '--sf-picture-ratio': shape.ratio } as CSSProperties)
                            : undefined
                    }
                >
                    <FeedMedia image={picture} className={frame.media} />
                </div>
            )}
            <div className={figure ? 'sf-media-object__body flex min-w-0 flex-[1_1_--spacing(48)] flex-col gap-0 [overflow-wrap:anywhere]' : 'sf-media-object__body flex min-w-0 flex-[1_1_--spacing(48)] flex-col gap-1 [overflow-wrap:anywhere]'}>
                {subject?.label && (
                    <p className={figure ? 'sf-media-object__subject mt-0 mb-1 text-sm font-semibold text-foreground' : 'sf-media-object__subject m-0 text-sm font-semibold text-foreground'}>
                        {subject.href ? (
                            <Link {...subject.props} data-sf-media-object-link="" className="relative inline-block py-[max(0px,calc(12px-0.5lh))] -my-[max(0px,calc(12px-0.5lh))]">{subject.label}</Link>
                        ) : (
                            subject.label
                        )}
                    </p>
                )}
                {payload.content && (
                    <p className={figure ? 'sf-prose order-2 mt-1.5 mb-0 text-sm leading-[1.6] whitespace-pre-wrap sf-media-object__content text-muted-foreground' : 'sf-prose m-0 text-sm leading-[1.6] whitespace-pre-wrap sf-media-object__content line-clamp-3 text-muted-foreground'}>
                        {payload.content}
                    </p>
                )}
                {picture && figure && (
                    <FeedMedia image={picture} className="mt-0! max-h-72 w-full! max-w-none! rounded-md! border border-border" />
                )}
                {picture && placement === 'below' && (
                    <FeedMedia image={picture} />
                )}
                {!!files.length && (
                    <ul className={figure ? 'sf-media-object__attachments order-4 mt-1.5 mb-0 flex list-none flex-col gap-[max(--spacing(0.5),calc(25px-1lh))] p-0 text-sm' : 'sf-media-object__attachments mt-0.5 mb-0 flex list-none flex-col gap-[max(--spacing(0.5),calc(25px-1lh))] p-0 text-sm'}>
                        {files.map((file: any, i: number) => (
                            <li
                                key={i}
                                className="sf-file m-0 text-muted-foreground"
                            >
                                <Link href={file.href} className="relative inline-block py-[max(0px,calc(12px-0.5lh))] -my-[max(0px,calc(12px-0.5lh))]">
                                    {file.name ?? file.href}
                                </Link>
                                {file.mediaType && (
                                    <span> · {file.mediaType}</span>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
                {footnote && (
                    <p className={figure ? 'sf-media-object__footnote order-3 mt-1 mb-0 text-xs leading-[1.6] text-muted-foreground' : 'sf-media-object__footnote mt-0.5 mb-0 text-xs leading-[1.6] text-muted-foreground'}>
                        {footnote.href ? (
                            <Link {...footnote.props} className="relative inline-block py-[max(0px,calc(12px-0.5lh))] -my-[max(0px,calc(12px-0.5lh))]">{footnote.label}</Link>
                        ) : (
                            footnote.label
                        )}
                    </p>
                )}
            </div>
        </div>
    );
}
export function Prose({ payload }: BodyProps) {
    if (!payload.content) return null;
    return (
        <figure
            className={`sf-prose-block m-0 min-w-0 max-w-144 [--text-sm:0.875em] [--text-xs:0.75em] ${payload.verbatim ? 'sf-prose-block--verbatim' : 'rounded-lg border border-[var(--sf-well-border,color-mix(in_oklab,var(--color-foreground)_8%,transparent))] bg-[var(--sf-well,color-mix(in_oklab,var(--color-card)_55%,transparent))] shadow-sm dark:shadow-none dark:bg-[var(--sf-well,color-mix(in_oklab,var(--color-foreground)_3%,transparent))] px-4 py-3'}`}
        >
            {payload.title && (
                <figcaption className="sf-prose__title mb-2 text-sm font-semibold text-foreground">
                    {payload.title}
                </figcaption>
            )}
            {payload.verbatim ? (
                <pre
                    className="sf-verbatim m-0 max-h-[var(--sf-prose-max-h,--spacing(96))] overflow-auto rounded-lg bg-[var(--sf-code-bg,#18181b)] px-4 py-3 font-mono text-sm leading-[1.55] whitespace-pre-wrap text-[var(--sf-code-fg,#f4f4f5)] dark:bg-[var(--sf-code-bg,#27272a)] [overflow-wrap:anywhere] [&_code]:bg-transparent [&_code]:p-0 [&_code]:font-[inherit] [&_code]:text-inherit"
                    tabIndex={0}
                >
                    <code>{payload.content}</code>
                </pre>
            ) : isRich(payload) ? (
                <div
                    className="sf-rich-text prose max-w-none text-[length:var(--text-sm)] [overflow-wrap:anywhere] [--tw-prose-body:var(--muted-foreground)] [--tw-prose-headings:var(--foreground)] [--tw-prose-lead:var(--muted-foreground)] [--tw-prose-links:var(--primary)] [--tw-prose-bold:var(--foreground)] [--tw-prose-counters:var(--muted-foreground)] [--tw-prose-bullets:var(--muted-foreground)] [--tw-prose-hr:var(--border)] [--tw-prose-quotes:var(--foreground)] [--tw-prose-quote-borders:var(--border)] [--tw-prose-captions:var(--muted-foreground)] [--tw-prose-kbd:var(--foreground)] [--tw-prose-code:var(--foreground)] [--tw-prose-pre-code:var(--foreground)] [--tw-prose-pre-bg:var(--muted)] [--tw-prose-th-borders:var(--border)] [--tw-prose-td-borders:var(--border)] [&_table]:text-[length:1em] prose-headings:mt-[1.25em] prose-headings:mb-[0.5em] prose-headings:text-[length:1em] prose-headings:leading-[1.5] prose-h1:font-semibold prose-h2:font-semibold prose-h3:font-medium prose-h4:font-medium [&_h5]:font-medium [&_h6]:font-medium [&_:not(pre)>code]:rounded [&_:not(pre)>code]:bg-muted [&_:not(pre)>code]:px-[0.3em] [&_:not(pre)>code]:py-[0.1em] [&_:not(pre)>code]:font-normal [&_:not(pre)>code]:before:content-none [&_:not(pre)>code]:after:content-none [&_li:has(>input)]:list-none [&_li>input]:my-0 [&_li>input]:-ms-[1.5em] [&_li>input]:me-[0.5em] [&_[align=center]]:text-center [&_[align=right]]:text-right [&_pre]:max-h-[var(--sf-prose-max-h,--spacing(96))] [&_pre]:overflow-auto"
                    dangerouslySetInnerHTML={{ __html: renderProse(payload) }}
                />
            ) : (
                <p
                    className="sf-prose m-0 text-sm leading-[1.6] whitespace-pre-wrap [overflow-wrap:anywhere]">
                    {payload.content}
                </p>
            )}
        </figure>
    );
}
const FORMS: Record<string, ComponentType<BodyProps>> = Object.fromEntries(
    Object.entries({
        Component: ComponentBody,
        KeyValue,
        Excerpt,
        FileAttachment,
        File: FileAttachment,
        Prose,
        ItemList,
        Image,
        MediaObject,
        Table,
        CallToAction,
        Code,
        Callout,
    }).map(([name, component]) => [`Storyfeed/Body/${name}`, component]),
);
type Bodies = Readonly<Record<string, ComponentType<BodyProps>>>;
/**
 * An app's renderer for a type wins over the kit's own, as a published Blade
 * view does. With neither, a body's `$fallback` line stands in for it.
 */
const rendererFor = (
    name: string,
    payload: Record<string, any>,
    bodies: Bodies,
) =>
    Object.hasOwn(bodies, name)
        ? bodies[name]
        : Object.hasOwn(FORMS, name)
          ? FORMS[name]
          : fallbackOf(payload) !== null
            ? Fallback
            : undefined;
export const formsIn = (data: unknown, depth = 4, bodies: Bodies = {}) =>
    discover(
        data,
        depth,
        (name, payload) => rendererFor(name, payload, bodies) !== undefined,
    ).map(({ name, payload }) => ({
        component: rendererFor(name, payload, bodies)!,
        payload,
    }));
export const resolve = (body: unknown, bodies: Bodies = {}) =>
    resolveBodies(
        body,
        (name, payload) => rendererFor(name, payload, bodies) !== undefined,
    ).map(({ name, payload }) => ({
        component: rendererFor(name, payload, bodies)!,
        payload,
    }));
