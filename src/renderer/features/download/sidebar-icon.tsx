import { RiDownloadCloud2Fill, RiDownloadCloud2Line } from 'react-icons/ri';

export const DownloadSidebarIcon = ({ active, size }: { active: boolean; size?: string }) =>
    active ? <RiDownloadCloud2Fill size={size} /> : <RiDownloadCloud2Line size={size} />;
