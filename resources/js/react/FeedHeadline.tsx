import { Fragment, useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import type {
    FeedEntities,
    FeedEntity,
    FeedPhrase,
    FeedRole,
    FeedSingularRole,
} from '../shared/types';
import EntityLink from './EntityLink';
import { fadeChanged } from '../shared/motion';
import { useFeedOptions } from './context';
import { isViewer, you, VIEWER_CLASSES } from '../shared/viewer';
import type { FeedViewer } from '../shared/viewer';
export function EntityList({
    entities,
    overflow = 0,
    viewer = null,
    first = false,
}: {
    entities: FeedEntity[];
    overflow?: number;
    /** The page's reader, named "You" (ui#75). */
    viewer?: FeedViewer | null;
    /** Whether the list opens the sentence. */
    first?: boolean;
}) {
    return (
        <>
            {entities.map((entity, i) => (
                <Fragment key={`${entity.type}:${entity.id}:${i}`}>
                    {isViewer(viewer, entity) ? (
                        <span data-sf-subject="" className={VIEWER_CLASSES}>{you(first && i === 0)}</span>
                    ) : (
                        <EntityLink entity={entity} subject />
                    )}
                    {overflow === 0 && i === entities.length - 2
                        ? ' and '
                        : i < entities.length - 1
                          ? ', '
                          : ''}
                </Fragment>
            ))}
            {overflow > 0 ? <> and <span data-sf-part="more">{overflow}</span> more</> : ''}
        </>
    );
}
export interface HeadlineProps {
    template: string | null;
    headline?: string | null;
    entities: FeedEntities;
    sample?: Partial<Record<FeedRole, FeedEntity[]>>;
    distinct?: Partial<Record<FeedRole, number>>;
    count?: number;
    verb: string | null;
    aggregate?: boolean;
    /** Literal values for named tokens; rendered as plain text, never as markup. */
    bindings?: Record<string, string> | null;
    /** A day summary's per-verb phrases, read after its actors when it has no grammar of its own. */
    phrases?: FeedPhrase[] | null;
    phrasesTruncated?: boolean;
}
/** What list and count tokens read: the node's own aggregate, or one summary phrase's. */
type Source = Pick<FeedPhrase, 'sample' | 'distinct'> & { count?: number };
const roles = [
    'actor',
    'object',
    'target',
    'context',
    'instrument',
    'origin',
    'result',
    'location',
    'generator',
];
export default function FeedHeadline({
    template,
    headline,
    entities,
    sample = {},
    distinct = {},
    count = 0,
    verb,
    aggregate,
    bindings,
    phrases,
    phrasesTruncated,
}: HeadlineProps) {
    const { FEED_VIEWER: viewer = null, headlineText = (text: string) => text } = useFeedOptions();
    // `first` says whether the template opens the sentence, where "You" is capitalised.
    const parse = (template: string, { sample = {}, distinct = {}, count = 0 }: Source, first = true): ReactNode[] =>
        template
            .split(/(:[a-z_]+)/g)
            .filter(Boolean)
            .map((segment, i) => {
                const role = segment.slice(1);
                let part: ReactNode = segment;
                if (
                    segment.startsWith(':') &&
                    roles.includes(role) &&
                    isViewer(viewer, entities[role as FeedSingularRole])
                )
                    part = <span data-sf-subject="" className={VIEWER_CLASSES}>{you(first && i === 0)}</span>;
                else if (segment.startsWith(':') && roles.includes(role))
                    part = (
                        <EntityLink
                            entity={entities[role as FeedSingularRole] ?? null}
                            fallback={role === 'actor' ? 'Someone' : undefined}
                            subject
                        />
                    );
                else if (
                    segment.startsWith(':') &&
                    roles.some((r) => `${r}s` === role)
                ) {
                    const list = sample[role as FeedRole] ?? [];
                    part = (
                        <EntityList
                            entities={list}
                            viewer={viewer}
                            first={first && i === 0}
                            overflow={Math.max(
                                0,
                                (distinct[role as FeedRole] ?? 0) - list.length,
                            )}
                        />
                    );
                } else if (segment === ':count') part = <span data-sf-part="count">{count}</span>;
                else if (segment === ':others')
                    part = <><span data-sf-part="others">{Math.max(0, (distinct.actors ?? 0) - (sample.actors ?? []).length)}</span> others</>;
                else if (
                    segment.startsWith(':') &&
                    bindings &&
                    Object.hasOwn(bindings, segment.slice(1))
                )
                    // A bound value is literal: no text hook, no re-split (core v0.24).
                    part = String(bindings[segment.slice(1)]);
                else part = headlineText(segment);
                return <Fragment key={i}>{part}</Fragment>;
            });
    const shownPhrases = template || headline ? [] : (phrases ?? []);
    // A day summary reads as its actors, then each verb's phrase in order:
    // "Jasper shipped Manifest and pitched Manifest to Laracon US 2026".
    // Truncated phrases end "and N more", counting the activities left over.
    const more = phrasesTruncated ? Math.max(0, count - shownPhrases.reduce((sum, phrase) => sum + phrase.count, 0)) : 0;
    let content: ReactNode;
    if (template) content = parse(template, { sample, distinct, count });
    else if (shownPhrases.length > 0)
        content = (
            <>
                {parse(':actors', { sample, distinct, count })}
                {shownPhrases.map((phrase, i) => (
                    <Fragment key={i}>
                        {i === 0 ? ' ' : i === shownPhrases.length - 1 && more === 0 ? ' and ' : ', '}
                        {phrase.headline_template ? parse(phrase.headline_template, phrase, false) : headlineText(phrase.headline ?? phrase.verb)}
                    </Fragment>
                ))}
                {more > 0 ? <> and <span data-sf-part="more">{more}</span> more</> : ''}
            </>
        );
    else if (headline) content = headlineText(headline);
    else
        content =
            (aggregate ? (
                <> <span data-sf-part="count">{count}</span> activities </>
            ) : (
                <>
                    {isViewer(viewer, entities.actor) ? (
                        <span data-sf-subject="" className={VIEWER_CLASSES}>{you(true)}</span>
                    ) : (
                        <EntityLink
                            entity={entities.actor ?? null}
                            fallback="Someone"
                            subject
                        />
                    )}
                    {verb && ' ' + verb}
                    {entities.object && (
                        <>
                            {' '}
                            <EntityLink entity={entities.object} subject />
                        </>
                    )}
                </>
            ));
    // A number that changes in place fades in on its own (ui#30).
    const root = useRef<HTMLSpanElement>(null);
    useLayoutEffect(() => fadeChanged(root.current));
    return (
        <span ref={root} data-sf-headline="" className="sf-headline leading-[1.6] text-pretty text-muted-foreground [overflow-wrap:anywhere]">
            {content}
        </span>
    );
}
