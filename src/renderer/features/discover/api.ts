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
export type Section = { id: string; items: DiscoverItem[]; title: string };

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
