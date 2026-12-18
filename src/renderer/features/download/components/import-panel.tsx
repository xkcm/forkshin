import { FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
    Gateway,
    Hit,
    ImportChoice,
    Kind,
    QueueDetails,
    QueueItem,
    useQueueDetails,
    useSearch,
} from '../gateway';
import { Button, Group, SegmentedControl, Spinner, Text, TextInput } from '../host';
import styles from './download-route.module.css';
import { EditionPanel } from './edition-panel';

interface ImportPanelProps {
    gateway: Gateway;
    item: QueueItem;
    onChoose: (choice: ImportChoice) => void;
}

const formatLength = (seconds: number) =>
    `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

const Tags = ({ tags }: { tags: QueueDetails['tags'] }) => {
    const { t } = useTranslation();
    const [isOpen, setIsOpen] = useState(false);

    return (
        <>
            <Group gap="sm">
                <Text size="sm">
                    {t('forkshin.queueItem.tags')}{' '}
                    {[tags.artist, tags.album].filter(Boolean).join(' – ') ||
                        t('forkshin.queueItem.noTags')}
                </Text>
                <Button onClick={() => setIsOpen(!isOpen)} size="compact-sm" variant="subtle">
                    {t(isOpen ? 'forkshin.action.hideTracks' : 'forkshin.action.showTracks')}
                </Button>
            </Group>
            {isOpen &&
                tags.tracks.map((track) => (
                    <Text key={track.file} size="sm" variant="secondary">
                        {[
                            // Some files have "3/12" there.
                            track.number.split('/')[0],
                            track.title || track.file,
                            track.lengthSeconds !== null && formatLength(track.lengthSeconds),
                        ]
                            .filter(Boolean)
                            .join(' · ')}
                    </Text>
                ))}
        </>
    );
};

type Choice = Omit<Hit, 'navidromeAlbumId' | 'navidromeSongId'> & Partial<Hit>;

const ImportForm = ({
    details,
    gateway,
    item,
    onChoose,
}: ImportPanelProps & { details?: QueueDetails }) => {
    const { t } = useTranslation();
    const isSingleFile = item.files === 1;
    const { candidates = [], tags } = details ?? {};
    const [input, setInput] = useState(
        () =>
            [tags?.artist, tags?.album].filter(Boolean).join(' ') ||
            // The gateway ends the names of its folders with a part of the job id.
            item.name.replace(/ \[[0-9a-f]{8}\]$/, ''),
    );
    const [kind, setKind] = useState<Kind>(isSingleFile ? 'track' : 'album');
    // Empty until the user searches, as long as there is something to suggest.
    const [query, setQuery] = useState(candidates.length && !isSingleFile ? '' : input);
    const [album, setAlbum] = useState<Choice | null>(null);
    const search = useSearch(gateway, kind, query);

    const submit = (event: FormEvent) => {
        event.preventDefault();
        setQuery(input.trim());
    };
    const choose = (hit: Choice) => {
        // A Deezer id is already one edition; a MusicBrainz one stands for all of them.
        if (kind === 'track' || hit.mbid.startsWith('deezer:')) onChoose({ kind, mbid: hit.mbid });
        else setAlbum(hit);
    };

    if (album) {
        return (
            <EditionPanel
                gateway={gateway}
                mbid={album.mbid}
                onChoose={(releaseMbid) => onChoose({ kind: 'album', mbid: releaseMbid })}
            />
        );
    }

    const choices: Choice[] = query ? (search.data ?? []) : candidates;

    return (
        <div className={styles.panel}>
            {tags && <Tags tags={tags} />}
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
            {choices.map((hit) => (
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
                    {kind === 'album' && hit.trackCount && hit.trackCount !== item.files && (
                        <Text fw={500} size="sm">
                            {t('forkshin.queueItem.otherCount', { count: item.files })}
                        </Text>
                    )}
                </button>
            ))}
            {tags && (
                <Group gap="sm">
                    <Text size="sm" variant="secondary">
                        {t('forkshin.queueItem.asIs')}
                    </Text>
                    <Button
                        // Without an artist it would end up in a folder without a name.
                        disabled={!tags.artist}
                        onClick={() => onChoose('as-is')}
                        size="compact-sm"
                    >
                        {t('forkshin.action.importAsIs')}
                    </Button>
                </Group>
            )}
        </div>
    );
};

/** Lets the user say which album, or which track, a folder of the queue is. */
export const ImportPanel = (props: ImportPanelProps) => {
    const details = useQueueDetails(props.gateway, props.item.name);

    // Without the details, e.g. from an older gateway, one can still search.
    return details.isLoading ? <Spinner /> : <ImportForm {...props} details={details.data} />;
};
