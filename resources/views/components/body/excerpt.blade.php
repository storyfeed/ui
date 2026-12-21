@props(['body', 'entity' => null])
@php
    // Core writes `truncated` only when it differs from the default, which was true in v2 only.
    $truncated = array_key_exists('truncated', $body) ? (bool) $body['truncated'] : ($body['$v'] ?? null) === 2;
@endphp
@if (filled($body['text'] ?? null))
    <figure {{ $attributes->class('sf-excerpt-block m-0 min-w-0 max-w-144 rounded-lg border border-[var(--sf-well-border,color-mix(in_oklab,var(--color-foreground)_8%,transparent))] bg-[var(--sf-well,color-mix(in_oklab,var(--color-card)_55%,transparent))] shadow-sm dark:shadow-none px-4 py-3 dark:bg-[var(--sf-well,color-mix(in_oklab,var(--color-foreground)_3%,transparent))] [--text-sm:0.875em] [--text-xs:0.75em]') }}>
        <blockquote class="sf-excerpt m-0 text-sm whitespace-pre-wrap text-muted-foreground italic">{!! e($body['text']).($truncated ? '<span aria-hidden="true">…</span>' : '') !!}</blockquote>
@if (filled($body['from'] ?? null))<figcaption class="sf-excerpt__from mt-1.5 truncate text-xs text-muted-foreground">{{ $body['from'] }}</figcaption>
@endif
    </figure>
@endif
