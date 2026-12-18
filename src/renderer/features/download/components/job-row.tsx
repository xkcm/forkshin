import { TFunction } from 'i18next';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Download, Failure, Gateway, isActive, Job } from '../gateway';
import { ActionIcon, Button, Progress, Text } from '../host';
import { providerName } from '../provider-name';
import { AlbumRow, LibraryActions } from './album-row';
import { EditionPanel } from './edition-panel';
import { SourcePanel } from './source-panel';

/** Where it comes from and, while it is coming, how far it is. */
const describe = (download: Download, isDownloading: boolean, t: TFunction) =>
    [
        providerName(download.provider),
        download.source,
        download.format.toUpperCase(),
        isDownloading &&
            t('forkshin.files', { done: download.filesDone, total: download.filesTotal }),
        isDownloading &&
            download.speedBytesPerSecond > 0 &&
            `${(download.speedBytesPerSecond / 1024 ** 2).toFixed(1)} MB/s`,
    ]
        .filter(Boolean)
        .join(' · ');

/** Which source failed and why; some providers have only themselves as the source. */
const describeFailure = ({ message, provider, source }: Failure) =>
    `${[providerName(provider), source !== provider && source].filter(Boolean).join(' · ')}: ${message}`;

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
    const [isToggled, setIsOpen] = useState<boolean | null>(null);
    const active = isActive(job);
    const isDownloading = job.state === 'downloading';
    const isChoosing = job.state === 'choosing';
    const isOpen = isToggled ?? (opensSources && isChoosing);
    const isReviewing = job.state === 'needs_review' && canReview;
    const failures = job.failures?.length
        ? job.failures.map(describeFailure)
        : job.error
          ? [job.error]
          : [];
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
            <Text size="sm" variant="secondary">
                {/* A newer gateway can send a state this version does not know. */}
                {t(`forkshin.state.${job.state}`, { defaultValue: job.state })}
                {isDownloading && ` ${Math.round(job.progress * 100)}%`}
                {job.reason &&
                    `: ${t(`forkshin.reason.${job.reason}`, { defaultValue: job.reason })}`}
            </Text>
            {job.download && !isChoosing && (
                <Text overflow="hidden" size="sm" variant="secondary">
                    {describe(job.download, isDownloading, t)}
                </Text>
            )}
            {/* A download that worked in the end needs no explanation. */}
            {job.state !== 'ready' &&
                failures.map((failure, index) => (
                    <Text key={index} size="sm" style={{ overflowWrap: 'anywhere' }}>
                        {failure}
                    </Text>
                ))}
            {active && (
                <Progress
                    animated={!isDownloading}
                    mt={4}
                    size="xs"
                    value={isDownloading ? job.progress * 100 : 100}
                />
            )}
        </AlbumRow>
    );
};
