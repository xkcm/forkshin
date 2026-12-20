import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { generatePath, Link, Navigate, useSearchParams } from 'react-router';

import { LibraryActions } from '../../download/components/album-row';
import { EditionPanel } from '../../download/components/edition-panel';
import { describeError } from '../../download/describe-error';
import { Gateway, useGatewayStatus, useJobActions } from '../../download/gateway';
import { AppRoute, Text, toast } from '../../download/host';
import { useAlbum } from '../api';
import AlbumRating from './album-rating';
import { DetailPage } from './detail-page';
import styles from './discover.module.css';
import { DownloadItem, useItemJob } from './download-item';
import { artistLink } from './item-card';
import { DiscoverFrame } from './page';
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

    if (album?.navidromeAlbumId) {
        const albumId = album.navidromeAlbumId;
        return <Navigate replace to={generatePath(AppRoute.LIBRARY_ALBUMS_DETAIL, { albumId })} />;
    }
    return (
        <DetailPage
            coverUrl={album?.coverUrl}
            error={error}
            gateway={gateway}
            header={
                album && (
                    <>
                        <Text>
                            {[
                                album.releaseDate,
                                t('forkshin.tracks', { count: data.tracks.length }),
                            ]
                                .filter(Boolean)
                                .join(' · ')}
                        </Text>
                        <Text fw={600}>
                            <Link
                                className={styles.link}
                                to={artistLink({
                                    artist: album.artist,
                                    navidromeArtistId: album.navidromeArtistId,
                                })}
                            >
                                {album.artist}
                            </Link>
                        </Text>
                        <AlbumRating artist={album.artist} title={album.title} />
                        <div>
                            {job?.state === 'ready' && job.navidromeAlbumId ? (
                                <LibraryActions
                                    item={{
                                        navidromeAlbumId: job.navidromeAlbumId,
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
                        </div>
                    </>
                )
            }
            isLoading={isLoading}
            kind="album"
            title={album?.title}
            type={album?.type ?? t('forkshin.discover.types.Album')}
        >
            {album && (
                <>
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
        </DetailPage>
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
