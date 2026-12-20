import { TFunction } from 'i18next';

import { Job, ProviderInfo } from './gateway';

/** What the job is doing. Only some providers have another user to wait for. */
export const describeState = (
    { download, progress, state }: Job,
    t: TFunction,
    providers?: ProviderInfo[],
) => {
    const hasPeers = providers?.find(({ name }) => name === download?.provider)?.hasPeers;
    if (state === 'queued' && hasPeers) return t('forkshin.state.queuedPeer');
    // A newer gateway can send a state this version does not know.
    const text = t(`forkshin.state.${state}`, { defaultValue: state });
    return state === 'downloading' ? `${text} ${Math.round(progress * 100)}%` : text;
};
