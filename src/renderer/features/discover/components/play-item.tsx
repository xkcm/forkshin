import { useTranslation } from 'react-i18next';

import { Gateway } from '../../download/gateway';
import { ActionIcon, LibraryItem, Play, usePlayer } from '../../download/host';
import { DiscoverItem } from '../api';
import { stopPreview, usePreview } from '../preview';

interface PlayItemProps {
    className?: string;
    gateway: Gateway;
    item: DiscoverItem;
    /** What plays after it. */
    list?: DiscoverItem[];
}

/** Plays what is in the library in full, and a sample of other tracks. */
export const PlayItem = ({ className, gateway, item, list }: PlayItemProps) => {
    const { t } = useTranslation();
    const player = usePlayer();
    const { playing, toggle } = usePreview(gateway);
    const { hasPreview, navidromeAlbumId, navidromeSongId, title } = item;
    const isPlaying = playing === item.ref;
    const libraryId = item.kind === 'album' ? navidromeAlbumId : navidromeSongId;
    if (!libraryId && !hasPreview) return null;

    const label = libraryId
        ? t('forkshin.discover.playSong', { title })
        : t(`forkshin.discover.${isPlaying ? 'pausePreview' : 'playPreview'}`, { title });
    const play = () => {
        if (!libraryId) return toggle(item, list);
        stopPreview();
        return player.addToQueueByFetch(
            gateway.serverId,
            [libraryId],
            item.kind === 'album' ? LibraryItem.ALBUM : LibraryItem.SONG,
            Play.NOW,
        );
    };

    return (
        <div className={className} data-playing={isPlaying}>
            <ActionIcon
                aria-label={label}
                icon={isPlaying ? 'mediaPause' : 'mediaPlay'}
                onClick={play}
                radius="xl"
                tooltip={{ label }}
                variant={libraryId ? 'filled' : 'default'}
            />
        </div>
    );
};
