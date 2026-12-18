import { TFunction } from 'i18next';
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

/** Why this is not exactly what the user wanted; empty when it is. */
const differences = ({ complete, difference }: Source, t: TFunction): string[] => {
    if (complete) return [];
    const { extraTracks = 0, lengthSeconds, missingTracks = 0, version } = difference ?? {};
    const found = [
        missingTracks > 0 && t('forkshin.source.missing', { count: missingTracks }),
        extraTracks > 0 && t('forkshin.source.extra', { count: extraTracks }),
        version && t('forkshin.source.version', { version }),
        lengthSeconds &&
            t(lengthSeconds > 0 ? 'forkshin.source.longer' : 'forkshin.source.shorter', {
                seconds: Math.abs(lengthSeconds),
            }),
    ].filter((text): text is string => Boolean(text));
    return found.length ? found : [t('forkshin.source.incomplete')];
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
                        ]
                            .filter(Boolean)
                            .join(' · ')}
                    </Text>
                    {differences(source, t).length > 0 && (
                        <Text fw={500} size="sm">
                            {differences(source, t).join(' · ')}
                        </Text>
                    )}
                    <Text size="sm" variant="secondary">
                        {source.username}: {source.folder.split(/[\\/]/).slice(-2).join(' / ')}
                    </Text>
                </button>
            ))}
        </div>
    );
};
