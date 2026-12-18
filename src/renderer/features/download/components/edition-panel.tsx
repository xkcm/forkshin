import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Gateway, useEditions } from '../gateway';
import { Checkbox, Spinner, Text } from '../host';
import styles from './download-route.module.css';

interface EditionPanelProps {
    gateway: Gateway;
    mbid: string;
    onChoose: (releaseMbid: string, pick: 'auto' | 'manual') => void;
    showSourceOption?: boolean;
}

export const EditionPanel = ({ gateway, mbid, onChoose, showSourceOption }: EditionPanelProps) => {
    const { t } = useTranslation();
    const [isManual, setIsManual] = useState(false);
    const editions = useEditions(gateway, mbid);

    if (editions.isLoading) return <Spinner />;
    if (editions.error) return <Text role="alert">{editions.error.message}</Text>;

    return (
        <div className={styles.panel}>
            <Text fw={500} size="sm">
                {t('forkshin.edition.title')}
            </Text>
            {editions.data?.map((edition) => (
                <button
                    className={styles.option}
                    key={edition.releaseMbid}
                    onClick={() => onChoose(edition.releaseMbid, isManual ? 'manual' : 'auto')}
                    type="button"
                >
                    <Text size="sm">
                        {edition.title}
                        {edition.disambiguation && ` (${edition.disambiguation})`}
                    </Text>
                    <Text size="sm" variant="secondary">
                        {[
                            t('forkshin.tracks', { count: edition.trackCount }),
                            edition.discCount > 1 &&
                                t('forkshin.edition.discs', { count: edition.discCount }),
                            edition.format,
                            edition.year,
                        ]
                            .filter(Boolean)
                            .join(' · ')}
                    </Text>
                </button>
            ))}
            {showSourceOption && (
                <Checkbox
                    checked={isManual}
                    label={t('forkshin.edition.manual')}
                    onChange={(event) => setIsManual(event.currentTarget.checked)}
                />
            )}
        </div>
    );
};
