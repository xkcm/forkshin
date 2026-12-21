import { useTranslation } from 'react-i18next';

import { Empty, Notice } from '../../download/components/notice';
import { describeError } from '../../download/describe-error';
import { Gateway } from '../../download/gateway';
import { ActionIcon, Text, toast } from '../../download/host';
import { SettingsButton } from '../../gateway-settings/settings-button';
import { ago } from '../ago';
import { useDiscover, useRefreshDiscover } from '../api';
import { ItemRow } from './item-row';
import { LoadingRows } from './loading-rows';
import { DiscoverFrame, Page } from './page';
import { Problems } from './problems';

const DiscoverPage = ({ gateway }: { gateway: Gateway }) => {
    const { t } = useTranslation();
    const page = useDiscover(gateway);
    const refresh = useRefreshDiscover(gateway);
    const { builtAt, error, isBuilding, problems = [], sections = [] } = page.data ?? {};

    return (
        <Page
            actions={
                <>
                    {builtAt && !isBuilding && (
                        <Text isMuted size="xs">
                            {t('forkshin.discover.updated', { when: ago(builtAt) })}
                        </Text>
                    )}
                    <ActionIcon
                        aria-label={t('forkshin.discover.refresh')}
                        icon="refresh"
                        loading={isBuilding || refresh.isPending}
                        onClick={() =>
                            refresh.mutate(undefined, {
                                onError: (failure) =>
                                    toast.error({ message: describeError(failure, gateway, t) }),
                            })
                        }
                        tooltip={{ label: t('forkshin.discover.refresh') }}
                        variant="subtle"
                    />
                    <SettingsButton
                        area="discover"
                        gateway={gateway}
                        label={t('forkshin.discover.settings')}
                    />
                </>
            }
            error={page.error}
            gateway={gateway}
            isLoading={page.isLoading}
            title={t('forkshin.discover.title')}
        >
            {error && !isBuilding && (
                <Notice isError>{t('forkshin.discover.failed', { message: error })}</Notice>
            )}
            <Problems problems={problems} />
            {isBuilding && !sections.length && (
                <LoadingRows caption={t('forkshin.discover.building')} />
            )}
            {page.data && !isBuilding && !error && !sections.length && (
                <Empty icon="search">{t('forkshin.discover.empty')}</Empty>
            )}
            {sections.map((section) => (
                <ItemRow gateway={gateway} hasPage key={section.id} section={section} />
            ))}
        </Page>
    );
};

const DiscoverRoute = () => (
    <DiscoverFrame>{(gateway) => <DiscoverPage gateway={gateway} />}</DiscoverFrame>
);

export default DiscoverRoute;
