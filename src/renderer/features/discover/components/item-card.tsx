import { generatePath, Link } from 'react-router';

import { Gateway } from '../../download/gateway';
import { AppRoute, Text } from '../../download/host';
import { DiscoverItem, toQuery } from '../api';
import { DISCOVER_ROUTE } from '../constants';
import { Cover } from './cover';
import styles from './discover.module.css';
import { PlayItem } from './play-item';

/** Where an item leads: to the library when it is there, else to its page here. */
export const linkOf = ({ album, artist, kind, navidromeAlbumId, ref, title }: DiscoverItem) => {
    if (navidromeAlbumId) {
        return generatePath(AppRoute.LIBRARY_ALBUMS_DETAIL, { albumId: navidromeAlbumId });
    }
    if (kind === 'artist') return `${DISCOVER_ROUTE}/artist?${toQuery({ artist, ref })}`;
    if (kind === 'album') return `${DISCOVER_ROUTE}/album?${toQuery({ artist, ref, title })}`;
    return album ? `${DISCOVER_ROUTE}/album?${toQuery({ artist, title: album })}` : null;
};

interface ItemCardProps {
    gateway: Gateway;
    item: DiscoverItem;
    list: DiscoverItem[];
}

export const ItemCard = ({ gateway, item, list }: ItemCardProps) => {
    const { artist, coverUrl, kind, releaseDate, title, type } = item;
    const link = linkOf(item);
    const cover = <Cover kind={kind} url={coverUrl} />;
    const details = [releaseDate?.slice(0, 4), type].filter(Boolean).join(' · ');

    return (
        <div className={styles.card}>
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
                {title}
            </Text>
            {kind !== 'artist' && (
                <Text isMuted overflow="hidden" size="sm">
                    <Link
                        className={styles.link}
                        to={`${DISCOVER_ROUTE}/artist?${toQuery({ artist })}`}
                    >
                        {artist}
                    </Link>
                </Text>
            )}
            {details && (
                <Text isMuted overflow="hidden" size="xs">
                    {details}
                </Text>
            )}
        </div>
    );
};
