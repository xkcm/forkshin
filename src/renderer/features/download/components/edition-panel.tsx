import { useTranslation } from 'react-i18next';

import { describeError } from '../describe-error';
import { Gateway, useEditions } from '../gateway';
import { Spinner, Text } from '../host';
import { DownloadOptions, useDownloadOptions } from './download-options';
import styles from './download-route.module.css';

interface EditionPanelProps {
    gateway: Gateway;
    /** Where there is no cover beside it to line up with. */
    isFlush?: boolean;
    mbid: string;
    onChoose: (releaseMbid: string, options: DownloadOptions) => void;
    /** The user can choose one of these. */
    providers?: string[];
    showSourceOption?: boolean;
}

export const EditionPanel = ({
    gateway,
    isFlush,
    mbid,
    onChoose,
    providers,
    showSourceOption,
}: EditionPanelProps) => {
    const { t } = useTranslation();
    const { controls, options } = useDownloadOptions(gateway, providers);
    const editions = useEditions(gateway, mbid);

    if (editions.isLoading) return <Spinner />;
    if (editions.error)
        return <Text role="alert">{describeError(editions.error, gateway, t)}</Text>;

    return (
        <div className={styles.panel} data-flush={isFlush || undefined}>
            {showSourceOption && controls}
            <Text className={styles.heading} fw={600} size="sm">
                {t('forkshin.edition.title')}
            </Text>
            {editions.data?.map((edition) => (
                <button
                    className={styles.option}
                    key={edition.releaseMbid}
                    onClick={() => onChoose(edition.releaseMbid, options)}
                    type="button"
                >
                    <Text fw={500} size="sm">
                        {edition.title}
                        {edition.disambiguation && ` (${edition.disambiguation})`}
                    </Text>
                    <Text isMuted size="sm">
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
        </div>
    );
};
