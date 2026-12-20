import { RiCompass3Fill, RiCompass3Line } from 'react-icons/ri';

export const DiscoverSidebarIcon = ({ active, size }: { active: boolean; size?: string }) =>
    active ? <RiCompass3Fill size={size} /> : <RiCompass3Line size={size} />;
