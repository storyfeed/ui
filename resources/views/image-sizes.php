<?php

// Literal utilities in the Blade kit's existing Tailwind @source path.
return [
    'thumbnail' => '[--sf-image-width:var(--sf-image-size-thumbnail,6rem)] [--sf-image-height:var(--sf-image-size-thumbnail-height,6rem)]',
    'inline' => '[--sf-image-width:var(--sf-image-size-inline,16rem)] [--sf-image-height:var(--sf-image-size-inline-height,12rem)]',
    'card' => '[--sf-image-width:var(--sf-image-size-card,24rem)] [--sf-image-height:var(--sf-image-size-card-height,18rem)]',
    'feature' => '[--sf-image-width:var(--sf-image-size-feature,36rem)] [--sf-image-height:var(--sf-image-size-feature-height,27rem)]',
    'full' => '[--sf-image-width:var(--sf-image-size-full,100%)] [--sf-image-height:var(--sf-image-size-full-height,var(--sf-image-max-h,none))]',
];
