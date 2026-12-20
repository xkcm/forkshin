import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Gateway } from '../../download/gateway';
import { Button, Text, TextTitle } from '../../download/host';
import { useArtistTop } from '../api';
import styles from './discover.module.css';
import { ItemRow } from './item-row';
import { TrackList } from './track-list';

const SHORT = 5;

/** What people play the most of an artist. */
export const MostPlayed = ({ gateway, query }: { gateway: Gateway; query: string }) => {
    const { t } = useTranslation();
    const { data } = useArtistTop(gateway, query);
    const [isLong, setIsLong] = useState(false);
    if (!data) return null;
    const { albums, label, tracks } = data;

    return (
        <>
            {tracks.length > 0 && (
                <section className={styles.section}>
                    <div className={styles.sectionHeader}>
                        <TextTitle fw={700} order={3}>
                            {t('forkshin.discover.topTracks')}
                        </TextTitle>
                        <Text isMuted size="sm">
                            {label}
                        </Text>
                    </div>
                    <TrackList
                        gateway={gateway}
                        hasCovers
                        isRanking
                        items={isLong ? tracks : tracks.slice(0, SHORT)}
                    />
                    {tracks.length > SHORT && (
                        <div>
                            <Button
                                onClick={() => setIsLong(!isLong)}
                                size="compact-sm"
                                variant="subtle"
                            >
                                {t(`forkshin.discover.${isLong ? 'showLess' : 'showMore'}`)}
                            </Button>
                        </div>
                    )}
                </section>
            )}
            {albums.length > 0 && (
                <ItemRow
                    gateway={gateway}
                    section={{ id: 'top', items: albums, title: t('forkshin.discover.topAlbums') }}
                />
            )}
        </>
    );
};
