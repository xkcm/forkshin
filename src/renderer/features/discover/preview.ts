import { useCallback, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';

import { describeError } from '../download/describe-error';
import { Gateway } from '../download/gateway';
import {
    PlayerStatus,
    subscribePlayerStatus,
    toast,
    usePlayer,
    usePlayerStore,
} from '../download/host';
import { DiscoverItem, fetchPreview } from './api';

/**
 * Samples play here and not in Feishin's queue: it takes only songs of the server, and it would
 * count them as listened to.
 */
const audio = new Audio();
// An empty sound. Phones let a page play only what was started by a tap, and the address of the
// sample comes later than that; after this, the same element may go on.
const SILENCE =
    'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';

/** Ref of the item that plays or is about to. */
let current: null | string = null;
let onEnded: (() => void) | null = null;
const listeners = new Set<() => void>();
const setCurrent = (ref: null | string) => {
    current = ref;
    listeners.forEach((listener) => listener());
};
const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
};

export const stopPreview = () => {
    onEnded = null;
    audio.pause();
    setCurrent(null);
};
audio.addEventListener('ended', () => onEnded?.());
subscribePlayerStatus(({ status }) => {
    if (status === PlayerStatus.PLAYING && current) stopPreview();
});

export const usePreview = (gateway: Gateway) => {
    const { t } = useTranslation();
    const player = usePlayer();
    const playing = useSyncExternalStore(subscribe, () => current);

    /** Starts or stops a sample; after it, the ones that follow in the list play too. */
    const toggle = useCallback(
        (item: DiscoverItem, list: DiscoverItem[] = []) => {
            if (current === item.ref) return stopPreview();
            player.mediaPause();
            onEnded = null;
            audio.src = SILENCE;
            audio.play().catch(() => {});

            const start = async (next: DiscoverItem) => {
                setCurrent(next.ref);
                try {
                    const url = await fetchPreview(gateway, next);
                    // Something else was chosen in the meantime.
                    if (current !== next.ref) return;
                    const following = list[list.indexOf(next) + 1];
                    const goOn = () => {
                        if (following?.hasPreview) start(following);
                        else stopPreview();
                    };
                    if (!url) {
                        if (next === item) {
                            toast.error({ message: t('forkshin.discover.noPreview') });
                            return stopPreview();
                        }
                        return goOn();
                    }
                    onEnded = goOn;
                    audio.src = url;
                    audio.volume = usePlayerStore.getState().player.volume / 100;
                    await audio.play();
                } catch (error) {
                    // Stopping before the sound starts is an error for the browser.
                    if (current !== next.ref || (error as Error).name === 'AbortError') return;
                    stopPreview();
                    toast.error({ message: describeError(error as Error, gateway, t) });
                }
            };
            start(item);
        },
        [gateway, player, t],
    );
    return { playing, toggle };
};
