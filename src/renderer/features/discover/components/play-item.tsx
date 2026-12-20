import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { Gateway } from '../../download/gateway';
import { ActionIcon, LibraryItem, Play, usePlayer } from '../../download/host';
import { DiscoverItem } from '../api';
import { stopPreview, usePreview } from '../preview';

interface PlayItemProps {
    className?: string;
    gateway: Gateway;
    /** Like the buttons in tables. */
    isPlain?: boolean;
    item: DiscoverItem;
    /** What plays after it. */
    list?: DiscoverItem[];
}

const libraryIdOf = ({ kind, navidromeAlbumId, navidromeSongId }: DiscoverItem) =>
    kind === 'album' ? navidromeAlbumId : navidromeSongId;

/** Plays what is in the library in full, and a sample of other tracks. */
export const usePlayItem = (gateway: Gateway) => {
    const player = usePlayer();
    const { playing, toggle } = usePreview(gateway);
    const { serverId } = gateway;
    const play = useCallback(
        (item: DiscoverItem, list?: DiscoverItem[]) => {
            const id = libraryIdOf(item);
            if (!id) return item.hasPreview ? toggle(item, list) : undefined;
            stopPreview();
            return player.addToQueueByFetch(
                serverId,
                [id],
                item.kind === 'album' ? LibraryItem.ALBUM : LibraryItem.SONG,
                Play.NOW,
            );
        },
        [player, serverId, toggle],
    );
    return { play, playing };
};

/** Plays what is in the library in full, and a sample of other tracks. */
export const PlayItem = ({ className, gateway, isPlain, item, list }: PlayItemProps) => {
    const { t } = useTranslation();
    const { play, playing } = usePlayItem(gateway);
    const { hasPreview, title } = item;
    const isPlaying = playing === item.ref;
    const libraryId = libraryIdOf(item);
    if (!libraryId && !hasPreview) return null;

    const label = libraryId
        ? t('forkshin.discover.playSong', { title })
        : t(`forkshin.discover.${isPlaying ? 'pausePreview' : 'playPreview'}`, { title });

    return (
        <div className={className} data-playing={isPlaying}>
            <ActionIcon
                aria-label={label}
                icon={isPlaying ? 'mediaPause' : 'mediaPlay'}
                onClick={() => play(item, list)}
                radius="xl"
                size={isPlain ? 'xs' : undefined}
                tooltip={{ label }}
                variant={isPlain ? 'subtle' : libraryId ? 'filled' : 'default'}
            />
        </div>
    );
};
