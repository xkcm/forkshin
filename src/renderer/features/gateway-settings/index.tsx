import './locales';
import { Area } from './api';
import styles from './gateway-settings.module.css';
import { SettingsPanel } from './settings-panel';

import i18n from '/@/i18n/i18n';
import { Tabs } from '/@/shared/components/tabs/tabs';

const AREAS: Area[] = ['discover', 'download'];
/** Saved by Feishin as the open tab, so it must differ from the names that upstream may use. */
const tabOf = (area: Area) => `forkshin-${area}`;

/** For Feishin's settings: our tabs, and what is in them. */
export const GatewayTabs = () =>
    AREAS.map((area) => (
        <Tabs.Tab key={area} value={tabOf(area)}>
            {i18n.t(`forkshin.settings.${area}`)}
        </Tabs.Tab>
    ));
export const GatewayPanels = () =>
    AREAS.map((area) => (
        <Tabs.Panel key={area} value={tabOf(area)}>
            <SettingsPanel area={area} />
        </Tabs.Panel>
    ));

/** The class of the row of tabs: one scrolling line, also on a phone. */
export const gatewayTabsClass = styles.tabs;
