import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';

import { Empty } from '../../download/components/notice';
import { Gateway } from '../../download/gateway';
import { useDiscover } from '../api';
import styles from './discover.module.css';
import { ItemCard } from './item-card';
import { DiscoverFrame, Page } from './page';
import { TrackList } from './track-list';

/** One section in full: a playlist as a list of tracks, anything else as a grid. */
const SectionPage = ({ gateway }: { gateway: Gateway }) => {
    const { t } = useTranslation();
    const { sectionId } = useParams();
    const page = useDiscover(gateway);
    const section = page.data?.sections.find(({ id }) => id === sectionId);
    const items = section?.items ?? [];

    return (
        <Page
            error={page.error}
            gateway={gateway}
            hasBack
            isLoading={page.isLoading}
            title={section?.title ?? t('forkshin.discover.title')}
        >
            {page.data && !section && <Empty icon="search">{t('forkshin.noResults')}</Empty>}
            {items[0]?.kind === 'track' ? (
                <TrackList gateway={gateway} hasCovers items={items} />
            ) : (
                <div className={styles.grid}>
                    {items.map((item) => (
                        <ItemCard gateway={gateway} item={item} key={item.ref} list={items} />
                    ))}
                </div>
            )}
        </Page>
    );
};

const SectionRoute = () => (
    <DiscoverFrame>{(gateway) => <SectionPage gateway={gateway} />}</DiscoverFrame>
);

export default SectionRoute;
