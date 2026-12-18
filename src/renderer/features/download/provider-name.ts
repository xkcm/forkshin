const NAMES: Record<string, string> = {
    gateway: 'Gateway',
    monochrome: 'Monochrome',
    organizer: 'Organizer',
    slskd: 'Soulseek',
};

/** The gateway sends ids; one that this version does not know is shown as it is. */
export const providerName = (provider: string) => NAMES[provider] ?? provider;
