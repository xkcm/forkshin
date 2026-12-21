import { ComponentProps, createContext, useContext, useMemo } from 'react';

import { Gateway } from '../../download/gateway';
import {
    AlbumDetailSongsTable,
    ItemListKey,
    ItemTableListColumn,
    LibraryItem,
    ServerType,
    Song,
    TableColumn,
    TableColumnContainer,
    useSettingsStore,
} from '../../download/host';
import { DiscoverItem } from '../api';
import styles from './discover.module.css';
import { DownloadItem, useItemJob } from './download-item';
import { PlayItem, usePlayItem } from './play-item';

type CellProps = ComponentProps<typeof ItemTableListColumn>;

/** Cells are made by the table, so they cannot get this from their parent. */
const Tracks = createContext<null | { gateway: Gateway; items: DiscoverItem[] }>(null);

export const toSong = (
    {
        album,
        artist,
        coverUrl,
        lengthSeconds,
        navidromeArtistId,
        ref,
        releaseDate,
        title,
    }: DiscoverItem,
    index: number,
    serverId: string,
    extra?: Partial<Song>,
): Song => {
    const artists = [
        {
            id: navidromeArtistId ?? '',
            imageId: null,
            imageUrl: null,
            name: artist,
            userFavorite: false,
            userRating: null,
        },
    ];
    const known = {
        _itemType: LibraryItem.SONG,
        _serverId: serverId,
        _serverType: ServerType.NAVIDROME,
        album,
        albumArtistName: artist,
        albumArtists: artists,
        artistName: artist,
        artists,
        discNumber: 1,
        duration: (lengthSeconds ?? 0) * 1000,
        genres: [],
        id: ref,
        imageUrl: coverUrl || null,
        name: title,
        releaseDate,
        releaseYear: releaseDate ? Number(releaseDate.slice(0, 4)) : null,
        sortName: title,
        trackNumber: index + 1,
        ...extra,
    };
    // A column waits for what is undefined, and leaves empty what is null. Only a favorite and a
    // rating have to be undefined: with null they could be set.
    return new Proxy(known as unknown as Song, {
        get: (song, key) =>
            key in song || key === 'userFavorite' || key === 'userRating' || typeof key === 'symbol'
                ? song[key as keyof Song]
                : null,
    });
};

export const isNumberColumn = (id: TableColumn) =>
    id === TableColumn.TRACK_NUMBER || id === TableColumn.ROW_INDEX;

export const TrackCell = (
    props: CellProps & {
        gateway: Gateway;
        index: number;
        item: DiscoverItem;
        items: DiscoverItem[];
        type: TableColumn;
    },
) => {
    const { gateway, index, item, items, type } = props;
    const job = useItemJob(gateway, item);
    const navidromeSongId = item.navidromeSongId ?? job?.navidromeSongId ?? null;
    const current = { ...item, navidromeSongId };

    return (
        <TableColumnContainer {...props}>
            {type === TableColumn.ACTIONS ? (
                <DownloadItem gateway={gateway} isCompact item={current} />
            ) : (
                <div className={styles.number}>
                    <span>{index + 1}</span>
                    <PlayItem gateway={gateway} isPlain item={current} list={items} />
                </div>
            )}
        </TableColumnContainer>
    );
};

/** The cells of the library, except for what works differently with a track that is not there. */
const Cell = (props: CellProps) => {
    const { gateway, items } = useContext(Tracks)!;
    const type = props.columns[props.columnIndex].id as TableColumn;
    const row = props.getRowItem?.(props.rowIndex) ?? props.data[props.rowIndex];
    const index = items.findIndex(({ ref }) => ref === (row as null | Song)?.id);
    const isHeader = props.enableHeader && props.rowIndex === 0;

    if (isHeader || index < 0 || !(type === TableColumn.ACTIONS || isNumberColumn(type))) {
        return <ItemTableListColumn {...props} />;
    }
    return (
        <TrackCell
            {...props}
            controls={props.controls}
            gateway={gateway}
            index={index}
            item={items[index]}
            items={items}
            type={type}
        />
    );
};

interface AlbumTracksProps {
    gateway: Gateway;
    items: DiscoverItem[];
}

/** The same table as of an album in the library, with the columns that were chosen for that one. */
export const AlbumTracks = ({ gateway, items }: AlbumTracksProps) => {
    const { play, playing } = usePlayItem(gateway);
    const config = useSettingsStore((state) => state.lists[ItemListKey.ALBUM_DETAIL]?.table);
    const { serverId } = gateway;

    const columns = useMemo(() => {
        const chosen = config?.columns ?? [];
        // Without it there would be no way to download a track.
        const isThere = chosen.some(({ id, isEnabled }) => id === TableColumn.ACTIONS && isEnabled);
        if (isThere) return chosen;
        return [
            ...chosen.filter(({ id }) => id !== TableColumn.ACTIONS),
            {
                align: 'center' as const,
                id: TableColumn.ACTIONS,
                isEnabled: true,
                pinned: null,
                width: 60,
            },
        ];
    }, [config?.columns]);
    const songs = useMemo(
        () => items.map((item, index) => toSong(item, index, serverId)),
        [items, serverId],
    );
    const context = useMemo(() => ({ gateway, items }), [gateway, items]);
    const controls = useMemo(
        () => ({
            onDoubleClick: ({ item }: { item?: unknown }) => {
                const track = items.find(({ ref }) => ref === (item as Song | undefined)?.id);
                if (track) play(track, items);
            },
            // Its menu is for songs of the library.
            onMore: () => {},
        }),
        [items, play],
    );

    return (
        <Tracks.Provider value={context}>
            <AlbumDetailSongsTable
                activeRowId={playing ?? undefined}
                CellComponent={Cell}
                columns={columns}
                enableDrag={false}
                enableSelection={false}
                overrideControls={controls}
                songs={songs}
            />
        </Tracks.Provider>
    );
};
