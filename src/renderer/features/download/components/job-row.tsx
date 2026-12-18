import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Gateway, isActive, Job } from '../gateway';
import { ActionIcon, Button, Progress, Text } from '../host';
import { AlbumRow, LibraryActions } from './album-row';
import { EditionPanel } from './edition-panel';
import { SourcePanel } from './source-panel';

interface JobRowProps {
    canReview: boolean;
    gateway: Gateway;
    job: Job;
    onChooseSource: (sourceId: string) => void;
    onImport: (releaseMbid?: string) => void;
    onRemove: () => void;
    onRetry: () => void;
}

export const JobRow = ({
    canReview,
    gateway,
    job,
    onChooseSource,
    onImport,
    onRemove,
    onRetry,
}: JobRowProps) => {
    const { t } = useTranslation();
    const [isOpen, setIsOpen] = useState(false);
    const active = isActive(job);
    const isDownloading = job.state === 'downloading';
    const isChoosing = job.state === 'choosing';
    const isReviewing = job.state === 'needs_review' && canReview;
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
