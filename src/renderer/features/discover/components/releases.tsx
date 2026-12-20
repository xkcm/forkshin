import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Gateway } from '../../download/gateway';
import {
    ActionIcon,
    Icon,
    SegmentedControl,
    Text,
    TextInput,
    TextTitle,
} from '../../download/host';
import { DiscoverItem, useArtistRatings } from '../api';
import styles from './discover.module.css';
import { ItemCard } from './item-card';

const ALL = 'all';
/** In this order; what else there is comes after them. */
const TYPES = ['Album', 'EP', 'Single'];
const rankOf = (type: string) => (TYPES.includes(type) ? TYPES.indexOf(type) : TYPES.length);
/** Without accents and case, so that "zolc" finds "Żółć". */
const simplify = (text: string) =>
    text.normalize('NFD').replace(/\p{M}/gu, '').replace(/ł/gi, 'l').toLowerCase();

interface ReleasesProps {
    gateway: Gateway;
    items: DiscoverItem[];
    query: string;
    title: string;
}

/** Albums, EPs and singles of an artist, to search and to filter by type. */
export const Releases = ({ gateway, items, query, title }: ReleasesProps) => {
    const { t } = useTranslation();
    const { data } = useArtistRatings(gateway, query);
    const [search, setSearch] = useState('');
    const [type, setType] = useState(ALL);

    const types = [...new Set(items.flatMap((item) => item.type ?? []))].sort(
        (a, b) => rankOf(a) - rankOf(b),
    );
    const words = simplify(search).split(/\s+/);
    const shown = items.filter(
        (item) =>
            (type === ALL || item.type === type) &&
            words.every((word) => simplify(item.title).includes(word)),
    );

    return (
        <section className={styles.section}>
            <TextTitle fw={700} order={3}>
                {title}
            </TextTitle>
            <div className={styles.filters}>
                <TextInput
                    aria-label={t('forkshin.discover.searchReleases')}
                    className={styles.search}
                    leftSection={<Icon icon="search" />}
                    onChange={(event) => setSearch(event.currentTarget.value)}
                    placeholder={t('forkshin.discover.searchReleases')}
                    radius="xl"
                    rightSection={
                        search && (
                            <ActionIcon
                                aria-label={t('forkshin.discover.clear')}
                                icon="x"
                                onClick={() => setSearch('')}
                                size="sm"
                                variant="transparent"
                            />
                        )
                    }
                    value={search}
                />
                {types.length > 1 && (
                    <SegmentedControl
                        data={[
                            { label: t('forkshin.discover.allTypes'), value: ALL },
                            ...types.map((name) => ({
                                label: t(`forkshin.discover.types.${name}`, { defaultValue: name }),
                                value: name,
                            })),
                        ]}
                        onChange={setType}
                        size="sm"
                        value={type}
                    />
                )}
            </div>
            {shown.length ? (
                <div className={styles.grid}>
                    {shown.map((item) => (
                        <ItemCard
                            gateway={gateway}
                            item={item}
                            key={item.ref}
                            list={items}
                            rating={data?.ratings[item.ref]}
                        />
                    ))}
                </div>
            ) : (
                <Text isMuted>{t('forkshin.discover.noReleases')}</Text>
            )}
        </section>
    );
};
