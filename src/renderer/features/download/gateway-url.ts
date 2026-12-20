// Used by Feishin's server forms: keep imports light, so they cannot cause import cycles.
import { useLocalStorage } from '/@/shared/hooks/use-local-storage';

const normalize = (url: string) => url.trim().replace(/\/+$/, '');

/**
 * Used until the user sets an address: what the deployment says (only for the server it is set up
 * for, because the login is sent there), or navidrome.example.com -> music-gateway.example.com.
 */
export const defaultGatewayUrl = (serverUrl: string): string => {
    const { MUSIC_GATEWAY_URL, SERVER_URL } = window;
    if (MUSIC_GATEWAY_URL && (!SERVER_URL || normalize(SERVER_URL) === normalize(serverUrl))) {
        return normalize(MUSIC_GATEWAY_URL);
    }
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
