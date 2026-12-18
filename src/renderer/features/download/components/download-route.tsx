import { useQueryClient } from '@tanstack/react-query';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
    GatewayError,
    isActive,
    useGateway,
    useGatewayStatus,
    useJobActions,
    useJobs,
    useReleaseSearch,
} from '../gateway';
import {
    ActionIcon,
    AnimatedPage,
    Button,
    Center,
    Group,
    Icon,
    LibraryHeaderBar,
    PageErrorBoundary,
    PageHeader,
    ScrollArea,
    Spinner,
    Stack,
    Text,
    TextInput,
    TextTitle,
    toast,
} from '../host';
import { AlbumRow, LibraryActions } from './album-row';
import styles from './download-route.module.css';
import { JobRow } from './job-row';

const toGb = (bytes: number) => (bytes / 1024 ** 3).toFixed(1);

const DownloadPage = () => {
    const { t } = useTranslation();
    const gateway = useGateway();
    const queryClient = useQueryClient();
    const [input, setInput] = useState('');
    const [query, setQuery] = useState('');
    const [isEditingUrl, setIsEditingUrl] = useState(false);
    const [urlInput, setUrlInput] = useState('');

    const status = useGatewayStatus(gateway);
    const search = useReleaseSearch(gateway, query);
    const jobs = useJobs(gateway);
    const { download, remove } = useJobActions(gateway);

    const describeError = (error: Error) => {
        const code = error instanceof GatewayError ? error.status : -1;
        if (code === 0) return t('forkshin.error.unreachable', { url: gateway.url });
        if (code === 401) return t('forkshin.error.unauthorized');
        return t('forkshin.error.generic', { message: error.message });
    };
    const onError = (error: Error) => toast.error({ message: describeError(error) });

    // Albums lists are cached, so a finished download would not show up in them.
    const readyCount = jobs.data?.filter((job) => job.state === 'ready').length;
    const lastReadyCount = useRef(readyCount);
    useEffect(() => {
        if (lastReadyCount.current !== undefined && (readyCount ?? 0) > lastReadyCount.current) {
            queryClient.invalidateQueries({ queryKey: [gateway.serverId, 'albums'] });
        }
        lastReadyCount.current = readyCount;
    }, [gateway.serverId, queryClient, readyCount]);

    if (!gateway.isSupported) {
        return (
            <Center h="100%">
                <Text>{t('forkshin.navidromeOnly')}</Text>
            </Center>
        );
    }

    const submitSearch = (event: FormEvent) => {
        event.preventDefault();
        const next = input.trim();
        if (next === query && search.isError) search.refetch();
        setQuery(next);
    };
    const submitUrl = (event: FormEvent) => {
        event.preventDefault();
        gateway.setUrl(urlInput);
        setIsEditingUrl(false);
    };

    const disk = status.data?.disk;
    const isDiskFull = disk?.ok === false;
    const jobByMbid = new Map(jobs.data?.map((job) => [job.mbid, job]));
    const connectionError = status.error ?? jobs.error;

    return (
        <>
            <PageHeader>
                <LibraryHeaderBar ignoreMaxWidth>
                    <LibraryHeaderBar.Title>{t('forkshin.title')}</LibraryHeaderBar.Title>
                </LibraryHeaderBar>
                <Group gap="sm" wrap="nowrap">
                    {disk && disk.freeBytes !== null && (
                        <Text className={styles.disk} size="sm" variant="secondary">
                            {t(isDiskFull ? 'forkshin.diskLow' : 'forkshin.diskFree', {
                                min: toGb(disk.minFreeBytes),
                                size: toGb(disk.freeBytes),
                            })}
                        </Text>
                    )}
                    <ActionIcon
                        aria-label={t('forkshin.action.settings')}
                        icon="settings"
                        onClick={() => {
                            setUrlInput(gateway.url);
                            setIsEditingUrl((editing) => !editing);
                        }}
                        tooltip={{ label: t('forkshin.action.settings') }}
                        variant="subtle"
                    />
                </Group>
            </PageHeader>
            <ScrollArea className={styles.content}>
                <Stack gap="xl" p="md">
                    {isEditingUrl && (
                        <form onSubmit={submitUrl}>
                            <Group align="flex-end" wrap="nowrap">
                                <TextInput
                                    className={styles.grow}
                                    label={t('forkshin.gatewayUrl')}
                                    onChange={(event) => setUrlInput(event.currentTarget.value)}
                                    value={urlInput}
                                />
                                <Button type="submit">{t('forkshin.action.save')}</Button>
                            </Group>
                        </form>
                    )}
                    {connectionError && (
                        <Group gap="sm" role="alert" wrap="nowrap">
                            <Icon color="error" icon="error" />
                            <Text>{describeError(connectionError)}</Text>
                        </Group>
                    )}
                    <form onSubmit={submitSearch}>
                        <Group wrap="nowrap">
                            <TextInput
                                aria-label={t('forkshin.searchPlaceholder')}
                                autoFocus
                                className={styles.grow}
                                onChange={(event) => setInput(event.currentTarget.value)}
                                placeholder={t('forkshin.searchPlaceholder')}
                                value={input}
                            />
                            <Button
                                disabled={input.trim().length < 2}
                                loading={search.isFetching}
                                type="submit"
                                variant="filled"
                            >
                                {t('forkshin.action.search')}
                            </Button>
                        </Group>
                    </form>

                    {Boolean(jobs.data?.length) && (
                        <Stack gap="xs">
                            <TextTitle order={3}>{t('forkshin.queue')}</TextTitle>
                            {jobs.data?.map((job) => (
                                <JobRow
                                    job={job}
                                    key={job.id}
                                    onRemove={() => remove.mutate(job.id, { onError })}
                                    onRetry={() => download.mutate(job.mbid, { onError })}
                                    serverId={gateway.serverId}
                                />
                            ))}
                        </Stack>
                    )}

                    {search.isLoading && <Spinner container />}
                    {search.error && <Text role="alert">{describeError(search.error)}</Text>}
                    {search.data?.length === 0 && <Text>{t('forkshin.noResults')}</Text>}
                    {Boolean(search.data?.length) && (
                        <Stack gap="xs">
                            {search.data?.map((release) => {
                                const job = jobByMbid.get(release.mbid);
                                const albumId = job?.navidromeAlbumId ?? release.navidromeAlbumId;
                                return (
                                    <AlbumRow
                                        actions={
                                            albumId ? (
                                                <LibraryActions
                                                    albumId={albumId}
                                                    serverId={gateway.serverId}
                                                />
                                            ) : (
                                                <Button
                                                    disabled={isDiskFull}
                                                    leftSection={<Icon icon="download" />}
                                                    loading={
                                                        (job && isActive(job)) ||
                                                        (download.isPending &&
                                                            download.variables === release.mbid)
                                                    }
                                                    onClick={() =>
                                                        download.mutate(release.mbid, { onError })
                                                    }
                                                >
                                                    {t('forkshin.action.download')}
                                                </Button>
                                            )
                                        }
                                        artist={release.artist}
                                        coverUrl={release.coverUrl}
                                        key={release.mbid}
                                        title={release.title}
                                    >
                                        <Text size="sm" variant="secondary">
                                            {[
                                                release.year,
                                                release.type,
                                                release.trackCount &&
                                                    t('forkshin.tracks', {
                                                        count: release.trackCount,
                                                    }),
                                                albumId && t('forkshin.inLibrary'),
                                            ]
                                                .filter(Boolean)
                                                .join(' · ')}
                                        </Text>
                                    </AlbumRow>
                                );
                            })}
                        </Stack>
                    )}
                </Stack>
            </ScrollArea>
        </>
    );
};

const DownloadRoute = () => (
    <PageErrorBoundary>
        <AnimatedPage>
            <DownloadPage />
        </AnimatedPage>
    </PageErrorBoundary>
);

export default DownloadRoute;
