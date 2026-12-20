import clsx from 'clsx';
import { useState } from 'react';

import { Icon } from '../../download/host';
import styles from './discover.module.css';

interface CoverProps {
    kind: 'album' | 'artist' | 'track';
    url: string;
}

export const Cover = ({ kind, url }: CoverProps) => {
    // The address that failed, so that another one gets its chance.
    const [broken, setBroken] = useState<string>();

    return (
        <div className={clsx(styles.cover, kind === 'artist' && styles.round)}>
            {url && broken !== url ? (
                <img alt="" loading="lazy" onError={() => setBroken(url)} src={url} />
            ) : (
                <Icon color="muted" icon={kind} size="2xl" />
            )}
        </div>
    );
};
