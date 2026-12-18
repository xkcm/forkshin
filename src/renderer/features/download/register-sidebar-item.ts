import { DOWNLOAD_LABEL_KEY, DOWNLOAD_ROUTE, DOWNLOAD_SIDEBAR_ID } from './constants';
import { useSettingsStore } from './host';

import i18n from '/@/i18n/i18n';

/**
 * Adds the sidebar item to the saved settings when it is missing. This replaces an entry
 * in upstream's defaults and a settings migration: bumping upstream's settings version
 * would make the next real migration skip this user.
 */
const ensureSidebarItem = () => {
    const { actions, general } = useSettingsStore.getState();
    const items = general.sidebarItems;
    const label = i18n.t(DOWNLOAD_LABEL_KEY);
    const current = items.find((item) => item.id === DOWNLOAD_SIDEBAR_ID);

    if (!current) {
        const item = { disabled: false, id: DOWNLOAD_SIDEBAR_ID, label, route: DOWNLOAD_ROUTE };
        const home = items.findIndex(({ id }) => id === 'Home');
        actions.setSidebarItems([...items.slice(0, home + 1), item, ...items.slice(home + 1)]);
    } else if (current.label !== label || current.route !== DOWNLOAD_ROUTE) {
        actions.setSidebarItems(
            items.map((item) =>
                item === current ? { ...item, label, route: DOWNLOAD_ROUTE } : item,
            ),
        );
    }
};

export const registerSidebarItem = () => {
    ensureSidebarItem();
    // Covers resetting or importing settings while the app runs.
    useSettingsStore.subscribe(ensureSidebarItem);
    i18n.on('languageChanged', ensureSidebarItem);
};
