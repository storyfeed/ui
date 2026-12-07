{{--
    The rail's disc: the verb's glyph, or a dashed ring when it has none.

    The payload's glyph is a TOKEN, such as `shopping-bag`, and this kit ships
    no icon set. A token draws the view `storyfeed::icons.{token}`, so an app
    adds an icon by creating resources/views/vendor/storyfeed/icons/{token}.blade.php;
    a token with no view draws `icons/activity`.

    `intent` is your app's own word, such as `success`, carried onto
    `data-sf-intent` and never interpreted. Publish this view to map your intent values to Tailwind utilities.
--}}
@props(['glyph' => null, 'intent' => null, 'variant' => 'disc', 'renderer' => null])
@php
    $icon = is_string($glyph) && preg_match('/^[A-Za-z0-9_-]+$/', $glyph) === 1 && view()->exists("storyfeed::icons.{$glyph}")
        ? "storyfeed::icons.{$glyph}" : 'storyfeed::icons.activity';
@endphp
<span {{ $attributes->class([
    'sf-icon-slot',
    'sf-icon flex size-[var(--sf-disc,--spacing(8))] shrink-0 items-center justify-center rounded-full border border-border bg-background text-muted-foreground [&_svg]:size-[calc(var(--sf-disc,--spacing(8))*7/16)] data-[sf-intent]:[&_svg]:stroke-[2.25] data-[sf-intent=info]:border-sky-600/40 data-[sf-intent=info]:bg-sky-100 data-[sf-intent=info]:text-sky-700 dark:data-[sf-intent=info]:bg-sky-950 dark:data-[sf-intent=info]:text-sky-300 data-[sf-intent=success]:border-emerald-600/40 data-[sf-intent=success]:bg-emerald-100 data-[sf-intent=success]:text-emerald-700 dark:data-[sf-intent=success]:bg-emerald-950 dark:data-[sf-intent=success]:text-emerald-300 data-[sf-intent=warning]:border-amber-600/40 data-[sf-intent=warning]:bg-amber-100 data-[sf-intent=warning]:text-amber-700 dark:data-[sf-intent=warning]:bg-amber-950 dark:data-[sf-intent=warning]:text-amber-300 data-[sf-intent=danger]:border-red-600/40 data-[sf-intent=danger]:bg-red-100 data-[sf-intent=danger]:text-red-700 dark:data-[sf-intent=danger]:bg-red-950 dark:data-[sf-intent=danger]:text-red-300 data-[sf-intent=neutral]:border-foreground/15 data-[sf-intent=neutral]:text-foreground' => $variant !== 'badge',
    'sf-badge absolute z-30 [--sf-badge-anchor-v:--spacing(3.5)] top-[calc(var(--sf-disc-v)+--spacing(0.5)-(var(--sf-badge-anchor-v)+var(--sf-badge-v))/2)] left-[calc(50%+var(--sf-disc-v)/2-(var(--sf-badge-anchor-v)+var(--sf-badge-v))/2)] flex size-(--sf-badge-v) items-center justify-center rounded-full bg-background text-muted-foreground ring-[length:--spacing(0.375)] ring-background [&_svg]:size-[calc(var(--sf-badge-v)*5/7)]' => $variant === 'badge',
    'sf-icon--blank border-dashed' => $glyph === null,
])->merge(['data-sf-intent' => $variant === 'disc' ? $intent : null, 'data-sf-glyph' => $glyph]) }} aria-hidden="true">
@if ($glyph !== null)
@if ($renderer){!! $renderer($glyph, $variant) !!}
@else
@include($icon)
@endif
@endif</span>
