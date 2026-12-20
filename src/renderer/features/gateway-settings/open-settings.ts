import { useSettingsStore } from '../download/host';
import { Area } from './api';

import { openSettingsModal } from '/@/renderer/features/settings/utils/open-settings-modal';

/** Opens Feishin's settings at the tab of this page. */
export const openGatewaySettings = (area: Area) => {
    useSettingsStore.getState().actions.setSettings({ tab: `forkshin-${area}` });
    openSettingsModal();
};
