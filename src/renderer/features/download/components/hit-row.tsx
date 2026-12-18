import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { DownloadRequest, Gateway, Hit, isActive, Job } from '../gateway';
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
}

export const HitRow = ({ gateway, hit, isDisabled, isPending, job, onDownload }: HitRowProps) => {
    const { t } = useTranslation();
    const [isOpen, setIsOpen] = useState(false);
    const { kind, mbid } = hit;
    const item = job?.state === 'ready' ? job : hit;
    const isInLibrary = Boolean(item.navidromeAlbumId || item.navidromeSongId);

    return (
        <AlbumRow
            actions={
                isInLibrary ? (
                    <LibraryActions item={item} serverId={gateway.serverId} />
                ) : (
                    <Button
                        disabled={isDisabled || job?.state === 'choosing'}
                        leftSection={<Icon icon="download" />}
                        loading={isPending || Boolean(job && isActive(job))}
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
                        onChoose={(releaseMbid, pick) => {
                            setIsOpen(false);
                            onDownload({ kind, mbid, pick, releaseMbid });
                        }}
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
                ]
                    .filter(Boolean)
                    .join(' · ')}
            </Text>
        </AlbumRow>
    );
};
