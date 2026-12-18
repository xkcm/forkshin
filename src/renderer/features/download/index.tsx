import './locales';

import { lazy } from 'react';
import { Route } from 'react-router';

import { DOWNLOAD_ROUTE } from './constants';
import { registerSidebarItem } from './register-sidebar-item';

const DownloadRoute = lazy(() => import('./components/download-route'));

registerSidebarItem();

export const downloadRoute = <Route element={<DownloadRoute />} path={DOWNLOAD_ROUTE} />;
