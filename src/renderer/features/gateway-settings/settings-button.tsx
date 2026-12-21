import { useTranslation } from 'react-i18next';

import { Gateway } from '../download/gateway';
import { ActionIcon } from '../download/host';
import { Area, useSettingsProblems } from './api';
import styles from './gateway-settings.module.css';
import { openGatewaySettings } from './open-settings';

/** The button that opens the settings of a page, with a mark when a service of it has a problem. */
export const SettingsButton = ({
    area,
    gateway,
    label,
}: {
    area: Area;
    gateway: Gateway;
    label: string;
}) => {
    const { t } = useTranslation();
    const problems = useSettingsProblems(gateway, area);
    const text = problems
        ? `${label}. ${t('forkshin.settings.problems', { count: problems })}`
        : label;
    return (
        <span className={styles.settingsButton}>
            <ActionIcon
                aria-label={label}
                icon="settings"
                onClick={() => openGatewaySettings(area)}
                tooltip={{ label: text }}
                variant="subtle"
            />
            {problems > 0 && <span aria-hidden className={styles.problemDot} />}
        </span>
    );
};
