import { ReactNode } from 'react';

import { Icon, Text } from '../host';
import styles from './download-route.module.css';

interface NoticeProps {
    children: ReactNode;
    /** Something is broken, and not only different from what was asked for. */
    isError?: boolean;
}

/** A line that must not be missed. Only the icon is red: red text is hard to read on black. */
export const Notice = ({ children, isError }: NoticeProps) => (
    <div className={styles.notice}>
        <Icon color={isError ? 'error' : 'default'} icon={isError ? 'error' : 'warn'} size="md" />
        <Text className={styles.noticeText} fw={500} size="sm">
            {children}
        </Text>
    </div>
);

/** What a tab says when there is nothing in it. */
export const Empty = ({ children, icon }: { children: ReactNode; icon: 'download' | 'search' }) => (
    <div className={styles.empty}>
        <Icon color="muted" icon={icon} size="3xl" />
        <Text isMuted>{children}</Text>
    </div>
);
