import './locales';

import { lazy } from 'react';
import { Route } from 'react-router';

import { DOWNLOAD_LABEL_KEY, DOWNLOAD_ROUTE, DOWNLOAD_SIDEBAR_ID } from './constants';
import { registerSidebarItem } from './register-sidebar-item';

const DownloadRoute = lazy(() => import('./components/download-route'));

registerSidebarItem({
    id: DOWNLOAD_SIDEBAR_ID,
    labelKey: DOWNLOAD_LABEL_KEY,
    route: DOWNLOAD_ROUTE,
});

export const downloadRoute = <Route element={<DownloadRoute />} path={DOWNLOAD_ROUTE} />;
