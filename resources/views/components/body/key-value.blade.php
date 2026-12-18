{{--
    Storyfeed/Body/KeyValue: labelled rows under an optional title. A row with
    no value is dropped unless the form gave a word for its absence.
--}}
@props(['body', 'entity' => null])

@php
    $meta = is_array($body['$meta'] ?? null) ? $body['$meta'] : [];
    $disclosure = is_string($body['disclosure'] ?? null) && trim($body['disclosure']) !== '' ? $body['disclosure'] : null;
    $body = \Storyfeed\Body\KeyValue::upgrade($body, is_int($body['$v'] ?? null) ? $body['$v'] : 1);
    $rows = collect($body['items'] ?? [])->filter(fn ($row) => is_array($row) && isset($row['key'])
        && (! (($row['value'] ?? null) === null || ($row['value'] ?? null) === '') || ($row['placeholder'] ?? null) !== null));
@endphp
@if ($rows->isNotEmpty() && ($meta['layout'] ?? null) === 'inline')
    {{-- $meta.layout 'inline' draws the values as one chip, labels sr-only; $meta.strong names the key to emphasise (default: the first). --}}
    @php($strong = $meta['strong'] ?? $rows->first()['key'])
    <div {{ $attributes->class('sf-facts sf-facts--inline block w-full max-w-144 rounded-lg border border-[var(--sf-well-border,color-mix(in_oklab,var(--color-foreground)_8%,transparent))] bg-[var(--sf-well,color-mix(in_oklab,var(--color-card)_55%,transparent))] shadow-sm dark:shadow-none dark:bg-[var(--sf-well,color-mix(in_oklab,var(--color-foreground)_3%,transparent))] px-3 py-1.5 text-sm leading-[1.5] tabular-nums [--text-sm:0.875em] [--text-xs:0.75em]') }}>
        <div class="overflow-hidden"><ul class="m-0 -ml-4 flex list-none flex-wrap items-baseline gap-y-0.5 p-0">
@foreach ($rows->values() as $index => $row)
            @php($value = $row['value'] ?? null)
            @php($text = $value === null || $value === '' ? (string) ($row['placeholder'] ?? '') : (is_bool($value) ? ($value ? __('Yes') : __('No')) : (string) $value))
            <li data-sf-key="{{ $row['key'] }}" @class(["relative max-w-full pl-4 before:absolute before:left-1.5 before:text-muted-foreground/60 before:content-['·']", 'min-w-0 shrink truncate' => in_array($row['key'], (array) ($meta['clamp'] ?? []), true), 'flex-none whitespace-nowrap' => ! in_array($row['key'], (array) ($meta['clamp'] ?? []), true), 'font-semibold text-foreground' => $row['key'] === $strong, 'font-medium text-foreground' => $row['key'] !== $strong && $index === 0, 'text-muted-foreground' => $row['key'] !== $strong && $index !== 0])>@if (! str_starts_with((string) (is_bool($value) ? '' : $value), $row['key'].' '))<span class="sr-only">{{ $row['key'] }}: </span>@endif{{ $text }}</li>
@endforeach
        </ul></div>
    </div>
@elseif ($rows->isNotEmpty())
    <{{ $disclosure !== null ? 'details' : 'figure' }} {{ $attributes->class('sf-facts @container/facts m-0 flex max-w-128 flex-col rounded-lg border border-[var(--sf-well-border,color-mix(in_oklab,var(--color-foreground)_8%,transparent))] bg-[var(--sf-well,color-mix(in_oklab,var(--color-card)_55%,transparent))] shadow-sm dark:shadow-none dark:bg-[var(--sf-well,color-mix(in_oklab,var(--color-foreground)_3%,transparent))] px-3 py-1.5 text-sm leading-[1.5] [--text-sm:0.875em] [--text-xs:0.75em]') }}>
@if ($disclosure !== null)
        <summary class="cursor-pointer rounded-sm py-1 font-medium text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">{{ $disclosure }}</summary>
@endif
@if (filled($body['title'] ?? null))
            <{{ $disclosure !== null ? 'p' : 'figcaption' }} class="border-b border-border pt-0.75 pb-1.25 font-semibold text-foreground">{{ $body['title'] }}</{{ $disclosure !== null ? 'p' : 'figcaption' }}>
@endif
        <dl class="sf-facts__rows m-0 grid grid-cols-[fit-content(40%)_minmax(0,1fr)] @max-[28rem]/facts:grid-cols-1">
@foreach ($rows as $row)
                @php($value = $row['value'] ?? null)
                <div class="sf-facts__row col-span-full grid grid-cols-subgrid items-baseline gap-x-4 gap-y-1 border-b border-border py-0.75 last:border-b-0">
                    <dt class="sf-facts__label [overflow-wrap:anywhere] text-muted-foreground">{{ $row['key'] }}</dt>
@if ($value === null || $value === '')
                        <dd class="sf-facts__value m-0 min-w-0 text-left tabular-nums [overflow-wrap:anywhere] text-foreground"><span class="block max-w-full text-muted-foreground italic">{{ $row['placeholder'] }}</span></dd>
@else
                        @php($text = is_bool($value) ? ($value ? __('Yes') : __('No')) : $value)
@if ($row['verbatim'] ?? false)
                            {{-- Compared, not read: one line, with the whole value on hover. --}}
                            <dd class="sf-facts__value m-0 min-w-0 text-left tabular-nums [overflow-wrap:anywhere] text-foreground {{ $disclosure === null ? 'truncate' : '' }} leading-(--text-sm--line-height) font-mono" title="{{ $text }}">{{ $text }}</dd>
@else
                            <dd class="sf-facts__value m-0 min-w-0 text-left tabular-nums [overflow-wrap:anywhere] text-foreground"><span class="block max-w-full">{{ $text }}</span></dd>
@endif
@endif
                </div>
@endforeach
        </dl>
    </{{ $disclosure !== null ? 'details' : 'figure' }}>
@endif
