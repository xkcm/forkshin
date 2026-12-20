import { useTranslation } from 'react-i18next';

import { useGateway } from '../../download/gateway';
import { Icon, Text } from '../../download/host';
import { useAlbumRating } from '../api';
import styles from './discover.module.css';

/** What people think of an album; nothing when nobody rated it. */
const AlbumRating = ({ artist, title }: { artist: string; title: string }) => {
    const { t } = useTranslation();
    const { data } = useAlbumRating(useGateway(), { artist, title });
    const rating = data?.rating;
    if (!rating) return null;

    const { label, url, value, votes } = rating;
    const text = (
        <Text className={styles.rating} data-rating size="sm">
            <Icon fill="warn" icon="star" size="sm" />
            <b>{value.toFixed(1)}</b>
            <span>{t('forkshin.discover.votes', { count: votes, source: label })}</span>
        </Text>
    );
    return url ? (
        <a className={styles.link} href={url} rel="noreferrer" target="_blank">
            {text}
        </a>
    ) : (
        text
    );
};

export default AlbumRating;
