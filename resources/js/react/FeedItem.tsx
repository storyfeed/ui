import { Fragment, isValidElement, type CSSProperties, type ReactNode } from 'react';
import type { ActivityNode, FeedNode } from '../shared/types';
import type { Rail as RailConfig, RailName } from '../shared/rail';
import { formsIn, resolve, imageOf, Image } from './body';
import FeedHeadline from './FeedHeadline';
import FeedMeta from './FeedMeta';
import FeedMedia from './FeedMedia';
import FeedMediaStrip from './FeedMediaStrip';
import Rail from './Rail';
import { useFeedOptions } from './context';
import { entityLink } from '../shared/link';
import { featuredOf } from '../shared/strip';
import { bodyFrame, iconOf, isMediaObject } from '../shared/body';
import { useRelativeTime } from './useRelativeTime';
export interface FeedRenderProps {
    body?: (props: { node: FeedNode }) => ReactNode;
    annotations?: (props: { node: FeedNode }) => ReactNode;
    time?: (props: { node: FeedNode; label: string }) => ReactNode;
    /** Replaces the disc and badge. */
    marker?: (props: { node: FeedNode; isLast: boolean }) => ReactNode;
    /** Replaces the headline; returning nothing draws no head row. */
    headline?: (props: { node: FeedNode }) => ReactNode;
}
export interface NodeProps extends FeedRenderProps {
    interactive?: boolean;
    collapsed?: boolean | null;
    /** False drops MediaObject bodies from every row and group member: no `.sf-media-object` markup at all. */
    mediaObjects?: boolean;
    isLast?: boolean;
    rail?: RailConfig | RailName | null;
    childRail?: RailConfig | RailName | null;
}
function rendersNothing(node: ReactNode): boolean {
    if (node === null || node === undefined || typeof node === 'boolean') return true;
    if (typeof node === 'string') return !node.trim();
    if (Array.isArray(node)) return node.every(rendersNothing);
    if (isValidElement<{ children?: ReactNode }>(node) && node.type === Fragment) return rendersNothing(node.props.children);
    return false;
}
/** An opted-in heading level, 1 to 6, else null: anything else leaves headlines plain. */
export const headingLevel = (level: unknown): number | null => (Number.isInteger(level) && (level as number) >= 1 && (level as number) <= 6 ? (level as number) : null);

/**
 * The head row around a headline. An empty one draws no row at all. At an
 * opted-in heading level (1 to 6, from `FEED_HEADING_LEVEL`) it is that
 * heading, so screen-reader users can jump between rows; it looks the same
 * either way.
 */
export function FeedHeadRow({ children }: { children?: ReactNode }) {
    const level = headingLevel(useFeedOptions().FEED_HEADING_LEVEL);
    if (rendersNothing(children)) return null;
    if (!level) return <div className="sf-head flex items-baseline gap-3">{children}</div>;
    const Heading = `h${level}` as 'h1';
    return <Heading className="sf-head m-0 flex items-baseline gap-3 [font:inherit]">{children}</Heading>;
}
export function useNodeTime(node: FeedNode, time?: FeedRenderProps['time']) {
    const clock = useRelativeTime(node.published_at);
    // A dateless entry draws no time; an app's own `time` still decides.
    if (time) return time({ node, label: clock.label });
    if (node.published_at === null) return null;
    return (
        <time
            dateTime={node.published_at}
            title={clock.full}
            className="sf-time text-sm text-muted-foreground"
        >
            {clock.label}
        </time>
    );
}
export default function FeedItem({
    item,
    dense = false,
    isLast = false,
    rail,
    time,
    body,
    annotations,
    marker,
    headline,
    mediaObjects = true,
}: NodeProps & { item: ActivityNode; dense?: boolean }) {
    const timestamp = useNodeTime(item, time);
    const { FEED_BODIES: bodies = {}, FEED_IMAGE_SIZE: feedImageSize } = useFeedOptions();
    const reading =
        item.redundant &&
        (item.missing_headline_template || item.missing_headline)
            ? {
                  template: item.missing_headline_template ?? null,
                  headline: item.missing_headline ?? null,
              }
            : {
                  template: item.headline_template,
                  headline: item.headline ?? null,
              };
    // The row draws its featured role's body (storyfeed/storyfeed#76): the object by default, none when `featured` is null.
    const object = featuredOf(item);
    const link = entityLink(object);
    const found = [
        ...formsIn(item.data, 4, bodies),
        ...[...resolve(object?.body, bodies), ...formsIn(object?.data, 4, bodies)].map(
            (found) => ({
                ...found,
                entityLabel: object?.label,
                entityUrl: link?.href,
                entityLink: link,
                entityMedia: object?.media,
            }),
        ),
    ].filter((form) => mediaObjects || !isMediaObject(form.payload));
    // A row shows a picture only when a body asks: an Image naming the icon slot
    // draws as the small thumbnail beside the other bodies, unless the app
    // draws Image bodies itself.
    const lead = found.findIndex(
        (form) => form.component === Image && iconOf(form.payload, (form as any).entityMedia, feedImageSize) !== null,
    );
    const icon = lead === -1 ? null : iconOf(found[lead].payload, (found[lead] as any).entityMedia, feedImageSize);
    const forms = found.filter((_, index) => index !== lead);
    const sample = (item as any).sample?.objects ?? [];
    const tiles = sample
        .map((entity: any) => ({
            image: imageOf(entity),
            href: entityLink(entity)?.href ?? null,
        }))
        .filter((tile: any) => tile.image !== null);
    return (
        <div data-sf-row="" className="sf-row relative flex items-start gap-(--sf-gap-v) [--spacing:calc(var(--sf-font-size,1rem)/4)] [--text-xs:calc(var(--sf-font-size,1rem)*0.75)] [--text-sm:calc(var(--sf-font-size,1rem)*0.875)] [--text-base:var(--sf-font-size,1rem)] [--sf-gutter-v:var(--sf-gutter,--spacing(8))] [--sf-gap-v:var(--sf-gap,--spacing(3))] [--sf-disc-v:var(--sf-disc,--spacing(8))] [--sf-badge-v:var(--sf-badge,--spacing(3.5))] [--sf-badge-face-v:var(--sf-badge-face,--spacing(4.5))] text-base leading-[1.6]">
            <Rail
                faces={item.actor ? [item.actor] : []}
                glyph={item.glyph}
                intent={item.glyph_intent}
                rail={rail}
                lead={(item as { rail?: string | null }).rail}
                dense={dense}
                line={!isLast}
                marker={marker ? (marker({ node: item, isLast }) ?? null) : undefined}
            />
            <div
                data-sf-body=""
                className={`sf-body min-w-0 flex-1 pt-[var(--sf-body-pt,max(0px,calc((var(--sf-disc-v)-1lh)/2)))] [line-height:var(--sf-body-leading)] [color:var(--sf-body-color)] ${
                    isLast ? '' : 'sf-body--spaced pb-[var(--sf-row-gap,--spacing(5))]'
                } ${dense ? 'sf-body--dense' : ''}`}
            >
                {headline ? (
                    <FeedHeadRow>{headline({ node: item })}</FeedHeadRow>
                ) : (
                    <FeedHeadRow>
                        <FeedHeadline
                            {...reading}
                            bindings={item.bindings}
                            entities={item}
                            verb={item.verb}
                        />
                    </FeedHeadRow>
                )}
                <FeedMeta node={item} templates={[reading.template]}>
                    {timestamp}
                </FeedMeta>
                <div
                    className={
                        icon
                            ? 'sf-object-media mt-2 flex items-start gap-3'
                            : 'contents'
                    }
                >
                    {icon && (
                        <FeedMedia
                            image={icon}
                            href={link?.href ?? null}
                            linkAttributes={link?.attributes}
                            label={object?.label}
                            className="mt-0! size-10! shrink-0 rounded-md! [&_img]:size-full! [&_img]:max-w-none! [&_img]:max-h-none! [&_img]:object-cover!"
                        />
                    )}
                    <div className={icon ? 'min-w-0 flex-1' : 'contents'}>
                        {body?.({ node: item })}
                        <FeedMediaStrip tiles={tiles} />
                        {forms.map(
                            (
                                { component: Component, payload, ...entity },
                                i,
                            ) => {
                                // The body's own maximum height, if it sets one (see `bodyFrame()`).
                                const frame = bodyFrame(payload);
                                return (
                                    <div
                                        key={i}
                                        className={[
                                            'sf-body-form mt-2 max-w-176 empty:hidden',
                                            frame.capped && 'max-h-(--sf-body-max-h) overflow-y-auto',
                                        ]
                                            .filter(Boolean)
                                            .join(' ')}
                                        style={frame.style as CSSProperties | undefined}
                                        tabIndex={frame.capped ? 0 : undefined}
                                    >
                                        <Component payload={payload} {...entity} />
                                    </div>
                                );
                            },
                        )}
                    </div>
                </div>
                {annotations?.({ node: item })}
            </div>
        </div>
    );
}
