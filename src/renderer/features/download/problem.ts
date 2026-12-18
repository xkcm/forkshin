import { TFunction } from 'i18next';

import { Failure } from './gateway';
import { providerName } from './provider-name';

type Problem = Partial<Pick<Failure, 'source' | 'stage'>> & {
    code?: null | string;
    message: null | string;
    provider: string;
};

/** Who failed, what that means, and in brackets what they said themselves. */
export const describeProblem = (
    { code, message, provider, source, stage }: Problem,
    t: TFunction,
) => {
    const who = [
        providerName(provider),
        // Some providers have only themselves as the source.
        source !== provider && source,
        stage === 'search' && t('forkshin.problem.search'),
    ]
        .filter(Boolean)
        .join(' · ');
    // The gateway writes "provider: meaning in English (their own words)".
    const prefix = `${provider}: `;
    const text = message?.startsWith(prefix) ? message.slice(prefix.length) : (message ?? '');
    const meaning = code && t(`forkshin.problem.${code}`, { defaultValue: '' });
    if (!meaning) return `${who}: ${text || code}`;
    const theirWords = /\((.*)\)$/.exec(text)?.[1];
    return `${who}: ${meaning}${theirWords ? ` (${theirWords})` : ''}`;
};
