import { useTranslation } from 'react-i18next';

import { Gateway } from '../../download/gateway';
import {
    albumDetailStyles,
    AlbumMetadataExternalLinks,
    MetadataPillGroup,
    Text,
    useExternalLinks,
} from '../../download/host';
import { DiscoverItem } from '../api';
import { AlbumTracks } from './album-tracks';

const toPills = (names: string[]) => names.map((name) => ({ id: name, value: name }));

interface AlbumContentProps {
    album: DiscoverItem;
    gateway: Gateway;
    genres?: string[];
    label?: null | string;
    tracks: DiscoverItem[];
}

/** What Feishin has under the header of an album, made of its own parts. */
export const AlbumContent = ({ album, gateway, genres, label, tracks }: AlbumContentProps) => {
    const { t } = useTranslation();
    const links = useExternalLinks();

    return (
        <div className={albumDetailStyles.contentContainer}>
            <div className={albumDetailStyles.contentLayout}>
                <div className={albumDetailStyles.songsColumn}>
                    <AlbumTracks gateway={gateway} items={tracks} />
                </div>
                <div className={albumDetailStyles.metadataColumn}>
                    <MetadataPillGroup
                        items={toPills(genres ?? [])}
                        title={t('entity.genre', { count: genres?.length ?? 0 })}
                    />
                    <MetadataPillGroup
                        items={toPills(album.type ? [album.type] : [])}
                        title={t('common.tags')}
                    />
                    <MetadataPillGroup
                        items={toPills(label ? [label] : [])}
                        title={t('common.recordLabel')}
                    />
                    <AlbumMetadataExternalLinks
                        {...links}
                        albumArtist={album.artist}
                        albumName={album.title}
                    />
                </div>
            </div>
            {label && (
                <Text isMuted mt="lg" size="sm">
                    ℗ {album.releaseDate?.slice(0, 4)} {label}
                </Text>
            )}
        </div>
    );
};
