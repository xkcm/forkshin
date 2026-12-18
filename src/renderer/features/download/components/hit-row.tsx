import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { DownloadRequest, Gateway, Hit, Job } from '../gateway';
import { Button, Icon, Text } from '../host';
import { AlbumRow, LibraryActions } from './album-row';
import { EditionPanel } from './edition-panel';

interface HitRowProps {
    gateway: Gateway;
    hit: Hit;
    isDisabled: boolean;
    isPending: boolean;
    job?: Job;
    onDownload: (request: DownloadRequest) => void;
    onShowJob: () => void;
    providers?: string[];
}

export const HitRow = ({
    gateway,
    hit,
    isDisabled,
    isPending,
    job,
    onDownload,
    onShowJob,
    providers,
}: HitRowProps) => {
    const { t } = useTranslation();
    const [isOpen, setIsOpen] = useState(false);
    const { kind, mbid } = hit;
    const item = job?.state === 'ready' ? job : hit;
    const hasFailed = job?.state === 'failed' || job?.state === 'not_found';
    const isInLibrary = Boolean(item.navidromeAlbumId || item.navidromeSongId);

    return (
        <AlbumRow
            actions={
                isInLibrary ? (
                    <LibraryActions item={item} serverId={gateway.serverId} />
                ) : job && job.state !== 'ready' && !hasFailed ? (
                    <Button onClick={onShowJob}>
                        {job.state === 'choosing'
                            ? t('forkshin.action.chooseSource')
                            : t(`forkshin.state.${job.state}`, { defaultValue: job.state })}
                        {job.state === 'downloading' && ` ${Math.round(job.progress * 100)}%`}
                    </Button>
                ) : (
                    <Button
                        disabled={isDisabled}
                        leftSection={<Icon icon="download" />}
                        loading={isPending}
                        onClick={() =>
                            kind === 'track' ? onDownload({ kind, mbid }) : setIsOpen(!isOpen)
                        }
                    >
                        {t('forkshin.action.download')}
                    </Button>
                )
            }
            artist={hit.artist}
            coverUrl={hit.coverUrl}
            panel={
                isOpen && (
                    <EditionPanel
                        gateway={gateway}
                        mbid={mbid}
                        onChoose={(releaseMbid, options) => {
                            setIsOpen(false);
                            onDownload({ kind, mbid, releaseMbid, ...options });
                        }}
                        providers={providers}
                        showSourceOption
                    />
                )
            }
            title={hit.title}
        >
            <Text size="sm" variant="secondary">
                {[
                    hit.album,
                    hit.year,
                    hit.type,
                    hit.trackCount && t('forkshin.tracks', { count: hit.trackCount }),
                    isInLibrary && t('forkshin.inLibrary'),
                    !isInLibrary && hasFailed && t(`forkshin.state.${job.state}`),
                ]
                    .filter(Boolean)
                    .join(' · ')}
            </Text>
        </AlbumRow>
    );
};
