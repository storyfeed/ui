import EntityAvatar from './EntityAvatar';
import type { FeedEntity } from '../shared/types';

/**
 * A group's actor strip: its actors' faces, newest first, as one compact
 * overlapping row of 24px avatars, then a "+N" chip for the actors not shown
 * (ui#48). Each face sits above the one to its right, its ring cutting into
 * that face's edge, never its initials. Each is a member row's face once the group
 * is expanded.
 *
 * Build the faces with `actorStrip()` in `shared/actors.ts`.
 */
export default function FeedActorStrip({
    faces,
    overflow = 0,
    toggle,
}: {
    faces: FeedEntity[];
    overflow?: number | null;
    /** When the group can open, the "+N" chip opens and closes it like its own toggle. */
    toggle?: { expanded: boolean; controls: string; label: string; onToggle: () => void } | null;
}) {
    if (!faces.length) return null;
    return (
        <div data-sf-strip="" className="sf-actor-strip isolate mt-2 flex flex-wrap items-center gap-y-1 pl-0.25">
            {faces.map((face, i) => (
                <span key={i} className={`sf-actor-strip__face relative -ml-0.25 flex shrink-0 ${['z-8', 'z-7', 'z-6', 'z-5', 'z-4', 'z-3', 'z-2', 'z-1'][i] ?? 'z-0'}`}>
                    <EntityAvatar entity={face} size="sm" />
                </span>
            ))}
            {!!overflow && toggle ? (
                <button
                    type="button"
                    data-sf-toggle=""
                    aria-label={`+${overflow}, ${toggle.label}`}
                    aria-expanded={toggle.expanded}
                    aria-controls={toggle.controls}
                    className="sf-actor-strip__more -ml-0.25 flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-muted px-1.5 py-0 text-xs font-semibold text-muted-foreground ring-2 ring-background dark:inset-ring dark:inset-ring-white/20 select-none cursor-pointer border-0 font-[inherit] hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                    onClick={toggle.onToggle}
                >
                    +{overflow}
                </button>
            ) : !!overflow && (
                <span
                    role="img"
                    aria-label={`${overflow} more`}
                    className="sf-actor-strip__more -ml-0.25 flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-muted px-1.5 text-xs font-semibold text-muted-foreground ring-2 ring-background dark:inset-ring dark:inset-ring-white/20 select-none"
                >
                    +{overflow}
                </span>
            )}
        </div>
    );
}
