import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo, useState } from 'react';

import { ServerType, useCurrentServerWithCredential } from './host';

export type DownloadRequest = {
    kind: Kind;
    mbid: string;
    pick?: 'auto' | 'manual';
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
export type Hit = {
    album: null | string;
    artist: string;
    coverUrl: string;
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
    id: string;
    kind: Kind;
    mbid: string;
    navidromeAlbumId: null | string;
    navidromeSongId: null | string;
    progress: number;
    reason: null | string;
    releaseMbid: null | string;
    state: string;
    title: string;
};
// Mirrors openapi.yaml of music-gateway.
export type Kind = 'album' | 'track';
export type Source = {
    bitDepth: null | number;
    bitRate: null | number;
    complete: boolean;
    folder: string;
    format: string;
    hasFreeUploadSlot: boolean;
    id: string;
    queueLength: number;
    sampleRate: null | number;
    sizeBytes: number;
    trackCount: number;
    username: string;
};
export type Status = {
    disk: { freeBytes: null | number; minFreeBytes: number; ok: boolean };
    features: { review: boolean; tracks: boolean };
};

const URL_STORAGE_KEY = 'forkshin_gateway_url';
const IDLE = ['choosing', 'failed', 'needs_review', 'not_found', 'ready'];

/** The gateway is working on it; nothing to do for the user. */
export const isActive = (job: Job) => !IDLE.includes(job.state);

export class GatewayError extends Error {
    constructor(
        readonly status: number,
        message: string,
    ) {
        super(message);
    }
}

/** navidrome.example.com -> music-gateway.example.com, until the user sets an address. */
const defaultGatewayUrl = (serverUrl: string): string => {
    const fromBuild = import.meta.env.VITE_MUSIC_GATEWAY_URL as string | undefined;
    if (fromBuild) return fromBuild;
    try {
        const url = new URL(serverUrl);
        return url.hostname.startsWith('navidrome.')
            ? `${url.protocol}//${url.host.replace('navidrome.', 'music-gateway.')}`
            : `${url.protocol}//${url.hostname}:8090`;
    } catch {
        return '';
    }
};

export const useGateway = () => {
    const server = useCurrentServerWithCredential();
    const [savedUrl, setSavedUrl] = useState(() => localStorage.getItem(URL_STORAGE_KEY));
    const url = savedUrl || defaultGatewayUrl(server?.url ?? '');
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
                throw new GatewayError(response.status || 502, 'invalid response');
            }
            if (!response.ok) {
                throw new GatewayError(response.status, body?.message ?? response.statusText);
            }
            return body as T;
        },
        [credential, url],
    );

    const setUrl = useCallback((value: string) => {
        const next = value.trim().replace(/\/+$/, '');
        if (next) localStorage.setItem(URL_STORAGE_KEY, next);
        else localStorage.removeItem(URL_STORAGE_KEY);
        setSavedUrl(next);
    }, []);

    return useMemo(
        () => ({
            isSupported: server?.type === ServerType.NAVIDROME,
            request,
            serverId: server?.id ?? '',
            setUrl,
            url,
        }),
        [request, server?.id, server?.type, setUrl, url],
    );
};
export type Gateway = ReturnType<typeof useGateway>;

const key = (gateway: Gateway, ...rest: string[]) => [
    'forkshin-gateway',
    gateway.serverId,
    gateway.url,
    ...rest,
];

export const useGatewayStatus = (gateway: Gateway) =>
    useQuery({
        enabled: gateway.isSupported,
        queryFn: ({ signal }) => gateway.request<Status>('/api/status', { signal }),
        queryKey: key(gateway, 'status'),
        refetchInterval: 30_000,
        retry: false,
    });

export const useSearch = (gateway: Gateway, kind: Kind, query: string) =>
    useQuery({
        enabled: gateway.isSupported && query.length >= 2,
        queryFn: ({ signal }) =>
            gateway.request<Hit[]>(`/api/search?${new URLSearchParams({ kind, q: query })}`, {
                signal,
            }),
        queryKey: key(gateway, 'search', kind, query),
        retry: false,
        staleTime: 5 * 60_000,
    });

export const useEditions = (gateway: Gateway, mbid: string) =>
    useQuery({
        queryFn: ({ signal }) =>
            gateway.request<Edition[]>(`/api/albums/${mbid}/editions`, { signal }),
        queryKey: key(gateway, 'editions', mbid),
        retry: false,
        staleTime: Infinity,
    });

export const useSources = (gateway: Gateway, jobId: string) =>
    useQuery({
        queryFn: ({ signal }) =>
            gateway.request<Source[]>(`/api/jobs/${jobId}/sources`, { signal }),
        queryKey: key(gateway, 'sources', jobId),
        retry: false,
        staleTime: 0,
    });

export const useJobs = (gateway: Gateway) =>
    useQuery({
        enabled: gateway.isSupported,
        queryFn: ({ signal }) => gateway.request<Job[]>('/api/jobs', { signal }),
        queryKey: key(gateway, 'jobs'),
        refetchInterval: ({ state }) => (state.data?.some(isActive) ? 1500 : 15_000),
        retry: false,
    });

export const useJobActions = (gateway: Gateway) => {
    const queryClient = useQueryClient();
    const onSettled = () => queryClient.invalidateQueries({ queryKey: key(gateway, 'jobs') });

    const post = (path: string, body: unknown) =>
        gateway.request(path, { body: JSON.stringify(body), method: 'POST' });

    const download = useMutation({
        mutationFn: ({ kind, mbid, pick, releaseMbid }: DownloadRequest) =>
            post('/api/download', { kind, mbid, pick, releaseMbid }),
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
        mutationFn: (id: string) => gateway.request(`/api/jobs/${id}`, { method: 'DELETE' }),
        onSettled,
    });
    return { choose, download, importAs, remove };
};
