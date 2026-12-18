import { useTranslation } from 'react-i18next';

import { isActive, Job } from '../gateway';
import { ActionIcon, Button, Progress, Text } from '../host';
import { AlbumRow, LibraryActions } from './album-row';

interface JobRowProps {
    job: Job;
    onRemove: () => void;
    onRetry: () => void;
    serverId: string;
}

export const JobRow = ({ job, onRemove, onRetry, serverId }: JobRowProps) => {
    const { t } = useTranslation();
    const active = isActive(job);
    const isDownloading = job.state === 'downloading';
    const removeLabel = t(active ? 'forkshin.action.cancel' : 'forkshin.action.remove');

    return (
        <AlbumRow
            actions={
                <>
                    {job.state === 'ready' && job.navidromeAlbumId && (
                        <LibraryActions albumId={job.navidromeAlbumId} serverId={serverId} />
                    )}
                    {(job.state === 'failed' || job.state === 'not_found') && (
                        <Button onClick={onRetry}>{t('forkshin.action.retry')}</Button>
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
            coverUrl={job.coverUrl}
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
