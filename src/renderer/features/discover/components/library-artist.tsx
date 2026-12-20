import { useTranslation } from 'react-i18next';

import { Gateway, useGateway, useGatewayStatus } from '../../download/gateway';
import { toQuery, useArtist } from '../api';
import styles from './discover.module.css';
import { MostPlayed } from './most-played';
import { Releases } from './releases';

const Content = ({ artist, gateway }: { artist: string; gateway: Gateway }) => {
    const { t } = useTranslation();
    const query = toQuery({ artist });
    const { data } = useArtist(gateway, query);
    const missing = data?.albums.filter((album) => !album.navidromeAlbumId) ?? [];

    return (
        <div className={styles.details} data-discover>
            <MostPlayed gateway={gateway} query={query} />
            {missing.length > 0 && (
                <Releases
                    gateway={gateway}
                    items={missing}
                    query={query}
                    title={t('forkshin.discover.missing')}
                />
            )}
        </div>
    );
};

/** Goes under what Feishin shows of an artist. Says nothing when there is no gateway. */
const LibraryArtist = ({ artist }: { artist: string }) => {
    const gateway = useGateway();
    const { data } = useGatewayStatus(gateway);
    if (!gateway.isSupported || !data?.features.discover) return null;
    return <Content artist={artist} gateway={gateway} key={artist} />;
};

export default LibraryArtist;
