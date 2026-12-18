<?php

namespace Storyfeed\Ui\Support;

use Closure;
use Illuminate\Support\Collection;
use Storyfeed\Support\Entity;
use Storyfeed\Support\FeedItem;
use Storyfeed\Support\Headline;

/** Group singular tokens belong to core's explicit pinned slots. */
final class GroupHeadline
{
    private function __construct(private FeedItem $group) {}

    public static function of(FeedItem $group): self
    {
        return new self($group);
    }

    public function template(): ?string
    {
        return $this->group->headline()->template();
    }

    public function isFallback(): bool
    {
        return $this->group->headline()->isFallback() && $this->phrases()->isEmpty();
    }

    /**
     * A day summary (`axis: "summary"`, core v0.11's digest) with no sentence
     * of its own reads as its actors, then each verb's phrase in order, ending
     * "and N more" activities when phrases were cut. Current core no longer
     * emits phrases; a payload that carries them still reads.
     *
     * @return Collection<int, Headline|string> Each phrase, then the "N more" words
     */
    private function phrases(): Collection
    {
        $phrases = $this->group->get('phrases');
        if (! $this->group->headline()->isFallback() || ! is_array($phrases)) {
            return collect();
        }

        // Each phrase reads its own sample and totals, through core's reader.
        $phrases = collect($phrases)->flatMap(fn (mixed $phrase): array => is_array($phrase) ? [FeedItem::of([
            'kind' => 'group',
            'verb' => $phrase['verb'] ?? null,
            'count' => $phrase['count'] ?? 0,
            'headline_template' => $phrase['headline_template'] ?? null,
            'headline' => $phrase['headline'] ?? null,
            'sample' => $phrase['sample'] ?? [],
            'distinct' => $phrase['distinct'] ?? [],
        ])] : [])->values();
        if ($phrases->isEmpty()) {
            return collect();
        }

        $more = $this->group->get('phrases_truncated') === true ? max(0, $this->group->count() - $phrases->sum(fn (FeedItem $phrase): int => $phrase->count())) : 0;

        return collect([new Headline($this->group, ':actors', null)])
            // An unregistered phrase names its verb.
            ->concat($phrases->map(fn (FeedItem $phrase): Headline => $phrase->headline()->isFallback() ? new Headline($phrase, null, $phrase->verb() ?? '') : $phrase->headline()))
            ->concat($more > 0 ? [trans_choice('storyfeed::feed.more', $more, ['count' => $more])] : []);
    }

    /**
     * The phrases' sentence: actors, a space, then "A, B and C".
     *
     * @template T
     *
     * @param  Collection<int, T>  $parts
     * @param  Closure(string): T  $join
     * @return Collection<int, T>
     */
    private static function sentence(Collection $parts, Closure $join): Collection
    {
        $and = __('storyfeed::feed.and');
        $last = $parts->count() - 1;

        return $parts->flatMap(fn (mixed $part, int $index): array => match (true) {
            $index === 0 => [$part],
            $index === 1 => [$join(' '), $part],
            $index === $last => [$join(' '.(is_string($and) ? $and : 'and').' '), $part],
            default => [$join(', '), $part],
        })->values();
    }

    /** @return Collection<int, array<string, mixed>> */
    public function segments(): Collection
    {
        $template = $this->template();
        if ($template === null && ($phrases = $this->phrases())->isNotEmpty()) {
            $text = fn (string $text): array => [['type' => 'text', 'text' => $text]];

            return self::sentence($phrases->map(fn (Headline|string $part): array => is_string($part) ? $text($part) : $part->segments()->all()), $text)->collapse()->values();
        }
        if ($template === null) {
            return $this->group->headline()->segments();
        }

        $parts = preg_split('/(:[a-z_]+)/', $template, flags: PREG_SPLIT_DELIM_CAPTURE | PREG_SPLIT_NO_EMPTY) ?: [];

        return collect($parts)->flatMap(function (string $part): array {
            if (preg_match('/^:(actor|object|target|context|instrument|origin|result|location|generator)$/', $part, $match) !== 1) {
                return (new Headline($this->group, $part, null))->segments()->all();
            }

            $pinned = $this->group->entity($match[1]);

            return [['type' => 'entity', 'role' => $match[1], 'entity' => $pinned, 'text' => $pinned?->toString() ?? Entity::placeholder($match[1])]];
        })->values();
    }

    /**
     * @param  (Closure(Entity): string)|null  $entity
     * @param  (Closure(string): string)|null  $text  Draws text segments only (ui#97), on a core that supports it.
     */
    public function toHtml(?Closure $entity = null, ?Closure $text = null): string
    {
        $template = $this->template();
        if ($template === null && ($phrases = $this->phrases())->isNotEmpty()) {
            return self::sentence($phrases->map(fn (Headline|string $part): string => is_string($part) ? e($part) : HeadlineText::draw($part, $entity, $text)), e(...))->implode('');
        }
        if ($template === null) {
            return HeadlineText::draw($this->group->headline(), $entity, $text);
        }

        $draw = $entity ?? fn (Entity $entity): string => $entity->toHtml();
        $parts = preg_split('/(:[a-z_]+)/', $template, flags: PREG_SPLIT_DELIM_CAPTURE | PREG_SPLIT_NO_EMPTY) ?: [];

        return collect($parts)->map(function (string $part) use ($draw, $text): string {
            if (preg_match('/^:(actor|object|target|context|instrument|origin|result|location|generator)$/', $part, $match) !== 1) {
                return HeadlineText::draw(new Headline($this->group, $part, null), $draw, $text);
            }

            $pinned = $this->group->entity($match[1]);
            if ($pinned !== null) {
                return $draw($pinned);
            }

            $fallback = $match[1] === 'actor' ? 'Someone' : 'something';
            $translated = __($fallback);
            $label = is_string($translated) ? $translated : $fallback;

            // An anonymous actor is drawn as an actor; any other unpinned role stays a placeholder.
            return $match[1] === 'actor'
                ? '<span data-sf-subject class="sf-entity sf-entity--anonymous font-semibold text-muted-foreground">'.e($label).'</span>'
                : '<span data-sf-subject class="sf-entity sf-entity--unknown font-medium text-foreground italic">'.e($label).'</span>';
        })->implode('');
    }
}
