import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { Gateway, GatewayError, gatewayKey, RETRY_MS, useGatewayStatus } from '../download/gateway';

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
    /** Not from an older gateway. */
    navidromeArtistId?: null | string;
    navidromeSongId: null | string;
    plays?: null | number;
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
/** 0 to 5. */
export type Rating = { url: null | string; value: number; votes: number };
export type Section = { id: string; items: DiscoverItem[]; title: string };

const key = (gateway: Gateway, ...rest: string[]) => gatewayKey(gateway, 'discover', ...rest);

export const useDiscover = (gateway: Gateway, isEnabled = true) =>
    useQuery({
        enabled: gateway.isSupported && isEnabled,
        queryFn: ({ signal }) => gateway.request<DiscoverPage>('/api/discover', { signal }),
        queryKey: key(gateway, 'page'),
        refetchInterval: ({ state }) =>
            state.error ? RETRY_MS : state.data?.isBuilding ? 1500 : 5 * 60_000,
        refetchOnWindowFocus: false,
        retry: false,
        // The gateway keeps the page; visiting it again does not need to ask.
        staleTime: 5 * 60_000,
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

type AlbumAnswer = {
    album: DiscoverItem;
    /** These two not from an older gateway. */
    genres?: string[];
    label?: null | string;
    tracks: DiscoverItem[];
};
const albumQuery = (gateway: Gateway, query: string) => ({
    queryFn: ({ signal }: { signal?: AbortSignal }) =>
        gateway.request<AlbumAnswer>(`/api/discover/album?${query}`, { signal }),
    queryKey: key(gateway, 'album', query),
});

export const useAlbum = (gateway: Gateway, query: string) =>
    useQuery({ ...DETAILS, ...albumQuery(gateway, query) });

/** Starts asking for an album page when a card is pointed at, so that it is there when it is opened. */
export const usePrefetchAlbum = (gateway: Gateway) => {
    const queryClient = useQueryClient();
    return (query: string) =>
        void queryClient.prefetchQuery({
            ...albumQuery(gateway, query),
            retry: false,
            staleTime: 60_000,
        });
};

export const useArtist = (gateway: Gateway, query: string, isEnabled = true) =>
    useQuery({
        ...DETAILS,
        enabled: isEnabled,
        queryFn: ({ signal }) =>
            gateway.request<{
                albums: DiscoverItem[];
                coverUrl: string;
                name: string;
                navidromeArtistId?: null | string;
                similar: DiscoverItem[];
            }>(`/api/discover/artist?${query}`, { signal }),
        queryKey: key(gateway, 'artist', query),
    });

const useExtra = <T>(gateway: Gateway, path: string, query: string) => {
    const { data: status } = useGatewayStatus(gateway);
    return useQuery({
        enabled: gateway.isSupported && Boolean(status?.features.rankings),
        queryFn: ({ signal }) => gateway.request<T>(`/api/discover/${path}?${query}`, { signal }),
        queryKey: key(gateway, path, query),
        retry: false,
        staleTime: 10 * 60_000,
    });
};
/** What people play the most. Pages do not wait for it, nor for the ratings. */
export const useArtistTop = (gateway: Gateway, query: string) =>
    useExtra<{ albums: DiscoverItem[]; label: null | string; tracks: DiscoverItem[] }>(
        gateway,
        'artist/top',
        query,
    );
/** By the `ref` of each album. */
export const useArtistRatings = (gateway: Gateway, query: string) =>
    useExtra<{ ratings: Record<string, Rating> }>(gateway, 'artist/ratings', query);
export const useAlbumRating = (gateway: Gateway, album: { artist: string; title: string }) =>
    useExtra<{ rating: null | (Rating & { label: string }) }>(gateway, 'rating', toQuery(album));

export type ReleaseTrack = DiscoverItem & { disc: number; position: number };
/** The whole release of an album in the library. Empty when the gateway is not sure which one it is. */
export const useLibraryAlbum = (gateway: Gateway, id: string) => {
    const { data: status } = useGatewayStatus(gateway);
    return useQuery({
        ...DETAILS,
        enabled: gateway.isSupported && Boolean(status?.features.discover),
        queryFn: ({ signal }) =>
            gateway.request<{ album: DiscoverItem | null; tracks: ReleaseTrack[] }>(
                `/api/discover/library-album?${new URLSearchParams({ id })}`,
                { signal },
            ),
        queryKey: key(gateway, 'library-album', id),
        staleTime: 60_000,
    });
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
