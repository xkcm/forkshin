import { FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Gateway, Hit, Kind, QueueItem, useSearch } from '../gateway';
import { Button, Group, SegmentedControl, Spinner, Text, TextInput } from '../host';
import styles from './download-route.module.css';
import { EditionPanel } from './edition-panel';

interface ImportPanelProps {
    gateway: Gateway;
    item: QueueItem;
    onChoose: (kind: Kind, mbid: string) => void;
}

/** Lets the user say which album, or which track, a folder of the queue is. */
export const ImportPanel = ({ gateway, item, onChoose }: ImportPanelProps) => {
    const { t } = useTranslation();
    const isSingleFile = item.files === 1;
    // The gateway ends the names of its folders with a part of the job id.
    const [input, setInput] = useState(() => item.name.replace(/ \[[0-9a-f]{8}\]$/, ''));
    const [query, setQuery] = useState(input);
    const [kind, setKind] = useState<Kind>(isSingleFile ? 'track' : 'album');
    const [album, setAlbum] = useState<Hit | null>(null);
    const search = useSearch(gateway, kind, query);

    const submit = (event: FormEvent) => {
        event.preventDefault();
        setAlbum(null);
        setQuery(input.trim());
    };
    const choose = (hit: Hit) => {
        // A Deezer id is already one edition; a MusicBrainz one stands for all of them.
        if (kind === 'track' || hit.mbid.startsWith('deezer:')) onChoose(kind, hit.mbid);
        else setAlbum(hit);
    };

    if (album) {
        return (
            <EditionPanel
                gateway={gateway}
                mbid={album.mbid}
                onChoose={(releaseMbid) => onChoose('album', releaseMbid)}
            />
        );
    }

    return (
        <div className={styles.panel}>
            <Text fw={500} size="sm">
                {t('forkshin.queueItem.what')}
            </Text>
            <form onSubmit={submit}>
                <Group gap="sm" wrap="nowrap">
                    {isSingleFile && (
                        <SegmentedControl
                            data={[
                                { label: t('forkshin.kind.album'), value: 'album' },
                                { label: t('forkshin.kind.track'), value: 'track' },
                            ]}
                            onChange={(value) => setKind(value as Kind)}
                            value={kind}
                        />
                    )}
                    <TextInput
                        aria-label={t('forkshin.queueItem.what')}
                        className={styles.grow}
                        onChange={(event) => setInput(event.currentTarget.value)}
                        placeholder={t('forkshin.searchPlaceholder')}
                        value={input}
                    />
                    <Button
                        disabled={input.trim().length < 2}
                        loading={search.isFetching}
                        type="submit"
                    >
                        {t('forkshin.action.search')}
                    </Button>
                </Group>
            </form>
            {search.isLoading && <Spinner />}
            {search.error && <Text role="alert">{search.error.message}</Text>}
            {search.data?.length === 0 && <Text size="sm">{t('forkshin.noResults')}</Text>}
            {search.data?.map((hit) => (
                <button
                    className={styles.option}
                    key={hit.mbid}
                    onClick={() => choose(hit)}
                    type="button"
                >
                    <Text size="sm">
                        {hit.artist} – {hit.title}
                    </Text>
                    <Text size="sm" variant="secondary">
                        {[
                            hit.album,
                            hit.year,
                            hit.type,
                            hit.trackCount && t('forkshin.tracks', { count: hit.trackCount }),
                            (hit.navidromeAlbumId || hit.navidromeSongId) &&
                                t('forkshin.inLibrary'),
                        ]
                            .filter(Boolean)
                            .join(' · ')}
                    </Text>
                </button>
            ))}
        </div>
    );
};
