{{--
    Storyfeed/Body/ItemList: several things, each text or a link. `ordered`
    says whether the sequence means something, so it numbers the list.
    `totalItems` counts the ones not sent, and `more` is where they are.
--}}
@props(['body', 'entity' => null])

@php
    $items = collect($body['items'] ?? [])->filter(fn ($item) => is_string($item) || (is_array($item) && isset($item['label'])));
    $total = $body['totalItems'] ?? null;
    $remaining = is_int($total) ? max($total - $items->count(), 0) : 0;
    $more = $body['more'] ?? null;
    $tag = ($body['ordered'] ?? false) ? 'ol' : 'ul';
@endphp
@if ($items->isNotEmpty())
    <figure {{ $attributes->class('sf-list-block m-0 min-w-0 max-w-144 rounded-lg border border-[var(--sf-well-border,color-mix(in_oklab,var(--color-foreground)_8%,transparent))] bg-[var(--sf-well,color-mix(in_oklab,var(--color-card)_55%,transparent))] shadow-sm dark:shadow-none dark:bg-[var(--sf-well,color-mix(in_oklab,var(--color-foreground)_3%,transparent))] px-4 py-3 [--text-sm:0.875em] [--text-xs:0.75em]') }}>
@if (filled($body['title'] ?? null))
            <figcaption class="sf-list__title mb-1 text-sm font-semibold text-foreground">{{ $body['title'] }}</figcaption>
@endif

        <div class="sf-list__prose prose max-w-none text-[length:var(--text-sm)] [overflow-wrap:anywhere] [--tw-prose-body:var(--muted-foreground)] [--tw-prose-headings:var(--foreground)] [--tw-prose-lead:var(--muted-foreground)] [--tw-prose-links:var(--primary)] [--tw-prose-bold:var(--foreground)] [--tw-prose-counters:var(--muted-foreground)] [--tw-prose-bullets:var(--muted-foreground)] [--tw-prose-hr:var(--border)] [--tw-prose-quotes:var(--foreground)] [--tw-prose-quote-borders:var(--border)] [--tw-prose-captions:var(--muted-foreground)] [--tw-prose-kbd:var(--foreground)] [--tw-prose-code:var(--foreground)] [--tw-prose-pre-code:var(--foreground)] [--tw-prose-pre-bg:var(--muted)] [--tw-prose-th-borders:var(--border)] [--tw-prose-td-borders:var(--border)] [&_table]:text-[length:1em] prose-headings:mt-[1.25em] prose-headings:mb-[0.5em] prose-headings:text-[length:1em] prose-headings:leading-[1.5] prose-h1:font-semibold prose-h2:font-semibold prose-h3:font-medium prose-h4:font-medium [&_h5]:font-medium [&_h6]:font-medium [&_:not(pre)>code]:rounded [&_:not(pre)>code]:bg-muted [&_:not(pre)>code]:px-[0.3em] [&_:not(pre)>code]:py-[0.1em] [&_:not(pre)>code]:font-normal [&_:not(pre)>code]:before:content-none [&_:not(pre)>code]:after:content-none">
            <{{ $tag }} class="sf-list">
@foreach ($items as $item)
                    <li class="sf-list__item">
@php($link = \Storyfeed\Ui\Support\Links::body($item, $entity))
@if ($link !== null)
                            <a href="{{ $link['href'] }}" {{ (new \Illuminate\View\ComponentAttributeBag($link['attributes']))->class('sf-entity relative inline-block py-[max(0px,calc(12px-0.5lh))] -my-[max(0px,calc(12px-0.5lh))] font-medium text-foreground no-underline underline-offset-2 hover:underline') }}>{{ $item['label'] }}</a>
@else
                            {{ is_string($item) ? $item : $item['label'] }}
@endif
                    </li>
@endforeach
            </{{ $tag }}>
        </div>

@if ($remaining > 0 || $more !== null)
            <figcaption class="sf-list__more mt-1 flex gap-2 text-xs text-muted-foreground">
@if ($remaining > 0)
                    <span>{{ __('and :count more', ['count' => $remaining]) }}</span>
@endif
@php($moreLink = \Storyfeed\Ui\Support\Links::body($more, $entity))
@if ($moreLink !== null)
                    <a href="{{ $moreLink['href'] }}" {{ (new \Illuminate\View\ComponentAttributeBag($moreLink['attributes']))->class('sf-entity relative inline-block py-[max(0px,calc(12px-0.5lh))] -my-[max(0px,calc(12px-0.5lh))] font-medium text-foreground no-underline underline-offset-2 hover:underline') }}>{{ $more['label'] ?? $moreLink['href'] }}</a>
@elseif ($more !== null)<span>{{ is_array($more) ? ($more['label'] ?? '') : $more }}</span>
@endif
            </figcaption>
@endif
    </figure>
@endif
