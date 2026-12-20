import { TFunction } from 'i18next';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { describeState } from '../describe-state';
import { Download, Gateway, isActive, Job, ProviderInfo, useProviders } from '../gateway';
import { ActionIcon, Button, Progress, Text } from '../host';
import { describeProblem } from '../problem';
import { providerName, sourceName } from '../provider-name';
import { AlbumRow, LibraryActions } from './album-row';
import { EditionPanel } from './edition-panel';
import { Notice } from './notice';
import { SourcePanel } from './source-panel';

/** Where it comes from and, while it is coming, how far it is. */
const describe = (
    download: Download,
    isDownloading: boolean,
    t: TFunction,
    providers?: ProviderInfo[],
) =>
    [
        sourceName(download.provider, download.source, providers),
        download.format.toUpperCase(),
        isDownloading &&
            t('forkshin.files', { done: download.filesDone, total: download.filesTotal }),
        isDownloading &&
            download.speedBytesPerSecond > 0 &&
            `${(download.speedBytesPerSecond / 1024 ** 2).toFixed(1)} MB/s`,
    ]
        .filter(Boolean)
        .join(' · ');

interface JobRowProps {
    canReview: boolean;
    gateway: Gateway;
    job: Job;
    onChooseSource: (sourceId: string) => void;
    onImport: (releaseMbid?: string) => void;
    onRemove: () => void;
    onRetry: () => void;
    /** The user asked for the list of sources, so it opens as soon as it is there. */
    opensSources: boolean;
}

export const JobRow = ({
    canReview,
    gateway,
    job,
    onChooseSource,
    onImport,
    onRemove,
    onRetry,
    opensSources,
}: JobRowProps) => {
    const { t } = useTranslation();
    const providers = useProviders(gateway);
    const [isToggled, setIsOpen] = useState<boolean | null>(null);
    const active = isActive(job);
    const isDownloading = job.state === 'downloading';
    const isChoosing = job.state === 'choosing';
    const isOpen = isToggled ?? (opensSources && isChoosing);
    const isReviewing = job.state === 'needs_review' && canReview;
    const failures = job.failures?.map((failure) => describeProblem(failure, t, providers)) ?? [];
    // An error without a code only repeats the reason in English.
    if (!failures.length && job.error && (job.errorCode || !job.reason)) failures.push(job.error);
    // The job went on to another source, so what is shown as downloading is not the one that failed.
    const lastFailure = job.failures?.at(-1);
    if (
        job.download &&
        lastFailure &&
        (isDownloading || job.state === 'queued') &&
        (lastFailure.source !== job.download.source || lastFailure.folder !== job.download.folder)
    ) {
        const next = t('forkshin.nextSource', {
            source: sourceName(job.download.provider, job.download.source, providers),
        });
        failures.push(`${failures.pop()}. ${next}`);
    }
    const removeLabel = t(active ? 'forkshin.action.cancel' : 'forkshin.action.remove');

    return (
        <AlbumRow
            actions={
                <>
                    {job.state === 'ready' && (
                        <LibraryActions item={job} serverId={gateway.serverId} />
                    )}
                    {(job.state === 'failed' || job.state === 'not_found') && (
                        <Button onClick={onRetry}>{t('forkshin.action.retry')}</Button>
                    )}
                    {isChoosing && (
                        <Button onClick={() => setIsOpen(!isOpen)} variant="filled">
                            {t('forkshin.action.chooseSource')}
                        </Button>
                    )}
                    {isReviewing && (
                        <Button
                            onClick={() => (job.kind === 'track' ? onImport() : setIsOpen(!isOpen))}
                        >
                            {t('forkshin.action.addToLibrary')}
                        </Button>
                    )}
                    <ActionIcon
                        aria-label={removeLabel}
                        icon="x"
                        onClick={onRemove}
                        tooltip={{ label: removeLabel }}
                        variant="subtle"
                    />
                </>
            }
            artist={job.artist}
            coverUrl={job.kind === 'album' ? job.coverUrl : null}
            icon={job.kind === 'track' ? 'track' : 'album'}
            panel={
                isOpen && isChoosing ? (
                    <SourcePanel
                        gateway={gateway}
                        jobId={job.id}
                        onChoose={(sourceId) => {
                            setIsOpen(false);
                            onChooseSource(sourceId);
                        }}
                    />
                ) : isOpen && isReviewing ? (
                    <EditionPanel
                        gateway={gateway}
                        mbid={job.mbid}
                        onChoose={(releaseMbid) => {
                            setIsOpen(false);
                            onImport(releaseMbid);
                        }}
                    />
                ) : null
            }
            title={job.title || '…'}
        >
            <Text size="sm">
                <Text component="span" fw={600} size="sm">
                    {describeState(job, t, providers)}
                </Text>
                {job.reason &&
                    `: ${t(`forkshin.reason.${job.reason}`, { defaultValue: job.reason })}`}
            </Text>
            {/* Otherwise "not found" would seem to be about all of them. */}
            {job.provider && !job.download && (
                <Text isMuted size="sm">
                    {t('forkshin.onlyProvider', {
                        provider: providerName(job.provider, providers),
                    })}
                </Text>
            )}
            {/* After a failure the lines below say where it was. */}
            {job.download && !isChoosing && job.state !== 'failed' && (
                <Text isMuted overflow="hidden" size="sm">
                    {describe(job.download, isDownloading, t, providers)}
                </Text>
            )}
            {/* A download that worked in the end needs no explanation. While the job goes on,
                a failure is no more than the reason for the change of source. */}
            {job.state !== 'ready' &&
                failures.map((failure, index) => (
                    <Notice isError={!active} key={index}>
                        {failure}
                    </Notice>
                ))}
            {active && (
                <Progress
                    animated={!isDownloading}
                    mt="xs"
                    size="xs"
                    value={isDownloading ? job.progress * 100 : 100}
                />
            )}
        </AlbumRow>
    );
};
