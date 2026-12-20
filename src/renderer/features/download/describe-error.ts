import { TFunction } from 'i18next';

import { Gateway, GatewayError } from './gateway';

/** What to tell the user when a request to the gateway failed. */
export const describeError = (error: Error, gateway: Gateway, t: TFunction) => {
    const status = error instanceof GatewayError ? error.status : -1;
    if (status === 0) return t('forkshin.error.unreachable', { url: gateway.url });
    if (status === 401) return t('forkshin.error.unauthorized');
    return t('forkshin.error.generic', { message: error.message });
};
