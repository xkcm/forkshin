import { TFunction } from 'i18next';

import { Job } from './gateway';

/** What the job is doing. Only on Soulseek is there another user to wait for. */
export const describeState = ({ download, progress, state }: Job, t: TFunction) => {
    if (state === 'queued' && download?.provider === 'slskd') return t('forkshin.state.queuedPeer');
    // A newer gateway can send a state this version does not know.
    const text = t(`forkshin.state.${state}`, { defaultValue: state });
    return state === 'downloading' ? `${text} ${Math.round(progress * 100)}%` : text;
};
