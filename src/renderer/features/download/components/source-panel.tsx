import { TFunction } from 'i18next';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { describeError } from '../describe-error';
import { Gateway, ProviderInfo, Source, useProviders, useSources } from '../gateway';
import { Group, SegmentedControl, Spinner, Text } from '../host';
import { providerName, sourceName } from '../provider-name';
import styles from './download-route.module.css';
import { Notice } from './notice';

const quality = (source: Source) => {
    const format = source.format.toUpperCase();
    if (source.format === 'flac' && source.bitDepth && source.sampleRate) {
        return `${format} ${source.bitDepth}/${source.sampleRate / 1000}`;
    }
    return source.bitRate ? `${format} ${source.bitRate} kbps` : format;
};

const ALL = '';

/** Providers without other users, e.g. shops, have no queues. */
const availability = (source: Source, info: ProviderInfo | undefined, t: TFunction) => {
    if (info?.hasPeers === false) return null;
    if (!source.hasFreeUploadSlot) return t('forkshin.source.queue', { count: source.queueLength });
    return t('forkshin.source.free');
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
    const providerInfo = useProviders(gateway);
    const infoOf = (source: Source) => providerInfo?.find(({ name }) => name === source.provider);
    const [chosenProvider, setChosenProvider] = useState(ALL);

    if (sources.isLoading) return <Spinner />;
    if (sources.error) return <Text role="alert">{describeError(sources.error, gateway, t)}</Text>;

    const providers = [...new Set(sources.data?.flatMap(({ provider }) => provider ?? []))];
    const shownProvider = providers.includes(chosenProvider) ? chosenProvider : ALL;
    const shown = sources.data?.filter(
        ({ provider }) => shownProvider === ALL || provider === shownProvider,
    );

    return (
        <div className={styles.panel}>
            {providers.length > 1 && (
                <Group gap="sm">
                    <Text fw={500} size="sm">
                        {t('forkshin.source.provider')}
                    </Text>
                    <SegmentedControl
                        aria-label={t('forkshin.source.provider')}
                        data={[
                            { label: t('forkshin.source.providerAll'), value: ALL },
                            ...providers.map((provider) => ({
                                label: providerName(provider, providerInfo),
                                value: provider,
                            })),
                        ]}
                        onChange={setChosenProvider}
                        size="xs"
                        value={shownProvider}
                    />
                </Group>
            )}
            {shown?.length === 0 && <Text size="sm">{t('forkshin.noResults')}</Text>}
            {shown?.map((source) => (
                <button
                    className={styles.option}
                    key={source.id}
                    onClick={() => onChoose(source.id)}
                    type="button"
                >
                    <Text fw={500} size="sm">
                        {[
                            quality(source),
                            t('forkshin.tracks', { count: source.trackCount }),
                            `${infoOf(source)?.estimatesSize ? '~' : ''}${Math.round(source.sizeBytes / 1024 ** 2)} MB`,
                            availability(source, infoOf(source), t),
                        ]
                            .filter(Boolean)
                            .join(' · ')}
                    </Text>
                    {differences(source, t).length > 0 && (
                        <Notice>{differences(source, t).join(' · ')}</Notice>
                    )}
                    <Text isMuted size="sm">
                        {source.provider
                            ? sourceName(source.provider, source.username, providerInfo)
                            : source.username}
                        : {source.folder.split(/[\\/]/).slice(-2).join(' / ')}
                    </Text>
                </button>
            ))}
        </div>
    );
};
