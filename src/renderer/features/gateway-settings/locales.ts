import i18n from '/@/i18n/i18n';

// English only, like the other texts of the fork. What services are called and what their
// settings mean comes from the gateway.
const en = {
    address: 'Connection',
    advanced: 'Advanced',
    catalogs: 'Metadata sources',
    catalogsHelp:
        'Where search and tags come from. The first one is asked first, the others when it fails or finds nothing.',
    discover: 'Discover',
    download: 'Download',
    enable: 'Use {{name}}',
    isSet: 'Saved. Type to replace it.',
    move: 'Move {{name}}: drag, or press the up and down arrow keys',
    oldGateway: 'This version of music-gateway cannot be set up here. Update it on the server.',
    options: 'Options of {{name}}',
    page: 'Page',
    problems_one: '{{count}} service has a problem',
    problems_other: '{{count}} services have problems',
    providers: 'Download providers',
    providersHelp:
        'All that are on are searched. The one higher up is used when it has the music in full FLAC; the others step in when it fails.',
    rankings: 'Most popular',
    rankingsHelp: 'Who says which tracks and albums of an artist people play the most.',
    ratings: 'Ratings',
    ratingsHelp:
        'Who says how good an album is. The next one is asked when the first has no votes.',
    readOnly: 'Only a Navidrome administrator can change what everyone shares.',
    sections: 'On the page',
    sources: 'Sources',
    sourcesHelp: 'The first one that knows the answer is used, the others step in when it fails.',
    test: 'Test',
    testOk: 'Works',
};

i18n.addResourceBundle('en', 'translation', { forkshin: { settings: en } }, true, true);
