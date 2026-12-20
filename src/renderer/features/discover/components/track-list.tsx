import { Link } from 'react-router';

import { Gateway } from '../../download/gateway';
import { Text } from '../../download/host';
import { DiscoverItem } from '../api';
import { Cover } from './cover';
import styles from './discover.module.css';
import { DownloadItem, useItemJob } from './download-item';
import { linkOf } from './item-card';
import { PlayItem } from './play-item';

const toLength = (seconds: number) =>
    `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

interface TrackRowProps {
    gateway: Gateway;
    hasCover?: boolean;
    item: DiscoverItem;
    list: DiscoverItem[];
}

const TrackRow = ({ gateway, hasCover, item, list }: TrackRowProps) => {
    const job = useItemJob(gateway, item);
    // Just downloaded; the list itself learns about it a bit later.
    const current =
        job?.state === 'ready' && job.navidromeSongId && !item.navidromeSongId
            ? { ...item, navidromeSongId: job.navidromeSongId }
            : item;
    const link = hasCover ? linkOf(item) : null;

    return (
        <div className={styles.track} data-owned={Boolean(current.navidromeSongId)}>
            <PlayItem gateway={gateway} item={current} list={list} />
            {hasCover && (
                <div className={styles.trackCover}>
                    <Cover kind="track" url={item.coverUrl} />
                </div>
            )}
            <div className={styles.trackMeta}>
                <Text className={styles.trackTitle} fw={500} overflow="hidden">
                    {link ? (
                        <Link className={styles.link} to={link}>
                            {item.title}
                        </Link>
                    ) : (
                        item.title
                    )}
                </Text>
                <Text isMuted overflow="hidden" size="sm">
                    {item.artist}
                </Text>
            </div>
            <DownloadItem gateway={gateway} isCompact item={current} />
            {item.lengthSeconds !== null && (
                <Text isMuted size="sm">
                    {toLength(item.lengthSeconds)}
                </Text>
            )}
        </div>
    );
};

interface TrackListProps {
    gateway: Gateway;
    hasCovers?: boolean;
    items: DiscoverItem[];
}

export const TrackList = ({ gateway, hasCovers, items }: TrackListProps) => (
    <div>
        {items.map((item) => (
            <TrackRow
                gateway={gateway}
                hasCover={hasCovers}
                item={item}
                key={item.ref}
                list={items}
            />
        ))}
    </div>
);
