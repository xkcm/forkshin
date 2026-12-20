import i18n from '/@/i18n/i18n';

// English only, like the texts of the Download page. Names of sections, services and their
// settings are not here: the gateway sends them.
const en = {
    allTypes: 'All',
    artist: 'Artist',
    back: 'Back',
    building: 'Looking for music for you. This can take a minute.',
    clear: 'Clear',
    empty: 'Nothing here yet. Play some music from your library, or check which sources are on.',
    failed: 'The page could not be made: {{message}}',
    missing: 'Not in your library',
    next: 'Show next',
    noPreview: 'There is no preview of this track',
    noReleases: 'Nothing matches.',
    oldGateway: 'This version of music-gateway has no Discover. Update it on the server.',
    pausePreview: 'Stop the preview of {{title}}',
    playPreview: 'Preview {{title}}',
    plays_one: '{{short}} play',
    plays_other: '{{short}} plays',
    playSong: 'Play {{title}}',
    preview: 'Preview',
    previous: 'Show previous',
    problem: '{{source}} did not answer: {{message}}',
    refresh: 'Refresh',
    releaseCount_one: '{{count}} release',
    releaseCount_other: '{{count}} releases',
    releases: 'Discography',
    searchReleases: 'Search releases',
    settings: 'Discover settings',
    showAll: 'Show all',
    showLess: 'Show less',
    showMore: 'Show more',
    similar: 'Similar artists',
    title: 'Discover',
    topAlbums: 'Most popular albums',
    topTracks: 'Most popular tracks',
    types: { Album: 'Albums', EP: 'EPs', Single: 'Singles' },
    votes_one: '{{source}}, {{count}} vote',
    votes_other: '{{source}}, {{count}} votes',
};

i18n.addResourceBundle('en', 'translation', { forkshin: { discover: en } }, true, true);
