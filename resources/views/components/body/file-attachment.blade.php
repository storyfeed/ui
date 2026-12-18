{{--
    Storyfeed/Body/FileAttachment: an attachment name with its size and media type.
    The entity supplies the resolved URL; the body stores no URL.
    `appearance="chip"` draws it as a bordered chip with a file icon.
--}}
@props(['body', 'entity' => null, 'labeller' => null, 'appearance' => 'text'])

@php
    $size = $body['size'] ?? null;

    if (is_int($size)) {
        $units = ['bytes', 'KB', 'MB', 'GB'];
        $value = $size;
        $unit = 0;

        while ($value >= 1000 && $unit < count($units) - 1) {
            $value /= 1000;
            $unit++;
        }

        $size = ($unit === 0 ? $value : number_format($value, $value < 10 ? 1 : 0, '.', '')).' '.$units[$unit];
    }

    $name = $body['name'] ?? null;
    $parts = collect([\Storyfeed\Ui\Support\FileLabels::label($body, $labeller), is_string($size) ? $size : null])->filter();
@endphp
@if (($name || $parts->isNotEmpty()) && $appearance === 'chip')
    <p {{ $attributes->class('sf-file mx-0 -mt-0.5 mb-0 inline-flex max-w-full items-center gap-2 rounded-md border border-border bg-muted/40 px-2.5 py-1.5 text-xs text-muted-foreground [--text-sm:0.875em] [--text-xs:0.75em]') }}><svg class="size-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2zM14 2v5a1 1 0 0 0 1 1h5M10 9H8M16 13H8M16 17H8" /></svg>{{ $name }}@if ($parts->isNotEmpty())<span class="sf-file__meta">{{ $name ? ' ' : '' }}{{ $parts->implode(' · ') }}</span>@endif</p>
@elseif ($name || $parts->isNotEmpty())
    {{-- The name at body size; its kind and size one step smaller (ui#23). --}}
    <p {{ $attributes->class('sf-file m-0 text-sm text-muted-foreground [--text-sm:0.875em] [--text-xs:0.75em]') }}>{{ $name }}@if ($parts->isNotEmpty())<span class="sf-file__meta text-[calc(0.75em/0.875)] leading-(--text-xs--line-height)">{{ $name ? ' ' : '' }}{{ $parts->implode(' · ') }}</span>@endif</p>
@endif
