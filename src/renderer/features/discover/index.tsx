import './locales';

import { lazy } from 'react';
import { Route } from 'react-router';

import { registerSidebarItem } from '../download/register-sidebar-item';
import { DISCOVER_LABEL_KEY, DISCOVER_ROUTE, DISCOVER_SIDEBAR_ID } from './constants';

const DiscoverRoute = lazy(() => import('./components/discover-route'));
const AlbumRoute = lazy(() => import('./components/album-route'));
const ArtistRoute = lazy(() => import('./components/artist-route'));
const SectionRoute = lazy(() => import('./components/section-route'));
const SettingsRoute = lazy(() => import('./components/settings-route'));

registerSidebarItem({
    id: DISCOVER_SIDEBAR_ID,
    labelKey: DISCOVER_LABEL_KEY,
    route: DISCOVER_ROUTE,
});

export const discoverRoute = (
    <Route path={DISCOVER_ROUTE}>
        <Route element={<DiscoverRoute />} index />
        <Route element={<AlbumRoute />} path="album" />
        <Route element={<ArtistRoute />} path="artist" />
        <Route element={<SectionRoute />} path="section/:sectionId" />
        <Route element={<SettingsRoute />} path="settings" />
    </Route>
);
