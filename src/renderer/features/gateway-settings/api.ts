import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { Gateway, gatewayKey } from '../download/gateway';

/** The page whose settings these are. */
export type Area = 'discover' | 'download';
// Mirrors openapi.yaml of music-gateway.
export type Field = {
    /** Rarely needed. */
    advanced?: boolean;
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
/** Something that can be turned off, moved and set up: a service, or a part of a page. */
export type Setting = {
    description?: string;
    enabled: boolean;
    fields: Field[];
    label?: string;
    name: string;
    /** How a service did the last time; null before it was asked. */
    status?: null | TestResult;
};
export type Settings = { [group: string]: boolean | Setting[]; canEditShared: boolean };
/** Only what changes. More than one name in a group is also its new order. */
export type SettingsChange = Record<
    string,
    { enabled?: boolean; name: string; values?: Record<string, Value> }[]
>;
export type TestResult = { message: null | string; ok: boolean };

export type Value = boolean | number | string;

const settingsKey = (gateway: Gateway, area: Area) => gatewayKey(gateway, 'settings', area);

export const groupOf = (settings: Settings, group: string) => (settings[group] ?? []) as Setting[];

const apply = (settings: Settings, change: SettingsChange): Settings => {
    const next = { ...settings };
    for (const [group, entries] of Object.entries(change)) {
        const list = groupOf(settings, group).map((setting) => {
            const entry = entries.find(({ name }) => name === setting.name);
            return {
                ...setting,
                enabled: entry?.enabled ?? setting.enabled,
                fields: setting.fields.map((field) => {
                    const value = entry?.values?.[field.key];
                    if (value === undefined) return field;
                    return field.type === 'secret'
                        ? { ...field, isSet: true }
                        : { ...field, value };
                }),
            };
        });
        const order = entries.map(({ name }) => name);
        next[group] =
            order.length > 1
                ? list.sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name))
                : list;
    }
    return next;
};

export const useGatewaySettings = (gateway: Gateway, area: Area, isEnabled: boolean) =>
    useQuery({
        enabled: gateway.isSupported && isEnabled,
        queryFn: ({ signal }) => gateway.request<Settings>(`/api/${area}/settings`, { signal }),
        queryKey: settingsKey(gateway, area),
        retry: false,
    });

/** Changes show at once and are sent one after another. */
export const useChangeSettings = (
    gateway: Gateway,
    area: Area,
    onError: (error: Error) => void,
) => {
    const queryClient = useQueryClient();
    const queryKey = settingsKey(gateway, area);
    return useMutation({
        mutationFn: (change: SettingsChange) =>
            gateway.request<Settings>(`/api/${area}/settings`, {
                body: JSON.stringify(change),
                method: 'PUT',
            }),
        mutationKey: queryKey,
        onError: (error) => {
            onError(error);
            return queryClient.invalidateQueries({ queryKey });
        },
        onMutate: async (change) => {
            await queryClient.cancelQueries({ queryKey });
            queryClient.setQueryData<Settings>(queryKey, (old) => old && apply(old, change));
        },
        onSuccess: (settings) => {
            // The answer to an earlier change does not know the later ones yet.
            if (queryClient.isMutating({ mutationKey: queryKey }) > 1) return;
            queryClient.setQueryData(queryKey, settings);
            // Any answer can come from another service now.
            queryClient.invalidateQueries({ queryKey: gatewayKey(gateway, 'discover') });
            queryClient.invalidateQueries({ queryKey: gatewayKey(gateway, 'search') });
            queryClient.invalidateQueries({ queryKey: gatewayKey(gateway, 'status') });
        },
        retry: false,
        scope: { id: queryKey.join() },
    });
};

export const useTestSource = (gateway: Gateway, area: Area) => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (name: string) =>
            gateway.request<TestResult>(`/api/${area}/test`, {
                body: JSON.stringify({ name }),
                method: 'POST',
            }),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: settingsKey(gateway, area) }),
        retry: false,
        // After the changes that are still on their way: the gateway tests what it has.
        scope: { id: settingsKey(gateway, area).join() },
    });
};

/** How many services that are on did not work the last time; for a mark next to the settings button. */
export const useSettingsProblems = (gateway: Gateway, area: Area) => {
    const { data } = useGatewaySettings(gateway, area, true);
    if (!data) return 0;
    return Object.values(data)
        .filter((group): group is Setting[] => Array.isArray(group))
        .flat()
        .filter(({ enabled, status }) => enabled && status && !status.ok).length;
};
