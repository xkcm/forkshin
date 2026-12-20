import { TFunction } from 'i18next';

import { Gateway, GatewayError } from './gateway';

/** What to tell the user when a request to the gateway failed. */
export const describeError = (error: Error, gateway: Gateway, t: TFunction) => {
    const { code, status } =
        error instanceof GatewayError ? error : { code: undefined, status: -1 };
    if (code === 'down') return t('forkshin.error.down', { status });
    if (code === 'wrong_address') return t('forkshin.error.wrongAddress', { url: gateway.url });
    if (status === 0) return t('forkshin.error.unreachable', { url: gateway.url });
    if (status === 401) return t('forkshin.error.unauthorized');
    return t('forkshin.error.generic', { message: error.message });
};
