import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { Gateway } from '../../download/gateway';
import { TextTitle } from '../../download/host';
import { useArtist } from '../api';
import { Cover } from './cover';
import styles from './discover.module.css';
import { ItemCard } from './item-card';
import { ItemRow } from './item-row';
import { DiscoverFrame, Page } from './page';

const ArtistPage = ({ gateway, query }: { gateway: Gateway; query: string }) => {
    const { t } = useTranslation();
    const { data, error, isLoading } = useArtist(gateway, query);

    return (
        <Page error={error} gateway={gateway} hasBack isLoading={isLoading}>
            {data && (
                <>
                    <div className={styles.hero}>
                        <div className={styles.heroCover}>
                            <Cover kind="artist" url={data.coverUrl} />
                        </div>
                        <div className={styles.heroMeta}>
                            <TextTitle fw={800} order={1}>
                                {data.name}
                            </TextTitle>
                        </div>
                    </div>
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
                    <section className={styles.section}>
                        <TextTitle fw={700} order={3}>
                            {t('forkshin.discover.albums')}
                        </TextTitle>
                        <div className={styles.grid}>
                            {data.albums.map((item) => (
                                <ItemCard
                                    gateway={gateway}
                                    item={item}
                                    key={item.ref}
                                    list={data.albums}
                                />
                            ))}
                        </div>
                    </section>
                </>
            )}
        </Page>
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
