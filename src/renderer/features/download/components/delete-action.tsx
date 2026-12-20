import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router';

import { describeError } from '../describe-error';
import { Gateway, GatewayError, useGateway, useGatewayStatus } from '../gateway';
import styles from './delete-action.module.css';

// Not from host.ts: Feishin's menus import this file, and host.ts imports half the app.
import { AppRoute } from '/@/renderer/router/routes';
import { useCurrentServer } from '/@/renderer/store';
import { ContextMenu } from '/@/shared/components/context-menu/context-menu';
import { closeAllModals, ConfirmModal, openModal } from '/@/shared/components/modal/modal';
import { Spinner } from '/@/shared/components/spinner/spinner';
import { Stack } from '/@/shared/components/stack/stack';
import { Text } from '/@/shared/components/text/text';
import { toast } from '/@/shared/components/toast/toast';

type PreviewSong = { album: string; artist: string; id: string; sizeBytes: number; title: string };

const DeleteDialog = ({ gateway, ids }: { gateway: Gateway; ids: string[] }) => {
    const { t } = useTranslation();
    const queryClient = useQueryClient();
    const post = <T,>(path: string, body: unknown) =>
        gateway.request<T>(path, { body: JSON.stringify(body), method: 'POST' });

    const preview = useQuery({
        gcTime: 0,
        queryFn: () => post<{ songs: PreviewSong[] }>('/api/library/preview', { ids }),
        queryKey: ['forkshin-gateway', gateway.serverId, 'delete', ...ids],
        retry: false,
    });
    const trashDays = useGatewayStatus(gateway).data?.trashDays;
    const songs = preview.data?.songs ?? [];
    const remove = useMutation({
        mutationFn: () => post('/api/library/delete', { songIds: songs.map((song) => song.id) }),
        onError: (error) => toast.error({ message: describe(error) }),
        onSuccess: () => {
            closeAllModals();
            toast.success({ message: t('forkshin.delete.done', { count: songs.length }) });
            queryClient.invalidateQueries({ queryKey: [gateway.serverId] });
            queryClient.invalidateQueries({ queryKey: ['forkshin-gateway'] });
        },
    });

    const describe = (error: Error) => {
        const status = error instanceof GatewayError ? error.status : -1;
        if (status === 403) return t('forkshin.delete.forbidden');
        if (status === 409) return t('forkshin.delete.changed');
        return describeError(error, gateway, t);
    };

    if (preview.isLoading) return <Spinner />;
    if (preview.error) return <Text role="alert">{describe(preview.error)}</Text>;
    if (!songs.length) return <Text>{t('forkshin.delete.nothing')}</Text>;

    const megabytes = Math.round(songs.reduce((sum, s) => sum + s.sizeBytes, 0) / 1024 ** 2);
    return (
        <ConfirmModal
            labels={{
                cancel: t('forkshin.action.cancel'),
                confirm: t('forkshin.delete.confirm'),
            }}
            loading={remove.isPending}
            onConfirm={() => remove.mutate()}
        >
            <Stack gap="sm">
                <Text>
                    {t('forkshin.delete.summary', { count: songs.length, size: megabytes })}
                </Text>
                <ul className={styles.songs}>
                    {songs.map((song) => (
                        <li key={song.id}>
                            <Text size="sm">
                                {song.artist} - {song.title}
                            </Text>
                            <Text isMuted size="sm">
                                {song.album}
                            </Text>
                        </li>
                    ))}
                </ul>
                <Text isMuted size="sm">
                    {trashDays
                        ? t('forkshin.delete.trashDays', { count: trashDays })
                        : t('forkshin.delete.trash')}
                </Text>
            </Stack>
        </ConfirmModal>
    );
};

const DeleteItem = ({ ids }: { ids: string[] }) => {
    const { t } = useTranslation();
    const gateway = useGateway();
    const status = useGatewayStatus(gateway);
    if (!status.data?.features.delete) return null;
    return (
        <>
            <ContextMenu.Divider />
            <ContextMenu.Item
                leftIcon="delete"
                onSelect={() =>
                    openModal({
                        children: <DeleteDialog gateway={gateway} ids={ids} />,
                        title: t('forkshin.delete.title'),
                    })
                }
            >
                {t('forkshin.delete.title')}
            </ContextMenu.Item>
        </>
    );
};

/** Deletes music from the server. Only in the Folders view, and only for administrators. */
export const DeleteFromLibraryAction = ({ ids }: { ids: string[] }) => {
    const { pathname } = useLocation();
    const isAdmin = useCurrentServer()?.isAdmin;
    if (!isAdmin || !ids.length || !pathname.startsWith(AppRoute.LIBRARY_FOLDERS)) return null;
    return <DeleteItem ids={ids} />;
};
