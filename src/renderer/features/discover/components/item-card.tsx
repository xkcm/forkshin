import { generatePath, Link } from 'react-router';

import { Gateway } from '../../download/gateway';
import { AppRoute, Icon, Text } from '../../download/host';
import { DiscoverItem, Rating, toQuery, usePrefetchAlbum } from '../api';
import { DISCOVER_ROUTE } from '../constants';
import { Cover } from './cover';
import styles from './discover.module.css';
import { PlayItem } from './play-item';

export const artistLink = ({
    artist,
    navidromeArtistId,
    ref,
}: Pick<DiscoverItem, 'artist' | 'navidromeArtistId'> & { ref?: string }) =>
    navidromeArtistId
        ? generatePath(AppRoute.LIBRARY_ALBUM_ARTISTS_DETAIL, { albumArtistId: navidromeArtistId })
        : `${DISCOVER_ROUTE}/artist?${toQuery({ artist, ref })}`;

/** Where an item leads: to the library when it is there, else to its page here. */
export const linkOf = (item: DiscoverItem) => {
    const { album, artist, kind, navidromeAlbumId, ref, title } = item;
    if (navidromeAlbumId) {
        return generatePath(AppRoute.LIBRARY_ALBUMS_DETAIL, { albumId: navidromeAlbumId });
    }
    if (kind === 'artist') return artistLink(item);
    if (kind === 'album') return `${DISCOVER_ROUTE}/album?${toQuery({ artist, ref, title })}`;
    return album ? `${DISCOVER_ROUTE}/album?${toQuery({ artist, title: album })}` : null;
};

interface ItemCardProps {
    gateway: Gateway;
    item: DiscoverItem;
    list: DiscoverItem[];
    rating?: Rating;
}

export const ItemCard = ({ gateway, item, list, rating }: ItemCardProps) => {
    const { artist, coverUrl, kind, releaseDate, title, type } = item;
    const link = linkOf(item);
    const prefetch = usePrefetchAlbum(gateway);
    const cover = <Cover kind={kind} url={coverUrl} />;
    const details = [releaseDate?.slice(0, 4), type].filter(Boolean).join(' · ');

    return (
        <div
            className={styles.card}
            onPointerEnter={() => {
                if (kind === 'album' && !item.navidromeAlbumId) {
                    prefetch(toQuery({ artist, ref: item.ref, title }));
                }
            }}
        >
            <div className={styles.coverBox}>
                {link ? (
                    <Link aria-label={title} to={link}>
                        {cover}
                    </Link>
                ) : (
                    cover
                )}
                <PlayItem className={styles.play} gateway={gateway} item={item} list={list} />
            </div>
            <Text fw={600} overflow="hidden" size="sm">
                {link ? (
                    <Link className={styles.link} to={link}>
                        {title}
                    </Link>
                ) : (
                    title
                )}
            </Text>
            {kind !== 'artist' && (
                <Text isMuted overflow="hidden" size="sm">
                    <Link
                        className={styles.link}
                        // Without the ref, which is the one of the album.
                        to={artistLink({ artist, navidromeArtistId: item.navidromeArtistId })}
                    >
                        {artist}
                    </Link>
                </Text>
            )}
            {(details || rating) && (
                <Text className={styles.rating} isMuted size="xs">
                    {details && <span>{details}</span>}
                    {rating && (
                        <>
                            <Icon fill="warn" icon="star" size="xs" />
                            <span>{rating.value.toFixed(1)}</span>
                        </>
                    )}
                </Text>
            )}
        </div>
    );
};
