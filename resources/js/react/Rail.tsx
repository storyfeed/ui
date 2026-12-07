import type { ReactNode } from 'react';
import type { FeedEntity } from '../shared/types';
import type { Rail as RailConfig, RailName } from '../shared/rail';
import { leading, rail as parseRail, railFor, withoutSecondary } from '../shared/rail';
import EntityAvatar from './EntityAvatar';
import FeedIcon from './FeedIcon';
export default function Rail({
    faces,
    glyph,
    intent,
    rail,
    lead,
    dense = false,
    line = true,
    marker,
}: {
    faces: FeedEntity[];
    glyph: string | null;
    intent?: string | null;
    rail?: RailConfig | RailName | null;
    /** The row's own payload `rail`: 'actor' | 'activity' leads the disc. */
    lead?: string | null;
    dense?: boolean;
    line?: boolean;
    /** Replaces the disc and badge when not undefined. */
    marker?: ReactNode;
}) {
    const configured = leading(
        parseRail(rail ?? (dense ? 'activity-only' : 'actor-only')),
        lead,
    );
    const slots = railFor(dense ? withoutSecondary(configured) : configured, {
        actors: faces.length,
        glyph: Boolean(glyph),
    });
    const disc =
        slots.disc === 'actor' && faces.length > 1 ? (
            // A diagonal pair inside one disc's square (ui#25): the first actor in
            // front at the bottom-right, where the badge sits, the second behind.
            <div className="sf-avatars @container/pair relative size-(--sf-disc-v) shrink-0">
                {faces.slice(0, 2).map((face, i) => (
                    <span
                        key={`${face.type}:${face.id}:${i}`}
                        className={i === 0 ? 'sf-avatars__face absolute right-0 bottom-0 z-10 flex size-[calc(var(--sf-disc-v)*2/3)] @max-[1.5rem]/pair:size-full' : 'sf-avatars__face absolute top-0 left-0 flex size-[calc(var(--sf-disc-v)*2/3)] @max-[1.5rem]/pair:hidden'}
                    >
                        <EntityAvatar entity={face} size="pair" />
                    </span>
                ))}
            </div>
        ) : slots.disc === 'actor' ? (
            <EntityAvatar entity={faces[0] ?? null} size="md" />
        ) : slots.disc === 'activity' ? (
            <FeedIcon icon={glyph} intent={intent} />
        ) : (
            <span
                className="sf-icon flex size-[var(--sf-disc,--spacing(8))] shrink-0 items-center justify-center rounded-full border border-border bg-background text-muted-foreground [&_svg]:size-[calc(var(--sf-disc,--spacing(8))*7/16)] sf-icon--blank border-dashed"
                aria-hidden="true"
            />
        );
    return (
        <div data-sf-rail="" className="sf-rail box-content flex w-(--sf-gutter-v) shrink-0 flex-col items-center self-stretch">
            {marker !== undefined ? marker : <div className="sf-rail__disc relative flex w-(--sf-disc-v) shrink-0 [&:has(>.sf-avatars)>.sf-badge]:[--sf-badge-v:calc(var(--sf-badge,--spacing(3.5))*11/14)] [&:has(>.sf-avatars)>.sf-badge]:[--sf-badge-anchor-v:--spacing(2.75)] [&:has(>.sf-avatars)>.sf-badge_svg]:size-[calc(var(--sf-badge-v)*8/11)]">
                {disc}
                {slots.badge === 'activity' ? (
                    <FeedIcon icon={glyph} variant="badge" />
                ) : slots.badge === 'actor' ? (
                    <EntityAvatar entity={faces[0] ?? null} size="badge" />
                ) : null}
            </div>}
            {line && (
                <div
                    aria-hidden="true"
                    data-sf-rail-line="" className="sf-rail__line mt-[var(--sf-rail-line-offset,--spacing(1))] w-[var(--sf-rail-line-width,1px)] flex-1 bg-[var(--sf-rail,var(--border))]"
                />
            )}
        </div>
    );
}
