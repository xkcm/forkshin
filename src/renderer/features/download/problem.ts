import { TFunction } from 'i18next';

import { Failure, ProviderInfo } from './gateway';
import { sourceName } from './provider-name';

type Problem = Partial<Pick<Failure, 'detail' | 'source' | 'stage'>> & {
    code?: null | string;
    message: null | string;
    provider: string;
};

/** Who failed, what that means, and in brackets what they said themselves. */
export const describeProblem = (
    { code, detail, message, provider, source, stage }: Problem,
    t: TFunction,
    providers?: ProviderInfo[],
) => {
    const who = [
        sourceName(provider, source ?? '', providers),
        stage === 'search' && t('forkshin.problem.search'),
    ]
        .filter(Boolean)
        .join(' · ');
    const meaning = code && t(`forkshin.problem.${code}`, { defaultValue: '' });
    // Without a meaning, the gateway's own sentence says the most.
    if (!meaning) return `${who}: ${detail || message || code}`;
    return `${who}: ${meaning}${detail ? ` (${detail})` : ''}`;
};
