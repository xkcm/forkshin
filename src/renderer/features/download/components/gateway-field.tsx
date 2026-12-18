import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { defaultGatewayUrl, useGatewayUrls } from '../gateway-url';

// Not from host.ts: Feishin's server forms import this file, and host.ts imports half the app.
import { TextInput } from '/@/shared/components/text-input/text-input';
import { ServerType } from '/@/shared/types/domain-types';

interface GatewayFieldProps {
    serverType: null | string;
    serverUrl: string;
}

/** Goes into any form about a server, and saves itself when that form is submitted. */
export const GatewayField = ({ serverType, serverUrl }: GatewayFieldProps) => {
    const { t } = useTranslation();
    const { getUrl, setUrl } = useGatewayUrls();
    const ref = useRef<HTMLInputElement>(null);
    // Kept when the server's own address is edited in the same form.
    const [initialUrl] = useState(() => getUrl(serverUrl));
    const [draft, setDraft] = useState<string>();
    const value = draft ?? getUrl(serverUrl) ?? initialUrl ?? '';

    useEffect(() => {
        const form = ref.current?.form;
        const save = () => setUrl(serverUrl, value);
        form?.addEventListener('submit', save);
        return () => form?.removeEventListener('submit', save);
    });

    if (serverType !== ServerType.NAVIDROME) return null;
    return (
        <TextInput
            description={t('forkshin.gatewayUrlDescription')}
            label={t('forkshin.gatewayUrl')}
            name="forkshin-gateway-url"
            onChange={(event) => setDraft(event.currentTarget.value)}
            placeholder={defaultGatewayUrl(serverUrl)}
            ref={ref}
            value={value}
        />
    );
};
