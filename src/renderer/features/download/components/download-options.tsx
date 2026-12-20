import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { DownloadRequest, Gateway, useProviders } from '../gateway';
import { Checkbox, Group, SegmentedControl, Text, useSessionStorage } from '../host';
import { providerName } from '../provider-name';

export type DownloadOptions = Required<Pick<DownloadRequest, 'pick' | 'provider'>>;

const ANY = '';

/** Where to download from. The provider stays chosen for the next downloads. */
export const useDownloadOptions = (gateway: Gateway, providers: string[] = []) => {
    const { t } = useTranslation();
    const providerInfo = useProviders(gateway);
    const [isManual, setIsManual] = useState(false);
    const [savedProvider, setSavedProvider] = useSessionStorage({
        defaultValue: ANY,
        getInitialValueInEffect: false,
        key: 'forkshin_download_provider',
    });
    const provider = providers.includes(savedProvider) ? savedProvider : ANY;
    const options: DownloadOptions = {
        pick: isManual ? 'manual' : 'auto',
        provider: provider || null,
    };

    const controls = (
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
                                label: providerName(name, providerInfo),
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
    );

    return { controls, options };
};
