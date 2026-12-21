import { Fragment, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { generatePath, Link, Navigate, useSearchParams } from 'react-router';

import { LibraryActions } from '../../download/components/album-row';
import { EditionPanel } from '../../download/components/edition-panel';
import { describeError } from '../../download/describe-error';
import { Gateway, useGatewayStatus, useJobActions } from '../../download/gateway';
import {
    AppRoute,
    formatDurationString,
    formatPartialIsoDateUTC,
    Group,
    Icon,
    PlayTextButton,
    Separator,
    Text,
    toast,
} from '../../download/host';
import { toQuery, useAlbum, useArtist } from '../api';
import { AlbumContent } from './album-content';
import AlbumRating from './album-rating';
import { DetailPage } from './detail-page';
import styles from './discover.module.css';
import { DownloadItem, useItemJob } from './download-item';
import { artistLink } from './item-card';
import { ItemRow } from './item-row';
import { DiscoverFrame } from './page';
import { usePlayItem } from './play-item';

/** An album that does not have to be in the library. */
const AlbumPage = ({ gateway, query }: { gateway: Gateway; query: string }) => {
    const { t } = useTranslation();
    const { data, error, isLoading } = useAlbum(gateway, query);
    const { data: status } = useGatewayStatus(gateway);
    const { download } = useJobActions(gateway);
    const [isChoosing, setIsChoosing] = useState(false);
    const album = data?.album;
    const job = useItemJob(gateway, album);
    const { play, playing } = usePlayItem(gateway);
    const artist = useArtist(gateway, toQuery({ artist: album?.artist ?? '' }), Boolean(album));
    const more = artist.data?.albums.filter(({ title }) => title !== album?.title) ?? [];
    const seconds = data?.tracks.reduce((sum, track) => sum + (track.lengthSeconds ?? 0), 0) ?? 0;
    const isPlaying = data?.tracks.some(({ ref }) => ref === playing);
    const sample = isPlaying
        ? data?.tracks.find(({ ref }) => ref === playing)
        : data?.tracks.find(({ hasPreview }) => hasPreview);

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
                        <Group gap="xs">
                            <Text isNoSelect>♫ </Text>
                            {[
                                album.releaseDate && formatPartialIsoDateUTC(album.releaseDate),
                                t('entity.trackWithCount', { count: data.tracks.length }),
                                seconds > 0 && formatDurationString(seconds * 1000),
                            ]
                                .filter(Boolean)
                                .map((part, index) => (
                                    <Fragment key={index}>
                                        {index > 0 && (
                                            <Text isMuted isNoSelect>
                                                <Separator />
                                            </Text>
                                        )}
                                        <Text fw={400}>{part}</Text>
                                    </Fragment>
                                ))}
                        </Group>
                        <Text fw={500}>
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
                        <Group gap="md">
                            {sample && (
                                <PlayTextButton onClick={() => play(sample, data.tracks)}>
                                    <Group gap="sm" wrap="nowrap">
                                        <Icon
                                            icon={isPlaying ? 'mediaPause' : 'mediaPlay'}
                                            size="lg"
                                        />
                                        {t('forkshin.discover.preview')}
                                    </Group>
                                </PlayTextButton>
                            )}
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
                        </Group>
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
                            isFlush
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
                    <AlbumContent gateway={gateway} {...data} />
                    {more.length > 0 && (
                        <ItemRow
                            gateway={gateway}
                            section={{
                                id: 'more',
                                items: more,
                                title: t('page.albumDetail.moreFromArtist'),
                            }}
                        />
                    )}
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
