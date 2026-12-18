import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { DownloadRequest, Gateway, useEditions } from '../gateway';
import { Checkbox, Group, SegmentedControl, Spinner, Text, useSessionStorage } from '../host';
import { providerName } from '../provider-name';
import styles from './download-route.module.css';

interface EditionPanelProps {
    gateway: Gateway;
    mbid: string;
    onChoose: (
        releaseMbid: string,
        options: Required<Pick<DownloadRequest, 'pick' | 'provider'>>,
    ) => void;
    /** The user can choose one of these. */
    providers?: string[];
    showSourceOption?: boolean;
}

const ANY = '';

export const EditionPanel = ({
    gateway,
    mbid,
    onChoose,
    providers = [],
    showSourceOption,
}: EditionPanelProps) => {
    const { t } = useTranslation();
    const [isManual, setIsManual] = useState(false);
    const [savedProvider, setSavedProvider] = useSessionStorage({
        defaultValue: ANY,
        getInitialValueInEffect: false,
        key: 'forkshin_download_provider',
    });
    const provider = providers.includes(savedProvider) ? savedProvider : ANY;
    const editions = useEditions(gateway, mbid);

    if (editions.isLoading) return <Spinner />;
    if (editions.error) return <Text role="alert">{editions.error.message}</Text>;

    return (
        <div className={styles.panel}>
            {showSourceOption && (
                <Group gap="md">
                    {providers.length > 1 && (
                        <Group gap="sm">
                            <Text fw={500} size="sm">
                                {t('forkshin.source.provider')}
                            </Text>
                            <SegmentedControl
                                aria-label={t('forkshin.source.provider')}
                                data={[
                                    { label: t('forkshin.source.providerAny'), value: ANY },
                                    ...providers.map((name) => ({
                                        label: providerName(name),
                                        value: name,
                                    })),
                                ]}
                                onChange={setSavedProvider}
                                size="xs"
                                value={provider}
                            />
                        </Group>
                    )}
                    <Checkbox
                        checked={isManual}
                        label={t('forkshin.edition.manual')}
                        onChange={(event) => setIsManual(event.currentTarget.checked)}
                    />
                </Group>
            )}
            <Text fw={500} size="sm">
                {t('forkshin.edition.title')}
            </Text>
            {editions.data?.map((edition) => (
                <button
                    className={styles.option}
                    key={edition.releaseMbid}
                    onClick={() =>
                        onChoose(edition.releaseMbid, {
                            pick: isManual ? 'manual' : 'auto',
                            provider: provider || null,
                        })
                    }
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
        </div>
    );
};
