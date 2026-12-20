import { ProviderInfo } from './gateway';

/** The gateway says what its providers are called; for an older one, the id has to do. */
export const providerName = (provider: string, providers?: ProviderInfo[]) =>
    providers?.find(({ name }) => name === provider)?.label ??
    provider.charAt(0).toUpperCase() + provider.slice(1);

/** Some providers have only themselves as the source, and then the name is there once. */
export const sourceName = (provider: string, source: string, providers?: ProviderInfo[]) =>
    source && source !== provider
        ? `${providerName(provider, providers)} · ${source}`
        : providerName(provider, providers);
