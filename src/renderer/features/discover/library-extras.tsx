import { ComponentProps, lazy, Suspense } from 'react';

// Feishin's pages import this file, and what is behind it imports half of Feishin.
const Artist = lazy(() => import('./components/library-artist'));
const Rating = lazy(() => import('./components/album-rating'));
const Songs = lazy(() => import('./components/library-songs'));

/** For Feishin's artist page: what people play the most, and what is not in the library. */
export const ArtistExtras = ({ artist }: { artist?: string }) =>
    artist && (
        <Suspense>
            <Artist artist={artist} />
        </Suspense>
    );

/** For Feishin's album page. */
export const AlbumExtras = ({ artist, title }: { artist?: string; title?: string }) =>
    artist &&
    title && (
        <Suspense>
            <Rating artist={artist} title={title} />
        </Suspense>
    );

/** Around the songs of Feishin's album page: `children` makes its table from what it is given. */
export const AlbumSongs = (props: ComponentProps<typeof Songs>) => (
    <Suspense fallback={props.children({ songs: props.songs })}>
        <Songs {...props} />
    </Suspense>
);
