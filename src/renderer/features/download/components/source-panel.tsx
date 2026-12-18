import { useTranslation } from 'react-i18next';

import { Gateway, Source, useSources } from '../gateway';
import { Spinner, Text } from '../host';
import styles from './download-route.module.css';

const quality = (source: Source) => {
    const format = source.format.toUpperCase();
    if (source.format === 'flac' && source.bitDepth && source.sampleRate) {
        return `${format} ${source.bitDepth}/${source.sampleRate / 1000}`;
    }
    return source.bitRate ? `${format} ${source.bitRate} kbps` : format;
};

interface SourcePanelProps {
    gateway: Gateway;
    jobId: string;
    onChoose: (sourceId: string) => void;
}

export const SourcePanel = ({ gateway, jobId, onChoose }: SourcePanelProps) => {
    const { t } = useTranslation();
    const sources = useSources(gateway, jobId);

    if (sources.isLoading) return <Spinner />;
    if (sources.error) return <Text role="alert">{sources.error.message}</Text>;

    return (
        <div className={styles.panel}>
            {sources.data?.map((source) => (
                <button
                    className={styles.option}
                    key={source.id}
                    onClick={() => onChoose(source.id)}
                    type="button"
                >
                    <Text size="sm">
                        {[
                            quality(source),
                            t('forkshin.tracks', { count: source.trackCount }),
                            `${Math.round(source.sizeBytes / 1024 ** 2)} MB`,
                            source.hasFreeUploadSlot
                                ? t('forkshin.source.free')
                                : t('forkshin.source.queue', { count: source.queueLength }),
                            !source.complete && t('forkshin.source.incomplete'),
                        ]
                            .filter(Boolean)
                            .join(' · ')}
                    </Text>
                    <Text size="sm" variant="secondary">
                        {source.username}: {source.folder.split(/[\\/]/).slice(-2).join(' / ')}
                    </Text>
                </button>
            ))}
        </div>
    );
};
