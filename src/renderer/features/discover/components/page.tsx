import { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { Notice } from '../../download/components/notice';
import { describeError } from '../../download/describe-error';
import { Gateway, useGateway, useGatewayStatus } from '../../download/gateway';
import {
    ActionIcon,
    AnimatedPage,
    Center,
    Group,
    LibraryHeaderBar,
    PageErrorBoundary,
    PageHeader,
    ScrollArea,
    Spinner,
    Stack,
    Text,
} from '../../download/host';
import styles from './discover.module.css';

interface PageProps {
    actions?: ReactNode;
    children: ReactNode;
    error?: Error | null;
    gateway: Gateway;
    hasBack?: boolean;
    isLoading?: boolean;
    /** Left out where the page itself begins with it. */
    title?: string;
}

/** The frame of every page here. */
export const Page = ({
    actions,
    children,
    error,
    gateway,
    hasBack,
    isLoading,
    title,
}: PageProps) => {
    const { t } = useTranslation();
    const navigate = useNavigate();

    return (
        <>
            <PageHeader>
                <Group className={styles.header} gap="xs" wrap="nowrap">
                    {hasBack && (
                        <ActionIcon
                            aria-label={t('forkshin.discover.back')}
                            icon="arrowLeftS"
                            onClick={() => navigate(-1)}
                            variant="subtle"
                        />
                    )}
                    <LibraryHeaderBar ignoreMaxWidth>
                        <LibraryHeaderBar.Title>{title}</LibraryHeaderBar.Title>
                    </LibraryHeaderBar>
                </Group>
                <Group gap="xs" wrap="nowrap">
                    {actions}
                </Group>
            </PageHeader>
            <ScrollArea className={styles.content}>
                <Stack gap="xl" p="md">
                    {error && (
                        <div role="alert">
                            <Notice isError>{describeError(error, gateway, t)}</Notice>
                        </div>
                    )}
                    {isLoading ? <Spinner container /> : children}
                </Stack>
            </ScrollArea>
        </>
    );
};

const Supported = ({ children }: { children: (gateway: Gateway) => ReactNode }) => {
    const { t } = useTranslation();
    const gateway = useGateway();
    const status = useGatewayStatus(gateway);

    if (!gateway.isSupported) {
        return (
            <Center h="100%">
                <Text>{t('forkshin.navidromeOnly')}</Text>
            </Center>
        );
    }
    if (status.data && !status.data.features.discover) {
        return (
            <Page gateway={gateway} title={t('forkshin.discover.title')}>
                <Notice>{t('forkshin.discover.oldGateway')}</Notice>
            </Page>
        );
    }
    if (!status.data) {
        return (
            <Page
                error={status.error}
                gateway={gateway}
                isLoading={status.isLoading}
                title={t('forkshin.discover.title')}
            >
                {null}
            </Page>
        );
    }
    return children(gateway);
};

/** Says why when Discover cannot work with this server or gateway. */
export const DiscoverFrame = (props: { children: (gateway: Gateway) => ReactNode }) => (
    <PageErrorBoundary>
        <AnimatedPage>
            <Supported {...props} />
        </AnimatedPage>
    </PageErrorBoundary>
);
