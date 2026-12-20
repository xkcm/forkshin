import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';

import { defaultGatewayUrl, useGatewayUrls } from './gateway-url';

// Not from host.ts: the context menus load this file too.
import { useCurrentServerWithCredential } from '/@/renderer/store';
import { ServerType } from '/@/shared/types/domain-types';

/** What is downloaded and how far; stays after the download. */
export type Download = {
    bitRate: null | number;
    bytes: number;
    filesDone: number;
    filesTotal: number;
    folder: string;
    format: string;
    provider: string;
    sizeBytes: number;
    source: string;
    speedBytesPerSecond: number;
};
export type DownloadRequest = {
    kind: Kind;
    mbid: string;
    pick?: 'auto' | 'manual';
    /** The only provider to ask; without it, all of them. */
    provider?: null | string;
    releaseMbid?: null | string;
};
export type Edition = {
    disambiguation: string;
    discCount: number;
    format: null | string;
    releaseMbid: string;
    title: string;
    trackCount: number;
    year: null | number;
};
export type Failure = {
    /** Missing in gateways older than 1.13, like the stage. */
    code?: string;
    /** The provider's own words. Missing in gateways older than 1.14. */
    detail?: null | string;
    folder: string;
    message: string;
    provider: string;
    source: string;
    stage?: string;
};
export type Hit = {
    album: null | string;
    artist: string;
    coverUrl: string;
    /** There are no editions to choose from. Missing in gateways older than 1.14. */
    isEdition?: boolean;
    kind: Kind;
    mbid: string;
    navidromeAlbumId: null | string;
    navidromeSongId: null | string;
    title: string;
    trackCount: null | number;
    type: null | string;
    year: null | number;
};
export type Job = {
    artist: string;
    coverUrl: string;
    /** Missing in gateways older than 1.6. */
    download?: Download | null;
    /** Why the last source failed, in the provider's words. Missing in gateways older than 1.12. */
    error?: null | string;
    /** Null when `error` only explains the state. Missing in gateways older than 1.13. */
    errorCode?: null | string;
    /** Every source that failed, oldest first. */
    failures?: Failure[];
    id: string;
    kind: Kind;
    mbid: string;
    navidromeAlbumId: null | string;
    navidromeSongId: null | string;
    progress: number;
    /** The only provider that was asked. Missing in gateways older than 1.10. */
    provider?: null | string;
    reason: null | string;
    releaseMbid: null | string;
    state: string;
    title: string;
};
// Mirrors openapi.yaml of music-gateway.
export type Kind = 'album' | 'track';
/** What a provider is, so that nothing here has to know any of them. */
export type ProviderInfo = {
    estimatesSize: boolean;
    /** The music comes from other users, with queues. */
    hasPeers: boolean;
    label: string;
    name: string;
};
/** What a folder of the queue is, as far as the server can tell. */
export type QueueDetails = {
    candidates: (Omit<Hit, 'navidromeAlbumId' | 'navidromeSongId'> & { matchesFiles: boolean })[];
    tags: {
        album: string;
        artist: string;
        files: number;
        tracks: {
            artist: string;
            file: string;
            lengthSeconds: null | number;
            number: string;
            title: string;
        }[];
    };
};
/** A folder that waits for the organizer. */
export type QueueItem = {
    attempt: number;
    files: number;
    /** Null for music that was added by hand. */
    jobId: null | string;
    maxAttempts: number;
    name: string;
    retryInSeconds: number;
    sizeBytes: number;
    state: string;
    /** The name without the job id. Missing in gateways older than 1.14. */
    title?: string;
};
export type Source = {
    bitDepth: null | number;
    bitRate: null | number;
    complete: boolean;
    /** Missing in gateways older than 1.2. */
    difference?: {
        extraTracks: number;
        lengthSeconds: null | number;
        missingTracks: number;
        version: null | string;
    };
    folder: string;
    format: string;
    hasFreeUploadSlot: boolean;
    id: string;
    /** Missing in gateways older than 1.4. */
    provider?: string;
    queueLength: number;
    sampleRate: null | number;
    sizeBytes: number;
    trackCount: number;
    username: string;
};
export type Status = {
    disk: { freeBytes: null | number; minFreeBytes: number; ok: boolean };
    features: {
        chooseProvider?: boolean;
        delete?: boolean;
        discover?: boolean;
        downloadSettings?: boolean;
        rankings?: boolean;
        review: boolean;
        tracks: boolean;
    };
    /** Missing in gateways older than 1.14, like the provider info and the days. */
    minQueryLength?: number;
    providerInfo?: ProviderInfo[];
    providers?: string[];
    /** How each provider did the last time. Missing in gateways older than 1.13. */
    providerStatus?: Record<
        string,
        { code: null | string; detail?: null | string; message: null | string; ok: boolean }
    >;
    trashDays?: null | number;
};

/** How soon to ask again after an error: the page gets well by itself when the gateway is back. */
export const RETRY_MS = 5000;

const IDLE = ['choosing', 'failed', 'needs_review', 'not_found', 'ready'];

/** The gateway is working on it; nothing to do for the user. */
export const isActive = (job: Job) => !IDLE.includes(job.state);

export class GatewayError extends Error {
    constructor(
        readonly status: number,
        message: string,
        readonly code?: string,
    ) {
        super(message);
    }
}

export const useGateway = () => {
    const server = useCurrentServerWithCredential();
    const { getUrl } = useGatewayUrls();
    const serverUrl = server?.url ?? '';
    const url = getUrl(serverUrl) ?? defaultGatewayUrl(serverUrl);
    const credential = server?.credential ?? '';

    const request = useCallback(
        async <T>(path: string, init?: RequestInit): Promise<T> => {
            let response: Response;
            try {
                response = await fetch(`${url}${path}`, {
                    ...init,
                    headers: {
                        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
                        // Re-encoded, because Feishin stores the user name unescaped.
                        Authorization: `Subsonic ${new URLSearchParams(credential)}`,
                    },
                });
            } catch (error) {
                if ((error as Error).name === 'AbortError') throw error;
                throw new GatewayError(0, (error as Error).message);
            }
            const text = await response.text();
            let body: any;
            try {
                body = text ? JSON.parse(text) : undefined;
            } catch {
                // The gateway always sends JSON, so this is from something else: the proxy in front
                // of it while it is down, or another server when the address is wrong.
                throw new GatewayError(
                    response.status,
                    `HTTP ${response.status}`,
                    response.ok ? 'wrong_address' : 'down',
                );
            }
            if (!response.ok) {
                throw new GatewayError(
                    response.status,
                    body?.message ?? response.statusText,
                    body?.error,
                );
            }
            return body as T;
        },
        [credential, url],
    );

    return useMemo(
        () => ({
            isSupported: server?.type === ServerType.NAVIDROME,
            request,
            serverId: server?.id ?? '',
            serverUrl,
            url,
        }),
        [request, server?.id, server?.type, serverUrl, url],
    );
};
export type Gateway = ReturnType<typeof useGateway>;

export const gatewayKey = (gateway: Gateway, ...rest: string[]) => [
    'forkshin-gateway',
    gateway.serverId,
    gateway.url,
    ...rest,
];

export const useGatewayStatus = (gateway: Gateway) =>
    useQuery({
        enabled: gateway.isSupported,
        queryFn: ({ signal }) => gateway.request<Status>('/api/status', { signal }),
        queryKey: gatewayKey(gateway, 'status'),
        refetchInterval: ({ state }) => (state.error ? RETRY_MS : 30_000),
        retry: false,
    });

/** The last known status, for what does not change while the gateway runs; asks only if there is none. */
const useKnownStatus = (gateway: Gateway) =>
    useQuery({
        enabled: gateway.isSupported,
        queryFn: ({ signal }) => gateway.request<Status>('/api/status', { signal }),
        queryKey: gatewayKey(gateway, 'status'),
        retry: false,
        staleTime: Infinity,
    }).data;
export const useProviders = (gateway: Gateway) => useKnownStatus(gateway)?.providerInfo;
export const useMinQueryLength = (gateway: Gateway) => useKnownStatus(gateway)?.minQueryLength ?? 1;

export const useSearch = (gateway: Gateway, kind: Kind, query: string) =>
    useQuery({
        enabled: gateway.isSupported && query.length > 0,
        // Kept, so that the results are still there after a visit to another page.
        gcTime: 30 * 60_000,
        queryFn: ({ signal }) =>
            gateway.request<Hit[]>(`/api/search?${new URLSearchParams({ kind, q: query })}`, {
                signal,
            }),
        queryKey: gatewayKey(gateway, 'search', kind, query),
        retry: false,
        staleTime: 5 * 60_000,
    });

export const useEditions = (gateway: Gateway, mbid: string) =>
    useQuery({
        queryFn: ({ signal }) =>
            gateway.request<Edition[]>(`/api/albums/${mbid}/editions`, { signal }),
        queryKey: gatewayKey(gateway, 'editions', mbid),
        retry: false,
        staleTime: Infinity,
    });

export const useSources = (gateway: Gateway, jobId: string) =>
    useQuery({
        queryFn: ({ signal }) =>
            gateway.request<Source[]>(`/api/jobs/${jobId}/sources`, { signal }),
        queryKey: gatewayKey(gateway, 'sources', jobId),
        retry: false,
        staleTime: 0,
    });

export const useJobs = (gateway: Gateway) =>
    useQuery({
        enabled: gateway.isSupported,
        queryFn: ({ signal }) => gateway.request<Job[]>('/api/jobs', { signal }),
        queryKey: gatewayKey(gateway, 'jobs'),
        refetchInterval: ({ state }) =>
            state.error ? RETRY_MS : state.data?.some(isActive) ? 1500 : 15_000,
        retry: false,
    });

/** Fails with 404 in gateways older than 1.6. */
export const useQueue = (gateway: Gateway) =>
    useQuery({
        enabled: gateway.isSupported,
        queryFn: ({ signal }) => gateway.request<QueueItem[]>('/api/queue', { signal }),
        queryKey: gatewayKey(gateway, 'queue'),
        refetchInterval: ({ state }) => (state.data?.length ? 3000 : 15_000),
        retry: false,
    });

/** Fails with 404 in gateways older than 1.8. */
export const useQueueDetails = (gateway: Gateway, name: string) =>
    useQuery({
        queryFn: ({ signal }) =>
            gateway.request<QueueDetails>(`/api/queue/${encodeURIComponent(name)}`, { signal }),
        queryKey: gatewayKey(gateway, 'queue-details', name),
        retry: false,
        staleTime: 60_000,
    });

/** For an album, `mbid` must be one edition: the organizer does not know release groups. */
export type ImportChoice = 'as-is' | { kind: Kind; mbid: string };

/** Navidrome needs a moment to notice new files. */
const LIBRARY_SCAN_MS = 15_000;

// The callbacks belong to the mutation: the row can be gone before the answer comes.
export const useQueueImport = (
    gateway: Gateway,
    { onError, onSuccess }: { onError: (error: Error) => void; onSuccess: () => void },
) => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ choice, directory }: { choice: ImportChoice; directory: string }) =>
            choice === 'as-is'
                ? gateway.request(`/api/queue/${encodeURIComponent(directory)}/as-is`, {
                      method: 'POST',
                  })
                : gateway.request('/api/queue/import', {
                      body: JSON.stringify({ directory, ...choice }),
                      method: 'POST',
                  }),
        onError,
        onSettled: () => queryClient.invalidateQueries({ queryKey: gatewayKey(gateway, 'queue') }),
        onSuccess: () => {
            onSuccess();
            setTimeout(() => {
                queryClient.invalidateQueries({ queryKey: [gateway.serverId, 'albums'] });
                queryClient.invalidateQueries({ queryKey: [gateway.serverId, 'songs'] });
                queryClient.invalidateQueries({ queryKey: gatewayKey(gateway, 'search') });
            }, LIBRARY_SCAN_MS);
        },
    });
};

export const useJobActions = (gateway: Gateway) => {
    const queryClient = useQueryClient();
    const onSettled = () =>
        queryClient.invalidateQueries({ queryKey: gatewayKey(gateway, 'jobs') });

    // Without the job, only a fresh search knows that the music is in the library.
    const onRemoved = () => {
        queryClient.invalidateQueries({ queryKey: gatewayKey(gateway, 'search') });
        return onSettled();
    };
    const removeJob = (id: string) => gateway.request(`/api/jobs/${id}`, { method: 'DELETE' });

    const post = (path: string, body: unknown) =>
        gateway.request(path, { body: JSON.stringify(body), method: 'POST' });

    const download = useMutation({
        mutationFn: ({ kind, mbid, pick, provider, releaseMbid }: DownloadRequest) =>
            post('/api/download', { kind, mbid, pick, provider, releaseMbid }),
        onSettled,
    });
    const choose = useMutation({
        mutationFn: ({ jobId, sourceId }: { jobId: string; sourceId: string }) =>
            post(`/api/jobs/${jobId}/source`, { sourceId }),
        onSettled,
    });
    const importAs = useMutation({
        mutationFn: ({ jobId, releaseMbid }: { jobId: string; releaseMbid?: string }) =>
            post(`/api/jobs/${jobId}/import`, { releaseMbid }),
        onSettled,
    });
    const remove = useMutation({
        mutationFn: (id: string) => removeJob(id),
        onSettled: onRemoved,
    });
    const clear = useMutation({
        mutationFn: async (ids: string[]) => {
            const results = await Promise.allSettled(ids.map(removeJob));
            const failed = results.find(
                (result) =>
                    result.status === 'rejected' &&
                    // Already removed, e.g. from another device.
                    !(result.reason instanceof GatewayError && result.reason.status === 404),
            );
            if (failed?.status === 'rejected') throw failed.reason;
        },
        onSettled: onRemoved,
    });
    return { choose, clear, download, importAs, remove };
};
