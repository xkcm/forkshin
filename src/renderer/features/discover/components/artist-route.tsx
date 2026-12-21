import { useTranslation } from 'react-i18next';
import { generatePath, Navigate, useSearchParams } from 'react-router';

import { Empty } from '../../download/components/notice';
import { Gateway } from '../../download/gateway';
import { AppRoute, Text } from '../../download/host';
import { useArtist } from '../api';
import { DetailPage } from './detail-page';
import { ItemRow } from './item-row';
import { MostPlayed } from './most-played';
import { DiscoverFrame } from './page';
import { Releases } from './releases';

const ArtistPage = ({ gateway, query }: { gateway: Gateway; query: string }) => {
    const { t } = useTranslation();
    const { data, error, isLoading } = useArtist(gateway, query);

    if (data?.navidromeArtistId) {
        const albumArtistId = data.navidromeArtistId;
        return (
            <Navigate
                replace
                to={generatePath(AppRoute.LIBRARY_ALBUM_ARTISTS_DETAIL, { albumArtistId })}
            />
        );
    }
    return (
        <DetailPage
            coverUrl={data?.coverUrl}
            error={error}
            gateway={gateway}
            header={
                <Text>{t('forkshin.discover.releaseCount', { count: data?.albums.length })}</Text>
            }
            isLoading={isLoading}
            kind="artist"
            title={data?.name}
            type={t('forkshin.discover.artist')}
        >
            {data && (
                <>
                    <MostPlayed gateway={gateway} query={query} />
                    {!data.albums.length && !data.similar.length && (
                        <Empty icon="search">{t('forkshin.discover.noReleasesYet')}</Empty>
                    )}
                    {data.albums.length > 0 && (
                        <Releases
                            gateway={gateway}
                            items={data.albums}
                            query={query}
                            title={t('forkshin.discover.releases')}
                        />
                    )}
                    {data.similar.length > 0 && (
                        <ItemRow
                            gateway={gateway}
                            section={{
                                id: 'similar',
                                items: data.similar,
                                title: t('forkshin.discover.similar'),
                            }}
                        />
                    )}
                </>
            )}
        </DetailPage>
    );
};

const ArtistRoute = () => {
    const query = useSearchParams()[0].toString();
    return (
        <DiscoverFrame>
            {(gateway) => <ArtistPage gateway={gateway} key={query} query={query} />}
        </DiscoverFrame>
    );
};

export default ArtistRoute;
