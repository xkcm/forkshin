import { ComponentProps, createContext, ReactNode, useContext, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Gateway, useGateway, useJobActions, useJobs } from '../../download/gateway';
import {
    AlbumDetailSongsTable,
    Button,
    DefaultItemControlProps,
    Group,
    ItemControls,
    ItemListKey,
    ItemListStateActions,
    ItemTableListColumn,
    playSongFromItemListControl,
    Song,
    Stack,
    TableColumn,
    Text,
    useDefaultItemListControls,
    usePlayer,
    useSettingsStore,
} from '../../download/host';
import { ReleaseTrack, useLibraryAlbum } from '../api';
import { isNumberColumn, toSong, TrackCell } from './album-tracks';
import { usePlayItem } from './play-item';

export type TableProps = Partial<ComponentProps<typeof AlbumDetailSongsTable>> & { songs: Song[] };
type CellProps = ComponentProps<typeof ItemTableListColumn>;

const HIDDEN_KEY = 'forkshin.hideMissing';
/** Menus and the like, which are for songs of the library only. */
const ROW_CONTROLS = ['onClick', 'onExpand', 'onFavorite', 'onMore', 'onPlay', 'onRating'] as const;

const Missing = createContext<null | { gateway: Gateway; tracks: Map<string, ReleaseTrack> }>(null);

/** What the table selects, plays and drags never includes a track that is not in the library. */
const ownedOnly = (
    state: ItemListStateActions,
    missing: Map<string, ReleaseTrack>,
): ItemListStateActions => {
    const isOwned = (item: unknown) => !missing.has((item as Song).id);
    return {
        ...state,
        // Shift-click counts rows with this, so it has to match what getData gives.
        findItemIndex: (rowId) =>
            state
                .getData()
                .filter(isOwned)
                .findIndex((item) => (item as Song).id === rowId),
        getData: () => state.getData().filter(isOwned),
        getSelected: () => state.getSelected().filter(isOwned),
    };
};

const Cell = (props: CellProps) => {
    const { gateway, tracks } = useContext(Missing)!;
    const type = props.columns[props.columnIndex].id as TableColumn;
    const row = props.getRowItem?.(props.rowIndex) ?? props.data[props.rowIndex];
    const isHeader = props.enableHeader && props.rowIndex === 0;
    const track = isHeader ? undefined : tracks.get((row as null | Song)?.id ?? '');
    const internalState = useMemo(
        () => ownedOnly(props.internalState, tracks),
        [props.internalState, tracks],
    );

    if (!track) return <ItemTableListColumn {...props} internalState={internalState} />;

    const faded = { ...props.style, opacity: 0.5 };
    if (type === TableColumn.ACTIONS || isNumberColumn(type)) {
        return (
            <TrackCell
                {...props}
                controls={props.controls}
                enableDrag={false}
                gateway={gateway}
                index={track.position - 1}
                item={track}
                items={[...tracks.values()]}
                style={type === TableColumn.ACTIONS ? props.style : faded}
                type={type}
            />
        );
    }
    return <ItemTableListColumn {...props} enableDrag={false} style={faded} />;
};

interface LibrarySongsProps {
    albumId: string;
    children: (table: TableProps) => ReactNode;
    songs: Song[];
}

/**
 * The songs of an album in the library, with what is missing from it in its place. Gives the table
 * what it would get anyway when nothing is missing or nothing is known.
 */
const LibrarySongs = ({ albumId, children, songs }: LibrarySongsProps) => {
    const { t } = useTranslation();
    const gateway = useGateway();
    const { data } = useLibraryAlbum(gateway, albumId);
    const jobs = useJobs(gateway);
    const { download } = useJobActions(gateway);
    const player = usePlayer();
    const defaults = useDefaultItemListControls();
    const { play } = usePlayItem(gateway);
    const config = useSettingsStore((state) => state.lists[ItemListKey.ALBUM_DETAIL]?.table);
    const [isHidden, setHidden] = useState(() => localStorage.getItem(HIDDEN_KEY) === 'true');

    const missing = useMemo(
        () =>
            new Map(
                (data?.tracks ?? [])
                    .filter((track) => !track.navidromeSongId)
                    .map((track) => [track.ref, track]),
            ),
        [data],
    );

    const merged = useMemo(() => {
        const left = new Map(songs.map((song) => [song.id, song]));
        const all = (data?.tracks ?? []).flatMap((track, index) => {
            if (!track.navidromeSongId) {
                const extra = {
                    _itemType: undefined,
                    _serverId: undefined,
                    discNumber: track.disc,
                    trackNumber: track.position,
                };
                return [toSong(track, index, gateway.serverId, extra as unknown as Partial<Song>)];
            }
            const song = left.get(track.navidromeSongId);
            left.delete(track.navidromeSongId);
            return song ? [song] : [];
        });
        return [...all, ...left.values()];
    }, [data, gateway.serverId, songs]);

    const overrideControls = useMemo(() => {
        const controls: Record<string, (args: DefaultItemControlProps) => unknown> = {};
        const guard = (args: DefaultItemControlProps) =>
            args.internalState
                ? { ...args, internalState: ownedOnly(args.internalState, missing) }
                : args;
        const isMissing = (args: DefaultItemControlProps) =>
            missing.has((args.item as null | Song)?.id ?? '');

        for (const name of ROW_CONTROLS) {
            const control = defaults[name] as
                | ((args: DefaultItemControlProps) => unknown)
                | undefined;
            if (control) controls[name] = (args) => !isMissing(args) && control(guard(args));
        }
        controls.onDoubleClick = (args) => {
            const track = missing.get((args.item as null | Song)?.id ?? '');
            if (track) return play(track, [...missing.values()]);
            if (!args.item) return undefined;
            const { index, internalState, meta } = guard(args);
            return playSongFromItemListControl({
                index,
                internalState,
                item: args.item as Song,
                meta,
                player,
            });
        };
        return controls as unknown as Partial<ItemControls>;
    }, [defaults, missing, play, player]);

    // Without it there would be no way to download a track.
    const columns = useMemo(() => {
        const chosen = config?.columns ?? [];
        if (chosen.some(({ id, isEnabled }) => id === TableColumn.ACTIONS && isEnabled)) {
            return chosen;
        }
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

    const context = useMemo(() => ({ gateway, tracks: missing }), [gateway, missing]);

    if (!missing.size) return children({ songs });

    const wanted = [...missing.values()].filter(
        ({ downloadId }) =>
            downloadId &&
            !jobs.data?.some(
                (job) => job.mbid === downloadId && !['failed', 'not_found'].includes(job.state),
            ),
    );
    const toggle = () => {
        localStorage.setItem(HIDDEN_KEY, String(!isHidden));
        setHidden(!isHidden);
    };

    return (
        <Missing.Provider value={context}>
            <Stack gap="md">
                <Group data-missing-tracks justify="space-between">
                    <Text isMuted size="sm">
                        {t('forkshin.discover.owned', {
                            owned: merged.length - missing.size,
                            total: merged.length,
                        })}
                    </Text>
                    <Group gap="xs">
                        <Button onClick={toggle} size="compact-sm" variant="subtle">
                            {t(`forkshin.discover.${isHidden ? 'showMissing' : 'hideMissing'}`)}
                        </Button>
                        <Button
                            disabled={!wanted.length}
                            onClick={() =>
                                wanted.forEach(({ downloadId }) =>
                                    download.mutate({ kind: 'track', mbid: downloadId! }),
                                )
                            }
                            size="compact-sm"
                        >
                            {t('forkshin.discover.downloadMissing')}
                        </Button>
                    </Group>
                </Group>
                {children(
                    isHidden
                        ? { songs }
                        : { CellComponent: Cell, columns, overrideControls, songs: merged },
                )}
            </Stack>
        </Missing.Provider>
    );
};

export default LibrarySongs;
