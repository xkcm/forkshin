import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { DownloadRequest, Gateway, Hit, Job } from '../gateway';
import { Button, Group, Icon, Text } from '../host';
import { AlbumRow, LibraryActions } from './album-row';
import { DownloadOptions, useDownloadOptions } from './download-options';
import styles from './download-route.module.css';
import { EditionPanel } from './edition-panel';

interface TrackPanelProps {
    onDownload: (options: DownloadOptions) => void;
    providers?: string[];
}

const TrackPanel = ({ onDownload, providers }: TrackPanelProps) => {
    const { t } = useTranslation();
    const { controls, options } = useDownloadOptions(providers);

    return (
        <div className={styles.panel}>
            <Group gap="md">
                {controls}
                <Button onClick={() => onDownload(options)} size="compact-sm" variant="filled">
                    {t('forkshin.action.start')}
                </Button>
            </Group>
        </div>
    );
};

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
    // With one provider there is nothing to ask about a track.
    const startsAtOnce = kind === 'track' && (providers?.length ?? 0) < 2;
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
                            startsAtOnce ? onDownload({ kind, mbid }) : setIsOpen(!isOpen)
                        }
                    >
                        {t('forkshin.action.download')}
                    </Button>
                )
            }
            artist={hit.artist}
            coverUrl={hit.coverUrl}
            panel={
                isOpen &&
                (kind === 'track' ? (
                    <TrackPanel
                        onDownload={(options) => {
                            setIsOpen(false);
                            onDownload({ kind, mbid, ...options });
                        }}
                        providers={providers}
                    />
                ) : (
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
                ))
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
