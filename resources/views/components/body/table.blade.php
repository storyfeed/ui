{{--
    Storyfeed/Body/Table: a standard table inside Typography's `prose`, footer
    rows in a `<tfoot>`. Cells are plain text that keeps its line breaks, a
    number, a link, or nothing (drawn as a dash).
--}}
@props(['body', 'entity' => null])

@php($table = \Storyfeed\Ui\Support\TableBody::read($body))
@if ($table !== null)
    <figure {{ $attributes->class('sf-table-block m-0 min-w-0 max-w-144 rounded-lg border border-[var(--sf-well-border,color-mix(in_oklab,var(--color-foreground)_8%,transparent))] bg-[var(--sf-well,color-mix(in_oklab,var(--color-card)_55%,transparent))] shadow-sm dark:shadow-none dark:bg-[var(--sf-well,color-mix(in_oklab,var(--color-foreground)_3%,transparent))] px-4 py-3 [--text-sm:0.875em] [--text-xs:0.75em]') }}>
@if ($table['title'] !== null)
        <figcaption class="sf-table__title mb-1 text-sm font-semibold text-foreground">{{ $table['title'] }}</figcaption>
@endif
        <div class="sf-table__prose overflow-x-auto prose [&_th]:font-medium [&_th]:text-muted-foreground [&_td]:text-foreground max-w-none text-[length:var(--text-sm)] [overflow-wrap:anywhere] [--tw-prose-body:var(--muted-foreground)] [--tw-prose-headings:var(--foreground)] [--tw-prose-lead:var(--muted-foreground)] [--tw-prose-links:var(--primary)] [--tw-prose-bold:var(--foreground)] [--tw-prose-counters:var(--muted-foreground)] [--tw-prose-bullets:var(--muted-foreground)] [--tw-prose-hr:var(--border)] [--tw-prose-quotes:var(--foreground)] [--tw-prose-quote-borders:var(--border)] [--tw-prose-captions:var(--muted-foreground)] [--tw-prose-kbd:var(--foreground)] [--tw-prose-code:var(--foreground)] [--tw-prose-pre-code:var(--foreground)] [--tw-prose-pre-bg:var(--muted)] [--tw-prose-th-borders:var(--border)] [--tw-prose-td-borders:var(--border)] [&_table]:text-[length:1em] prose-headings:mt-[1.25em] prose-headings:mb-[0.5em] prose-headings:text-[length:1em] prose-headings:leading-[1.5] prose-h1:font-semibold prose-h2:font-semibold prose-h3:font-medium prose-h4:font-medium [&_h5]:font-medium [&_h6]:font-medium [&_:not(pre)>code]:rounded [&_:not(pre)>code]:bg-muted [&_:not(pre)>code]:px-[0.3em] [&_:not(pre)>code]:py-[0.1em] [&_:not(pre)>code]:font-normal [&_:not(pre)>code]:before:content-none [&_:not(pre)>code]:after:content-none [&_table]:my-0 [&_table]:w-full [&_:is(th,td)]:whitespace-pre-line [&_tfoot_td]:font-semibold [&_tfoot_td]:text-foreground" tabindex="0">
            <table class="sf-table">
@if ($table['headers'] !== [])
                <thead><tr>@foreach ($table['headers'] as $header)<th>{{ $header }}</th>@endforeach</tr></thead>
@endif
@foreach (['tbody' => $table['rows'], 'tfoot' => $table['footer']] as $section => $rows)
@if ($rows !== [])
                <{{ $section }}>
@foreach ($rows as $row)
                    <tr>@foreach ($row as $cell)<td>@php($link = is_array($cell) ? \Storyfeed\Ui\Support\Links::body($cell, $entity) : null)@if ($link !== null)<a href="{{ $link['href'] }}" {{ (new \Illuminate\View\ComponentAttributeBag($link['attributes']))->class('sf-entity relative inline-block py-[max(0px,calc(12px-0.5lh))] -my-[max(0px,calc(12px-0.5lh))] font-medium text-foreground no-underline underline-offset-2 hover:underline') }}>{{ $cell['label'] }}</a>@elseif (is_array($cell)){{ $cell['label'] }}@elseif ($cell === null)<span class="sf-table__empty text-muted-foreground">—</span>@else{{ $cell }}@endif</td>@endforeach</tr>
@endforeach
                </{{ $section }}>
@endif
@endforeach
            </table>
        </div>
    </figure>
@endif
