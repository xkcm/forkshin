import { useTranslation } from 'react-i18next';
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

/** 3890683 as "3.9M". */
const toShort = (count: number) =>
    new Intl.NumberFormat('en', { maximumFractionDigits: 1, notation: 'compact' }).format(count);

interface TrackRowProps {
    gateway: Gateway;
    hasCover?: boolean;
    item: DiscoverItem;
    list: DiscoverItem[];
    /** In a ranking. */
    place?: number;
}

const TrackRow = ({ gateway, hasCover, item, list, place }: TrackRowProps) => {
    const { t } = useTranslation();
    const job = useItemJob(gateway, item);
    // Just downloaded; the list itself learns about it a bit later.
    const current =
        job?.state === 'ready' && job.navidromeSongId && !item.navidromeSongId
            ? { ...item, navidromeSongId: job.navidromeSongId }
            : item;
    const link = hasCover ? linkOf(item) : null;

    return (
        <div className={styles.track} data-owned={Boolean(current.navidromeSongId)}>
            {place && (
                <Text className={styles.place} isMuted>
                    {place}
                </Text>
            )}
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
                    {[
                        item.artist,
                        typeof item.plays === 'number' &&
                            t('forkshin.discover.plays', {
                                count: item.plays,
                                short: toShort(item.plays),
                            }),
                    ]
                        .filter(Boolean)
                        .join(' · ')}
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
    isRanking?: boolean;
    items: DiscoverItem[];
}

export const TrackList = ({ gateway, hasCovers, isRanking, items }: TrackListProps) => (
    <div>
        {items.map((item, index) => (
            <TrackRow
                gateway={gateway}
                hasCover={hasCovers}
                item={item}
                key={item.ref}
                list={items}
                place={isRanking ? index + 1 : undefined}
            />
        ))}
    </div>
);
