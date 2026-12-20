import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';

import { LibraryActions } from '../../download/components/album-row';
import { EditionPanel } from '../../download/components/edition-panel';
import { describeError } from '../../download/describe-error';
import { Gateway, useGatewayStatus, useJobActions } from '../../download/gateway';
import { Group, Text, TextTitle, toast } from '../../download/host';
import { toQuery, useAlbum } from '../api';
import { DISCOVER_ROUTE } from '../constants';
import { Cover } from './cover';
import styles from './discover.module.css';
import { DownloadItem, useItemJob } from './download-item';
import { DiscoverFrame, Page } from './page';
import { TrackList } from './track-list';

/** An album that does not have to be in the library. */
const AlbumPage = ({ gateway, query }: { gateway: Gateway; query: string }) => {
    const { t } = useTranslation();
    const { data, error, isLoading } = useAlbum(gateway, query);
    const { data: status } = useGatewayStatus(gateway);
    const { download } = useJobActions(gateway);
    const [isChoosing, setIsChoosing] = useState(false);
    const album = data?.album;
    const job = useItemJob(gateway, album);
    const owned = job?.state === 'ready' && job.navidromeAlbumId ? job : album;

    return (
        <Page error={error} gateway={gateway} hasBack isLoading={isLoading}>
            {album && (
                <>
                    <div className={styles.hero}>
                        <div className={styles.heroCover}>
                            <Cover kind="album" url={album.coverUrl} />
                        </div>
                        <div className={styles.heroMeta}>
                            {album.type && <Text size="sm">{album.type}</Text>}
                            <TextTitle fw={800} order={1}>
                                {album.title}
                            </TextTitle>
                            <Text isMuted>
                                <Link
                                    className={styles.link}
                                    to={`${DISCOVER_ROUTE}/artist?${toQuery({ artist: album.artist })}`}
                                >
                                    {album.artist}
                                </Link>
                                {[
                                    '',
                                    album.releaseDate,
                                    t('forkshin.tracks', { count: data.tracks.length }),
                                ]
                                    .filter((part) => part !== null)
                                    .join(' · ')}
                            </Text>
                            <Group gap="xs">
                                {owned?.navidromeAlbumId ? (
                                    <LibraryActions
                                        item={{
                                            navidromeAlbumId: owned.navidromeAlbumId,
                                            navidromeSongId: null,
                                        }}
                                        serverId={gateway.serverId}
                                    />
                                ) : (
                                    <DownloadItem
                                        gateway={gateway}
                                        item={album}
                                        onClick={() => setIsChoosing(!isChoosing)}
                                    />
                                )}
                            </Group>
                        </div>
                    </div>
                    {isChoosing && album.downloadId && (
                        <EditionPanel
                            gateway={gateway}
                            mbid={album.downloadId}
                            onChoose={(releaseMbid, options) => {
                                setIsChoosing(false);
                                download.mutate(
                                    {
                                        kind: 'album',
                                        mbid: album.downloadId!,
                                        releaseMbid,
                                        ...options,
                                    },
                                    {
                                        onError: (failure) =>
                                            toast.error({
                                                message: describeError(failure, gateway, t),
                                            }),
                                    },
                                );
                            }}
                            providers={
                                status?.features.chooseProvider ? status.providers : undefined
                            }
                            showSourceOption
                        />
                    )}
                    <TrackList gateway={gateway} items={data.tracks} />
                </>
            )}
        </Page>
    );
};

const AlbumRoute = () => {
    const query = useSearchParams()[0].toString();
    return (
        <DiscoverFrame>
            {(gateway) => <AlbumPage gateway={gateway} key={query} query={query} />}
        </DiscoverFrame>
    );
};

export default AlbumRoute;
