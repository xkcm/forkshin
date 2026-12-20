import { useTranslation } from 'react-i18next';

import { GatewayField } from '../download/components/gateway-field';
import { Notice } from '../download/components/notice';
import { describeError } from '../download/describe-error';
import { Gateway, Status, useGateway, useGatewayStatus } from '../download/gateway';
import { Button, ServerType, Spinner, Text, TextTitle, toast } from '../download/host';
import { Area, groupOf, useChangeSettings, useGatewaySettings, useTestSource } from './api';
import styles from './gateway-settings.module.css';
import { Fields, SettingList } from './setting-list';

/** The lists of each page. Their names are the groups of the gateway. */
const GROUPS: Record<Area, { canTest?: boolean; name: string }[]> = {
    discover: [
        { canTest: true, name: 'sources' },
        { name: 'sections' },
        { name: 'rankings' },
        { name: 'ratings' },
    ],
    download: [{ name: 'catalogs' }, { name: 'providers' }],
};
const HAS_HELP = ['catalogs', 'providers', 'rankings', 'ratings', 'sources'];
const FEATURES: Record<Area, keyof Status['features']> = {
    discover: 'discover',
    download: 'downloadSettings',
};

const Address = ({ gateway }: { gateway: Gateway }) => {
    const { t } = useTranslation();
    return (
        <form onSubmit={(event) => event.preventDefault()}>
            <div className={styles.address}>
                <div>
                    <GatewayField serverType={ServerType.NAVIDROME} serverUrl={gateway.serverUrl} />
                </div>
                <Button type="submit">{t('forkshin.action.save')}</Button>
            </div>
        </form>
    );
};

const Lists = ({ area, gateway }: { area: Area; gateway: Gateway }) => {
    const { t } = useTranslation();
    const status = useGatewayStatus(gateway);
    const isAvailable = Boolean(status.data?.features[FEATURES[area]]);
    const settings = useGatewaySettings(gateway, area, isAvailable);
    const onError = (error: Error) => toast.error({ message: describeError(error, gateway, t) });
    const { mutate: change } = useChangeSettings(gateway, area, onError);
    const test = useTestSource(gateway, area);
    const error = status.error ?? settings.error;

    if (status.data && !isAvailable) return <Notice>{t('forkshin.settings.oldGateway')}</Notice>;
    if (!settings.data) {
        return error ? (
            <div role="alert">
                <Notice isError>{describeError(error, gateway, t)}</Notice>
            </div>
        ) : (
            <Spinner container />
        );
    }
    const { canEditShared } = settings.data;

    return (
        <>
            {!canEditShared && <Notice>{t('forkshin.settings.readOnly')}</Notice>}
            {GROUPS[area]
                .filter(({ name }) => groupOf(settings.data, name).length)
                .map(({ canTest, name }) => (
                    <SettingList
                        canEditShared={canEditShared}
                        group={name}
                        help={
                            HAS_HELP.includes(name) ? t(`forkshin.settings.${name}Help`) : undefined
                        }
                        key={name}
                        onChange={change}
                        onTest={canTest ? (source) => test.mutate(source, { onError }) : undefined}
                        settings={groupOf(settings.data, name)}
                        testing={test.isPending ? test.variables : undefined}
                        title={t(`forkshin.settings.${name}`)}
                    />
                ))}
            {groupOf(settings.data, 'general').map(({ fields, name }) => (
                <section className={styles.section} key={name}>
                    <TextTitle fw={600} order={4}>
                        {t('forkshin.settings.page')}
                    </TextTitle>
                    <Fields
                        canEditShared={canEditShared}
                        fields={fields}
                        onChange={(values) => change({ general: [{ name, values }] })}
                    />
                </section>
            ))}
        </>
    );
};

/** What is in the gateway, so it is the same on every device; only its address is kept here. */
export const SettingsPanel = ({ area }: { area: Area }) => {
    const { t } = useTranslation();
    const gateway = useGateway();

    if (!gateway.isSupported) return <Text>{t('forkshin.navidromeOnly')}</Text>;
    return (
        <div className={styles.content}>
            {area === 'download' && (
                <section className={styles.section}>
                    <TextTitle fw={600} order={4}>
                        {t('forkshin.settings.address')}
                    </TextTitle>
                    <Address gateway={gateway} />
                </section>
            )}
            <Lists area={area} gateway={gateway} />
        </div>
    );
};
