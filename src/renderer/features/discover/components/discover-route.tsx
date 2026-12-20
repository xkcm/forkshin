import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { Empty, Notice } from '../../download/components/notice';
import { describeError } from '../../download/describe-error';
import { Gateway } from '../../download/gateway';
import { ActionIcon, Group, Spinner, Text, toast } from '../../download/host';
import { useDiscover, useRefreshDiscover } from '../api';
import { DISCOVER_ROUTE } from '../constants';
import { ItemRow } from './item-row';
import { DiscoverFrame, Page } from './page';

const DiscoverPage = ({ gateway }: { gateway: Gateway }) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const page = useDiscover(gateway);
    const refresh = useRefreshDiscover(gateway);
    const { error, isBuilding, problems = [], sections = [] } = page.data ?? {};

    return (
        <Page
            actions={
                <>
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
                    <ActionIcon
                        aria-label={t('forkshin.discover.settings.title')}
                        icon="settings"
                        onClick={() => navigate(`${DISCOVER_ROUTE}/settings`)}
                        tooltip={{ label: t('forkshin.discover.settings.title') }}
                        variant="subtle"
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
            {problems.map(({ label, message, source }) => (
                <Notice key={source}>
                    {t('forkshin.discover.problem', { message, source: label })}
                </Notice>
            ))}
            {isBuilding && !sections.length && (
                <Group justify="center">
                    <Spinner />
                    <Text isMuted>{t('forkshin.discover.building')}</Text>
                </Group>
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
