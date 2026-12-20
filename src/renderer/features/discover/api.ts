import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { Gateway, GatewayError, gatewayKey, RETRY_MS } from '../download/gateway';

export type DiscoverItem = {
    album: null | string;
    artist: string;
    coverUrl: string;
    /** Null when it cannot be downloaded. */
    downloadId: null | string;
    hasPreview: boolean;
    kind: 'album' | 'artist' | 'track';
    lengthSeconds: null | number;
    navidromeAlbumId: null | string;
    navidromeSongId: null | string;
    /** Means something only to the gateway. */
    ref: string;
    releaseDate: null | string;
    title: string;
    type: null | string;
};
// Mirrors openapi.yaml of music-gateway.
export type DiscoverPage = {
    builtAt: null | string;
    error: null | string;
    isBuilding: boolean;
    problems: { label: string; message: string; source: string }[];
    sections: Section[];
};
export type Field = {
    help?: string;
    /** For a secret, instead of its value. */
    isSet?: boolean;
    key: string;
    label: string;
    max?: number;
    min?: number;
    options?: { label: string; value: string }[];
    perUser?: boolean;
    type: string;
    value: Value;
};
export type Group = 'general' | 'sections' | 'sources';
export type Section = { id: string; items: DiscoverItem[]; title: string };
export type Setting = {
    description?: string;
    enabled: boolean;
    fields: Field[];
    label?: string;
    name: string;
    /** How a source did the last time; null before it was asked. */
    status?: null | TestResult;
};
export type Settings = Record<Group, Setting[]> & { canEditShared: boolean };
export type SettingsChange = Partial<
    Record<Group, { enabled: boolean; name: string; values: Record<string, Value> }[]>
>;
export type TestResult = { message: null | string; ok: boolean };
export type Value = boolean | number | string;

const key = (gateway: Gateway, ...rest: string[]) => gatewayKey(gateway, 'discover', ...rest);

export const useDiscover = (gateway: Gateway, isEnabled = true) =>
    useQuery({
        enabled: gateway.isSupported && isEnabled,
        queryFn: ({ signal }) => gateway.request<DiscoverPage>('/api/discover', { signal }),
        queryKey: key(gateway, 'page'),
        refetchInterval: ({ state }) =>
            state.error ? RETRY_MS : state.data?.isBuilding ? 1500 : 5 * 60_000,
        retry: false,
    });

export const useRefreshDiscover = (gateway: Gateway) => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: () =>
            gateway.request<DiscoverPage>('/api/discover/refresh', { method: 'POST' }),
        onSuccess: (page) => queryClient.setQueryData(key(gateway, 'page'), page),
    });
};

const DETAILS = {
    // So that what was downloaded in the meantime shows up.
    refetchInterval: ({ state }: { state: { error: Error | null } }) =>
        state.error instanceof GatewayError && state.error.code === 'down' ? RETRY_MS : 60_000,
    retry: false,
} as const;

export const useAlbum = (gateway: Gateway, query: string) =>
    useQuery({
        ...DETAILS,
        queryFn: ({ signal }) =>
            gateway.request<{ album: DiscoverItem; tracks: DiscoverItem[] }>(
                `/api/discover/album?${query}`,
                { signal },
            ),
        queryKey: key(gateway, 'album', query),
    });

export const useArtist = (gateway: Gateway, query: string) =>
    useQuery({
        ...DETAILS,
        queryFn: ({ signal }) =>
            gateway.request<{
                albums: DiscoverItem[];
                coverUrl: string;
                name: string;
                similar: DiscoverItem[];
            }>(`/api/discover/artist?${query}`, { signal }),
        queryKey: key(gateway, 'artist', query),
    });

export const useDiscoverSettings = (gateway: Gateway) =>
    useQuery({
        enabled: gateway.isSupported,
        queryFn: ({ signal }) => gateway.request<Settings>('/api/discover/settings', { signal }),
        queryKey: key(gateway, 'settings'),
        // A refresh in the background must not move things under the user's hands.
        refetchOnWindowFocus: false,
        retry: false,
    });

export const useSettingsActions = (gateway: Gateway) => {
    const queryClient = useQueryClient();
    const save = useMutation({
        mutationFn: (change: SettingsChange) =>
            gateway.request<Settings>('/api/discover/settings', {
                body: JSON.stringify(change),
                method: 'PUT',
            }),
        onSuccess: (settings) => {
            queryClient.setQueryData(key(gateway, 'settings'), settings);
            // Everything else can come from another source now.
            queryClient.removeQueries({ queryKey: key(gateway, 'album') });
            queryClient.removeQueries({ queryKey: key(gateway, 'artist') });
            return queryClient.invalidateQueries({ queryKey: key(gateway, 'page') });
        },
    });
    const test = useMutation({
        mutationFn: (name: string) =>
            gateway.request<TestResult>('/api/discover/test', {
                body: JSON.stringify({ name }),
                method: 'POST',
            }),
    });
    return { save, test };
};

/** What identifies an item in an address, here and in the gateway. */
export const toQuery = ({ artist, ref, title }: { artist: string; ref?: string; title?: string }) =>
    `${new URLSearchParams({ artist, ...(title && { title }), ...(ref && { ref }) })}`;

/** Asked right before playing, because these addresses expire. */
export const fetchPreview = async (gateway: Gateway, item: DiscoverItem) => {
    try {
        const { url } = await gateway.request<{ url: string }>(
            `/api/discover/preview?${toQuery(item)}`,
        );
        return url;
    } catch (error) {
        if (error instanceof GatewayError && error.status === 404) return null;
        throw error;
    }
};
