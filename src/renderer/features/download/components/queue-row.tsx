import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Gateway, GatewayError, QueueItem, useQueueImport } from '../gateway';
import { Button, Progress, Text, toast } from '../host';
import { AlbumRow } from './album-row';
import { ImportPanel } from './import-panel';

interface QueueRowProps {
    gateway: Gateway;
    item: QueueItem;
    onError: (error: Error) => void;
    onShowJob: () => void;
}

export const QueueRow = ({ gateway, item, onError, onShowJob }: QueueRowProps) => {
    const { t } = useTranslation();
    const [isOpen, setIsOpen] = useState(false);
    const importItem = useQueueImport(gateway, {
        onError: (error) => {
            // The gateway stops waiting after 30 seconds, but the organizer goes on.
            const isSlow =
                error instanceof GatewayError &&
                error.status === 502 &&
                error.message.includes('TimeoutError');
            if (isSlow) toast.info({ message: t('forkshin.queueItem.slow') });
            else onError(error);
        },
        onSuccess: () => toast.success({ message: t('forkshin.queueItem.done') }),
    });

    const isImporting = importItem.isPending || item.state === 'importing';
    const needsHelp = !isImporting && ['needs_manual', 'waiting'].includes(item.state);
    const state = isImporting ? 'importing' : item.state;

    return (
        <AlbumRow
            actions={
                needsHelp &&
                // Importing it here would leave its job waiting for a review forever.
                (item.jobId ? (
                    <Button onClick={onShowJob}>{t('forkshin.action.showJob')}</Button>
                ) : (
                    <Button
                        onClick={() => setIsOpen(!isOpen)}
                        variant={item.state === 'needs_manual' ? 'filled' : 'default'}
                    >
                        {t('forkshin.action.identify')}
                    </Button>
                ))
            }
            artist={[
                t('forkshin.queueItem.files', { count: item.files }),
                `${Math.round(item.sizeBytes / 1024 ** 2)} MB`,
            ].join(' · ')}
            coverUrl={null}
            icon="folder"
            panel={
                isOpen &&
                needsHelp &&
                !item.jobId && (
                    <ImportPanel
                        gateway={gateway}
                        item={item}
                        onChoose={(choice) => {
                            setIsOpen(false);
                            importItem.mutate({ choice, directory: item.name });
                        }}
                    />
                )
            }
            title={item.name}
        >
            <Text fw={500} size="sm">
                {t(`forkshin.queueState.${state}`, {
                    attempt: item.attempt,
                    defaultValue: state,
                    max: item.maxAttempts,
                    minutes: Math.ceil(item.retryInSeconds / 60),
                })}
            </Text>
            {isImporting && <Progress animated mt="xs" size="xs" value={100} />}
        </AlbumRow>
    );
};
