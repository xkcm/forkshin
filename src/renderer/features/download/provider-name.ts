const NAMES: Record<string, string> = {
    gateway: 'Gateway',
    monochrome: 'Monochrome',
    organizer: 'Organizer',
    slskd: 'Soulseek',
};

/** The gateway sends ids; one that this version does not know is shown as it is. */
export const providerName = (provider: string) => NAMES[provider] ?? provider;

/** Some providers have only themselves as the source, and then the name is there once. */
export const sourceName = (provider: string, source: string) =>
    source && source !== provider
        ? `${providerName(provider)} · ${source}`
        : providerName(provider);
