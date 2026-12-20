import i18n from '/@/i18n/i18n';

// English only, like the texts of the Download page. Names of sections, services and their
// settings are not here: the gateway sends them.
const en = {
    albums: 'Albums and singles',
    back: 'Back',
    building: 'Looking for music for you. This can take a minute.',
    empty: 'Nothing here yet. Play some music from your library, or check which sources are on.',
    failed: 'The page could not be made: {{message}}',
    next: 'Show next',
    noPreview: 'There is no preview of this track',
    oldGateway: 'This version of music-gateway has no Discover. Update it on the server.',
    pausePreview: 'Stop the preview of {{title}}',
    playPreview: 'Preview {{title}}',
    playSong: 'Play {{title}}',
    previous: 'Show previous',
    problem: '{{source}} did not answer: {{message}}',
    refresh: 'Refresh',
    settings: {
        adminOnly: 'Only a Navidrome administrator can change what everyone shares.',
        down: 'Move {{name}} down',
        enable: 'Use {{name}}',
        isSet: 'Saved. Type to replace it.',
        saved: 'Saved',
        sections: 'What is on the page',
        sourceOrder:
            'The first one in the list that knows the answer is used; the others step in when it fails or is off.',
        sources: 'Where the data comes from',
        test: 'Test',
        testOk: 'Works',
        title: 'Discover settings',
        up: 'Move {{name}} up',
    },
    showAll: 'Show all',
    similar: 'Similar artists',
    title: 'Discover',
};

i18n.addResourceBundle('en', 'translation', { forkshin: { discover: en } }, true, true);
