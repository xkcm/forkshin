import { useSettingsStore } from './host';

import i18n from '/@/i18n/i18n';

type SidebarEntry = { id: string; labelKey: string; route: string };

/**
 * Adds the sidebar item to the saved settings when it is missing. This replaces an entry
 * in upstream's defaults and a settings migration: bumping upstream's settings version
 * would make the next real migration skip this user.
 */
const ensureSidebarItem = ({ id, labelKey, route }: SidebarEntry) => {
    const { actions, general } = useSettingsStore.getState();
    const items = general.sidebarItems;
    const label = i18n.t(labelKey);
    const current = items.find((item) => item.id === id);

    if (!current) {
        const item = { disabled: false, id, label, route };
        const home = items.findIndex((other) => other.id === 'Home');
        actions.setSidebarItems([...items.slice(0, home + 1), item, ...items.slice(home + 1)]);
    } else if (current.label !== label || current.route !== route) {
        actions.setSidebarItems(
            items.map((item) => (item === current ? { ...item, label, route } : item)),
        );
    }
};

export const registerSidebarItem = (entry: SidebarEntry) => {
    const ensure = () => ensureSidebarItem(entry);
    ensure();
    // Covers resetting or importing settings while the app runs.
    useSettingsStore.subscribe(ensure);
    i18n.on('languageChanged', ensure);
};
