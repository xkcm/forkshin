import { useQueryClient } from '@tanstack/react-query';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { SettingsButton } from '../../gateway-settings/settings-button';
import { describeError } from '../describe-error';
import {
    DownloadRequest,
    Job,
    Kind,
    useGateway,
    useGatewayStatus,
    useJobActions,
    useJobs,
    useQueue,
    useSearch,
} from '../gateway';
import {
    AnimatedPage,
    Badge,
    Button,
    Center,
    Group,
    LibraryHeaderBar,
    PageErrorBoundary,
    PageHeader,
    ScrollArea,
    SegmentedControl,
    Spinner,
    Stack,
    Tabs,
    Text,
    TextInput,
    toast,
    useSessionStorage,
} from '../host';
import { describeProblem } from '../problem';
import styles from './download-route.module.css';
import { HitRow } from './hit-row';
import { JobRow } from './job-row';
import { Empty, Notice } from './notice';
import { QueueRow } from './queue-row';

type DownloadTab = 'downloaded' | 'pending' | 'queue' | 'results';
type View = { kind: Kind; query: string; tab: DownloadTab };

const toGb = (bytes: number) => (bytes / 1024 ** 3).toFixed(1);

const toParams = ({ kind, query, tab }: View) => ({ kind, q: query, tab });
const fromParams = (params: URLSearchParams): null | View => {
    const tab = params.get('tab') as DownloadTab | null;
    if (!tab) return null;
    return { kind: (params.get('kind') ?? 'album') as Kind, query: params.get('q') ?? '', tab };
};

/**
 * What the page shows. It is in the address, so that Back returns to what was here before and not to
 * another page; the last view is also kept for a later visit, but not over a restart.
 */
const useView = () => {
    const [saved, setSaved] = useSessionStorage<View>({
        defaultValue: { kind: 'album', query: '', tab: 'results' },
        getInitialValueInEffect: false,
        key: 'forkshin_download_view',
    });
    const [params, setParams] = useSearchParams();
    const shown = fromParams(params);
    const view = shown ?? saved;

    useEffect(() => {
        // An address without a view (from the sidebar) gets it, or Back to it would show the next one.
        if (!shown) setParams(toParams(saved), { replace: true });
        else if (JSON.stringify(shown) !== JSON.stringify(saved)) setSaved(shown);
    }, [saved, setParams, setSaved, shown]);

    const setView = (change: (current: View) => View) => {
        const next = change(view);
        if (JSON.stringify(next) === JSON.stringify(view)) return;
        setSaved(next);
        setParams(toParams(next));
    };
    return [view, setView] as const;
};

const DownloadPage = () => {
    const { t } = useTranslation();
    const gateway = useGateway();
    const queryClient = useQueryClient();
    const [{ kind, query, tab }, setView] = useView();
    const [input, setInput] = useState(query);
    // Going back in history brings another search with it.
    useEffect(() => setInput(query), [query]);
    const [manualMbid, setManualMbid] = useState<null | string>(null);

    const status = useGatewayStatus(gateway);
    const search = useSearch(gateway, kind, query);
    const jobs = useJobs(gateway);
    const queue = useQueue(gateway);
    const { choose, clear, download, importAs, remove } = useJobActions(gateway);

    const onError = (error: Error) => toast.error({ message: describeError(error, gateway, t) });

    // Albums lists are cached, so a finished download would not show up in them.
    const readyCount = jobs.data?.filter((job) => job.state === 'ready').length;
    const lastReadyCount = useRef(readyCount);
    useEffect(() => {
        if (lastReadyCount.current !== undefined && (readyCount ?? 0) > lastReadyCount.current) {
            queryClient.invalidateQueries({ queryKey: [gateway.serverId, 'albums'] });
            queryClient.invalidateQueries({ queryKey: [gateway.serverId, 'songs'] });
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

    const setTab = (next: DownloadTab) => setView((view) => ({ ...view, tab: next }));
    const startDownload = (request: DownloadRequest) => {
        download.mutate(request, { onError });
        if (request.pick !== 'manual') return;
        setManualMbid(request.mbid);
        setTab('pending');
    };
    const submitSearch = (event: FormEvent) => {
        event.preventDefault();
        const next = input.trim();
        if (next === query && search.isError) search.refetch();
        setView((view) => ({ ...view, query: next, tab: 'results' }));
    };

    const disk = status.data?.disk;
    const isDiskFull = disk?.ok === false;
    const jobByMbid = new Map(jobs.data?.map((job) => [job.mbid, job]));
    const connectionError = status.error ?? jobs.error;
    // A broken provider shows before a download is started, not only when it fails.
    const brokenProviders = Object.entries(status.data?.providerStatus ?? {}).filter(
        ([name, { ok }]) => !ok && status.data?.providers?.includes(name),
    );
    // Everything unfinished, including jobs that failed or wait for a decision.
    const pendingJobs = jobs.data?.filter((job) => job.state !== 'ready') ?? [];
    const downloadedJobs = jobs.data?.filter((job) => job.state === 'ready') ?? [];

    const renderJobs = (list: Job[], emptyText: string) => {
        if (jobs.isLoading) return <Spinner container />;
        if (jobs.data && !list.length) return <Empty icon="download">{emptyText}</Empty>;
        return (
            <Stack gap={0}>
                {list.map((job) => (
                    <JobRow
                        canReview={Boolean(status.data?.features.review)}
                        gateway={gateway}
                        job={job}
                        key={job.id}
                        onChooseSource={(sourceId) =>
                            choose.mutate({ jobId: job.id, sourceId }, { onError })
                        }
                        onImport={(releaseMbid) =>
                            importAs.mutate({ jobId: job.id, releaseMbid }, { onError })
                        }
                        onRemove={() => remove.mutate(job.id, { onError })}
                        onRetry={() => download.mutate(job, { onError })}
                        opensSources={job.mbid === manualMbid}
                    />
                ))}
            </Stack>
        );
    };

    return (
        <>
            <PageHeader>
                <LibraryHeaderBar ignoreMaxWidth>
                    <LibraryHeaderBar.Title>{t('forkshin.title')}</LibraryHeaderBar.Title>
                </LibraryHeaderBar>
                <Group gap="sm" wrap="nowrap">
                    {disk && disk.freeBytes !== null && (
                        <Text className={styles.disk} isMuted={!isDiskFull} size="sm">
                            {t(isDiskFull ? 'forkshin.diskLow' : 'forkshin.diskFree', {
                                min: toGb(disk.minFreeBytes),
                                size: toGb(disk.freeBytes),
                            })}
                        </Text>
                    )}
                    <SettingsButton
                        area="download"
                        gateway={gateway}
                        label={t('forkshin.action.settings')}
                    />
                </Group>
            </PageHeader>
            <ScrollArea className={styles.content}>
                <Stack gap="md" p="md">
                    {connectionError && (
                        <div className={styles.alert} role="alert">
                            <Notice isError>{describeError(connectionError, gateway, t)}</Notice>
                        </div>
                    )}
                    {brokenProviders.map(([provider, { code, detail, message }]) => (
                        <div className={styles.alert} key={provider} role="alert">
                            <Notice isError>
                                {describeProblem(
                                    { code, detail, message, provider },
                                    t,
                                    status.data?.providerInfo,
                                )}
                            </Notice>
                        </div>
                    ))}
                    <Tabs
                        onChange={(value) => setTab(value as DownloadTab)}
                        // An older gateway has no queue, and then there is no such tab.
                        value={tab === 'queue' && !queue.data ? 'results' : tab}
                    >
                        <Tabs.List>
                            <Tabs.Tab value="results">{t('forkshin.tab.results')}</Tabs.Tab>
                            <Tabs.Tab
                                rightSection={
                                    pendingJobs.length > 0 && (
                                        <Badge my={-6}>{pendingJobs.length}</Badge>
                                    )
                                }
                                value="pending"
                            >
                                {t('forkshin.tab.pending')}
                            </Tabs.Tab>
                            {queue.data && (
                                <Tabs.Tab
                                    rightSection={
                                        queue.data.length > 0 && (
                                            <Badge my={-6}>{queue.data.length}</Badge>
                                        )
                                    }
                                    value="queue"
                                >
                                    {t('forkshin.tab.queue')}
                                </Tabs.Tab>
                            )}
                            <Tabs.Tab value="downloaded">{t('forkshin.tab.downloaded')}</Tabs.Tab>
                        </Tabs.List>
                        <Tabs.Panel value="results">
                            <form className={styles.search} onSubmit={submitSearch}>
                                <Group wrap="nowrap">
                                    {status.data?.features.tracks && (
                                        <SegmentedControl
                                            data={[
                                                { label: t('forkshin.kind.album'), value: 'album' },
                                                { label: t('forkshin.kind.track'), value: 'track' },
                                            ]}
                                            onChange={(value) =>
                                                setView((view) => ({
                                                    ...view,
                                                    kind: value as Kind,
                                                }))
                                            }
                                            value={kind}
                                        />
                                    )}
                                    <TextInput
                                        aria-label={t('forkshin.searchPlaceholder')}
                                        autoFocus
                                        className={styles.grow}
                                        onChange={(event) => setInput(event.currentTarget.value)}
                                        placeholder={t('forkshin.searchPlaceholder')}
                                        value={input}
                                    />
                                    <Button
                                        disabled={
                                            input.trim().length < (status.data?.minQueryLength ?? 1)
                                        }
                                        loading={search.isFetching}
                                        type="submit"
                                        variant="filled"
                                    >
                                        {t('forkshin.action.search')}
                                    </Button>
                                </Group>
                            </form>
                            {!query && <Empty icon="search">{t('forkshin.empty.results')}</Empty>}
                            {search.isLoading && <Spinner container />}
                            {search.error && (
                                <div className={styles.alert} role="alert">
                                    <Notice isError>
                                        {describeError(search.error, gateway, t)}
                                    </Notice>
                                </div>
                            )}
                            {search.data?.length === 0 && (
                                <Empty icon="search">{t('forkshin.noResults')}</Empty>
                            )}
                            <Stack gap={0}>
                                {search.data?.map((hit) => (
                                    <HitRow
                                        gateway={gateway}
                                        hit={hit}
                                        isDisabled={isDiskFull}
                                        isPending={
                                            download.isPending &&
                                            download.variables.mbid === hit.mbid
                                        }
                                        job={jobByMbid.get(hit.mbid)}
                                        key={hit.mbid}
                                        onDownload={startDownload}
                                        onShowJob={() => setTab('pending')}
                                        providers={
                                            status.data?.features.chooseProvider
                                                ? status.data.providers
                                                : undefined
                                        }
                                    />
                                ))}
                            </Stack>
                        </Tabs.Panel>
                        <Tabs.Panel value="pending">
                            {renderJobs(pendingJobs, t('forkshin.empty.pending'))}
                        </Tabs.Panel>
                        <Tabs.Panel value="queue">
                            {queue.data?.length === 0 && (
                                <Empty icon="download">{t('forkshin.empty.queue')}</Empty>
                            )}
                            <Stack gap={0}>
                                {queue.data?.map((item) => (
                                    <QueueRow
                                        gateway={gateway}
                                        item={item}
                                        key={item.name}
                                        onError={onError}
                                        onShowJob={() => setTab('pending')}
                                    />
                                ))}
                            </Stack>
                        </Tabs.Panel>
                        <Tabs.Panel value="downloaded">
                            {downloadedJobs.length > 0 && (
                                <Group justify="flex-end" mb="xs">
                                    <Button
                                        loading={clear.isPending}
                                        onClick={() =>
                                            clear.mutate(
                                                downloadedJobs.map((job) => job.id),
                                                { onError },
                                            )
                                        }
                                        size="compact-sm"
                                        variant="subtle"
                                    >
                                        {t('forkshin.action.clear')}
                                    </Button>
                                </Group>
                            )}
                            {renderJobs(downloadedJobs, t('forkshin.empty.downloaded'))}
                        </Tabs.Panel>
                    </Tabs>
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
