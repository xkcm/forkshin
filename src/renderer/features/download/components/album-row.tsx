import { ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { generatePath, Link } from 'react-router';

import { AppRoute, Button, Group, Icon, LibraryItem, Play, Text, usePlayer } from '../host';
import styles from './download-route.module.css';

interface AlbumRowProps {
    actions: ReactNode;
    artist: string;
    children: ReactNode;
    coverUrl: string;
    title: string;
}

export const AlbumRow = ({ actions, artist, children, coverUrl, title }: AlbumRowProps) => {
    const [hasCover, setHasCover] = useState(true);

    return (
        <div className={styles.row}>
            <div className={styles.cover}>
                {hasCover ? (
                    <img alt="" loading="lazy" onError={() => setHasCover(false)} src={coverUrl} />
                ) : (
                    <Icon color="muted" icon="album" size="xl" />
                )}
            </div>
            <div className={styles.meta}>
                <Text fw={500} overflow="hidden">
                    {title}
                </Text>
                <Text overflow="hidden" size="sm" variant="secondary">
                    {artist}
                </Text>
                {children}
            </div>
            <Group gap="xs" wrap="nowrap">
                {actions}
            </Group>
        </div>
    );
};

export const LibraryActions = ({ albumId, serverId }: { albumId: string; serverId: string }) => {
    const { t } = useTranslation();
    const player = usePlayer();

    return (
        <>
            <Button
                component={Link}
                to={generatePath(AppRoute.LIBRARY_ALBUMS_DETAIL, { albumId })}
                variant="subtle"
            >
                {t('forkshin.action.open')}
            </Button>
            <Button
                leftSection={<Icon icon="mediaPlay" />}
                onClick={() =>
                    player.addToQueueByFetch(serverId, [albumId], LibraryItem.ALBUM, Play.NOW)
                }
                variant="filled"
            >
                {t('forkshin.action.play')}
            </Button>
        </>
    );
};
