import { useTranslation } from 'react-i18next';
import { generatePath, Link } from 'react-router';

import { DOWNLOAD_ROUTE } from '../../download/constants';
import { describeError } from '../../download/describe-error';
import { describeState } from '../../download/describe-state';
import { Gateway, useJobActions, useJobs, useProviders } from '../../download/gateway';
import {
    ActionIcon,
    AppRoute,
    Button,
    Group,
    Icon,
    PlayTextButton,
    Spinner,
    toast,
} from '../../download/host';
import { DiscoverItem } from '../api';

/** The download of an item, if there is one; when it is ready, the item is in the library. */
export const useItemJob = (gateway: Gateway, item?: DiscoverItem) => {
    const jobs = useJobs(gateway);
    return item?.downloadId ? jobs.data?.find((job) => job.mbid === item.downloadId) : undefined;
};

interface DownloadItemProps {
    gateway: Gateway;
    /** Only an icon, for lists. */
    isCompact?: boolean;
    item: DiscoverItem;
    /** Instead of starting at once. */
    onClick?: () => void;
}

/** Starts a download and then says how it is going. */
export const DownloadItem = ({ gateway, isCompact, item, onClick }: DownloadItemProps) => {
    const { t } = useTranslation();
    const providers = useProviders(gateway);
    const { download } = useJobActions(gateway);
    const job = useItemJob(gateway, item);
    const { downloadId, kind, navidromeAlbumId, navidromeSongId } = item;

    const isInLibrary = kind === 'album' ? navidromeAlbumId : navidromeSongId;
    if (isInLibrary || !downloadId || kind === 'artist') return null;
    if (isCompact && job && !['failed', 'not_found', 'ready'].includes(job.state)) {
        const label = describeState(job, t, providers);
        return (
            <Link aria-label={label} title={label} to={DOWNLOAD_ROUTE}>
                <Spinner />
            </Link>
        );
    }
    if (job && !['failed', 'not_found', 'ready'].includes(job.state)) {
        return (
            <Button component={Link} size="compact-sm" to={DOWNLOAD_ROUTE} variant="subtle">
                {describeState(job, t, providers)}
            </Button>
        );
    }
    if (job?.state === 'ready') {
        const albumId = job.navidromeAlbumId ?? undefined;
        if (!albumId) return <Icon color="success" icon="check" />;
        const to = generatePath(AppRoute.LIBRARY_ALBUMS_DETAIL, { albumId });
        const open = t('forkshin.action.openInLibrary');
        return isCompact ? (
            <Link aria-label={open} title={open} to={to}>
                <Icon color="success" icon="check" />
            </Link>
        ) : (
            <Button component={Link} size="compact-sm" to={to} variant="subtle">
                {open}
            </Button>
        );
    }

    const start =
        onClick ??
        (() =>
            download.mutate(
                { kind, mbid: downloadId },
                {
                    onError: (error) => toast.error({ message: describeError(error, gateway, t) }),
                },
            ));
    const label = t('forkshin.action.download');
    return isCompact ? (
        <ActionIcon
            aria-label={`${label}: ${item.title}`}
            icon="download"
            loading={download.isPending}
            onClick={start}
            tooltip={{ label }}
            variant="subtle"
        />
    ) : (
        <PlayTextButton loading={download.isPending} onClick={start}>
            <Group gap="sm" wrap="nowrap">
                <Icon icon="download" size="lg" style={{ fill: 'none' }} />
                {label}
            </Group>
        </PlayTextButton>
    );
};
