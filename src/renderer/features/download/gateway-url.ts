// Used by Feishin's server forms: keep imports light, so they cannot cause import cycles.
import { useLocalStorage } from '/@/shared/hooks/use-local-storage';

/** navidrome.example.com -> music-gateway.example.com, used until the user sets an address. */
export const defaultGatewayUrl = (serverUrl: string): string => {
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

const normalize = (url: string) => url.trim().replace(/\/+$/, '');

/** Gateway addresses set by the user, by server address: a new server has no id yet. */
export const useGatewayUrls = () => {
    const [urls, setUrls] = useLocalStorage<Record<string, string>>({
        defaultValue: {},
        getInitialValueInEffect: false,
        key: 'forkshin_gateway_urls',
    });
    return {
        getUrl: (serverUrl: string): string | undefined => urls[normalize(serverUrl)],
        setUrl: (serverUrl: string, value: string) => {
            const url = normalize(value);
            setUrls((current) => {
                const next = { ...current };
                if (url) {
                    next[normalize(serverUrl)] = /^https?:\/\//i.test(url) ? url : `https://${url}`;
                } else delete next[normalize(serverUrl)];
                return next;
            });
        },
    };
};
