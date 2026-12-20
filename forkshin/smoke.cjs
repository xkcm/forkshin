/**
 * Opens the built web app in Electron against a fake server and clicks through the
 * Download and Discover pages. Catches updates that still compile but break the fork.
 * Usage: electron forkshin/smoke.cjs [screenshot.png]   (needs `pnpm build:web` first)
 */
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

const { version } = require('../package.json');

const WEB = path.join(__dirname, '../out/web');
const MBID = 'b1392450-e666-3926-a536-22c65f834433';
const TYPES = { '.css': 'text/css', '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json' };
const screenshot = process.argv[2] && !process.argv[2].endsWith('.cjs') ? process.argv[2] : process.argv[3];

app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'forkshin-smoke-')));
app.disableHardwareAcceleration();
// The web build looks for "Electron" here and would expect the desktop preload API.
app.userAgentFallback = app.userAgentFallback.replace(/\S*(Electron|feishin)\/\S+\s?/gi, '');

const album = {
    artist: 'Radiohead', coverUrl: 'data:,', mbid: MBID, navidromeAlbumId: null,
    album: null, kind: 'album', navidromeSongId: null, title: 'Smoke Album', trackCount: 10, type: 'Album', year: 2000,
};
const edition = {
    disambiguation: 'deluxe', discCount: 1, format: 'CD', releaseMbid: 'r', title: 'Smoke Album', trackCount: 12, year: 2001,
};
const source = {
    bitDepth: null, bitRate: 320, complete: true, folder: 'Music\\Smoke', format: 'mp3', hasFreeUploadSlot: true,
    id: 's', queueLength: 0, sampleRate: 44100, sizeBytes: 1e8, provider: 'slskd', trackCount: 12, uploadSpeed: 1e6, username: 'peer',
};
const similar = {
    ...source, complete: false, difference: { extraTracks: 0, lengthSeconds: null, missingTracks: 2, version: null },
    format: 'flac', id: 's2', provider: 'othershop', trackCount: 10, uploadSpeed: 0, username: 'peer2',
};
let job = null;
let polls = 0;
let authorization = '';
let deleted = null;
let imported = null;
const waiting = { attempt: 3, files: 9, jobId: null, maxAttempts: 3, name: 'B', retryInSeconds: 0, sizeBytes: 3e8, state: 'needs_manual' };
const demo = { ...waiting, files: 10, name: 'Demo #1' };
let keptTags = null;
let requested = '';
const ofJob = { ...waiting, jobId: 'job', name: 'Radiohead - Smoke Album [1a2b3c4d]', title: 'Radiohead - Smoke Album' };

const art = (color) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><rect width="9" height="9" fill="${color}"/></svg>`)}`;
const item = (kind, title, more) => ({
    album: null, artist: 'Found Artist', coverUrl: art('teal'), downloadId: null, hasPreview: kind === 'track', kind, lengthSeconds: null,
    navidromeAlbumId: null, navidromeSongId: null, ref: `any:${title}`, releaseDate: null, title, type: null, ...more,
});
const found = item('album', 'Found Album', { downloadId: 'deezer:7', releaseDate: '2026-12-01', type: 'Album' });
const tracks = [
    item('track', 'Owned Song', { lengthSeconds: 61, navidromeSongId: 'song-1' }),
    item('track', 'New Song', { downloadId: 'deezer:8', lengthSeconds: 125 }),
];
const discoverSettings = {
    canEditShared: true,
    general: [{ enabled: true, fields: [{ key: 'refreshHours', label: 'Refresh every (hours)', max: 168, min: 1, type: 'number', value: 12 }], name: 'general' }],
    sections: [{ description: 'Newest music.', enabled: true, fields: [{ key: 'singles', label: 'Show singles', type: 'toggle', value: true }], label: 'New releases', name: 'releases' }],
    sources: ['First', 'Second'].map((label) => ({
        capabilities: ['album'], description: 'A service.', enabled: true, label, name: label.toLowerCase(), status: null,
        fields: [{ key: 'token', isSet: true, label: `${label} token`, type: 'secret', value: '' }, { key: 'url', label: `${label} address`, type: 'url', value: 'https://one.example.com' }],
    })),
};
// Five seconds of silence.
const samples = Buffer.alloc(40_000, 128);
const wav = Buffer.from('UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=', 'base64');
wav.writeUInt32LE(36 + samples.length, 4);
wav.writeUInt32LE(samples.length, 40);
const sample = `data:audio/wav;base64,${Buffer.concat([wav, samples]).toString('base64')}`;
let isDown = false;
let discoverPolls = 0;
let discoverSaved = null;
const discover = (route, method, body) => {
    if (route === '/album') return { album: found, tracks };
    if (route === '/artist') return { albums: [found], coverUrl: art('navy'), name: 'Found Artist', similar: [item('artist', 'Close Artist')] };
    if (route === '/preview') return { url: sample };
    if (route === '/test') return { message: 'no such user', ok: false };
    if (method === 'PUT') discoverSaved = JSON.parse(body);
    if (route === '/settings') return discoverSettings;
    const sections = [
        { id: 'because-x', items: Array.from({ length: 12 }, (_, i) => item('artist', `Artist ${i + 1}`, { coverUrl: art(`hsl(${i * 30} 50% 40%)`) })), title: 'Because you listen to X' },
        { id: 'releases', items: [found, item('album', 'Second Album', { navidromeAlbumId: 'album-1', ref: 'any:2' })], title: 'New releases' },
        { id: 'weekly', items: tracks, title: 'Weekly Exploration' },
    ];
    const isBuilding = ++discoverPolls < 3;
    return { builtAt: null, error: null, isBuilding, problems: [], sections: isBuilding ? [] : sections };
};

const server = http.createServer((req, res) => {
    const { pathname } = new URL(req.url, 'http://x');
    const send = (body, status = 200) => {
        res.writeHead(status, { 'Content-Type': 'application/json', 'x-total-count': '0' });
        res.end(JSON.stringify(body));
    };
    if (pathname.startsWith('/gateway/')) {
        authorization = req.headers.authorization ?? '';
        if (isDown) return res.writeHead(502, { 'Content-Type': 'text/plain' }).end('Bad Gateway');
        const [, discoverRoute] = /\/discover(\/.*)?$/.exec(pathname) ?? [];
        if (pathname.includes('/api/discover')) {
            let body = '';
            req.on('data', (chunk) => (body += chunk));
            req.on('end', () => send(discover(discoverRoute, req.method, body)));
            return;
        }
        if (pathname.endsWith('/status')) {
            return send({ disk: { freeBytes: 20 * 1024 ** 3, minFreeBytes: 5 * 1024 ** 3, ok: true }, features: { chooseProvider: true, delete: true, discover: true, review: true, tracks: true }, minQueryLength: 2, providerInfo: [{ estimatesSize: false, hasPeers: true, label: 'Soulseek', name: 'slskd' }, { estimatesSize: true, hasPeers: false, label: 'Other Shop', name: 'othershop' }], providers: ['slskd', 'othershop'], trashDays: 7, providerStatus: { slskd: { code: 'session_expired', detail: '401', message: 'slskd: the session is invalid or has expired (401)', ok: false } } });
        }
        if (pathname.includes('/library/')) {
            let body = '';
            req.on('data', (chunk) => (body += chunk));
            req.on('end', () => {
                if (!body) return send({});
                const { ids, songIds } = JSON.parse(body);
                if (ids) return send({ songs: [{ album: 'Old Album', artist: 'Old Artist', id: `song-of-${ids[0]}`, sizeBytes: 3e7, title: 'Old Song' }] });
                deleted = songIds;
                send({ deleted: songIds.length });
            });
            return;
        }
        if (pathname.endsWith('/queue')) return send([!imported && waiting, ofJob, !keptTags && demo].filter(Boolean));
        if (pathname.endsWith('/as-is')) {
            keptTags = decodeURIComponent(pathname.split('/').at(-2));
            return send({ imported: true });
        }
        if (pathname.includes('/queue/') && req.method === 'GET') {
            const tracks = [{ artist: 'bambi', file: '01.flac', lengthSeconds: 125, number: '1/9', title: 'First Song' }];
            return send({
                candidates: [{ ...album, isEdition: true, matchesFiles: false, mbid: 'deezer:5', title: 'Suggested Album' }],
                tags: { album: 'B', artist: 'bambi', files: 9, tracks },
            });
        }
        if (pathname.endsWith('/queue/import')) {
            let body = '';
            req.on('data', (chunk) => (body += chunk));
            req.on('end', () => {
                imported = body;
                send({ directory: 'B' }, 202);
            });
            return;
        }
        if (pathname.endsWith('/search')) return send([album]);
        if (pathname.endsWith('/editions')) return send([edition]);
        if (pathname.endsWith('/sources')) return send([source, similar]);
        if (pathname.endsWith('/download')) {
            req.on('data', (chunk) => (requested += chunk));
            job = { ...album, id: 'job', progress: 0, reason: 'mp3_only', releaseMbid: 'r', state: 'choosing' };
            return send({ jobId: 'job' }, 202);
        }
        if (pathname.endsWith('/source')) {
            const download = { bitRate: 320, bytes: 4e7, filesDone: 5, filesTotal: 12, folder: 'Music\\Smoke', format: 'mp3', provider: 'slskd', sizeBytes: 1e8, source: 'peer', speedBytesPerSecond: 3 * 1024 ** 2 };
            Object.assign(job, { download, progress: 0.4, reason: null, state: 'downloading' });
            return send(job, 202);
        }
        if (pathname.endsWith('/import')) {
            Object.assign(job, { navidromeAlbumId: 'album-1', reason: null, state: 'ready' });
            return send(job, 202);
        }
        if (req.method === 'DELETE') {
            job = null;
            return res.writeHead(204).end();
        }
        if (job?.state === 'downloading' && ++polls > 4) {
            Object.assign(job, { failures: [{ folder: 'f', code: 'not_available', detail: 'Stream error: 404', message: 'othershop: the provider does not have it for download (Stream error: 404)', provider: 'othershop', source: 'othershop', stage: 'download' }], reason: 'not_imported', state: 'needs_review' });
        }
        return send(job ? [job] : []);
    }
    if (pathname.startsWith('/rest/')) {
        const user = { adminRole: true, folder: [1], username: 'żółw' };
        return send({
            'subsonic-response': {
                indexes: { ignoredArticles: '', index: [{ artist: deleted ? [] : [{ id: 'artist-1', name: 'Old Artist' }], name: 'O' }], lastModified: 0 },
                openSubsonicExtensions: [], serverVersion: '0.65.0', status: 'ok',
                type: 'navidrome', user, version: '1.16.1',
            },
        });
    }
    if (pathname === '/auth/login') {
        return send({ id: 'user', isAdmin: true, name: 'żółw', subsonicSalt: 'salt', subsonicToken: 'token', token: 'token', username: 'żółw' });
    }
    if (pathname.startsWith('/api/') || pathname.startsWith('/auth/')) return send([]);
    const file = path.join(WEB, pathname === '/' ? 'index.html' : path.normalize(pathname));
    fs.readFile(file, (error, data) => {
        res.writeHead(error ? 404 : 200, { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
        res.end(data);
    });
});

const run = async () => {
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const origin = `http://127.0.0.1:${server.address().port}`;
    const window = new BrowserWindow({ height: 800, show: false, webPreferences: { offscreen: true }, width: 1280 });
    const errors = [];
    window.webContents.on('console-message', (event) => {
        if (event.level === 'error') errors.push(event.message);
    });
    const js = (code) => window.webContents.executeJavaScript(code);
    const step = async (name, expression) => {
        const deadline = Date.now() + 35_000;
        while (!(await js(`Boolean(${expression})`).catch(() => false))) {
            if (Date.now() > deadline) {
                const text = await js('document.body.innerText.slice(0, 1500)');
                throw new Error(`${name}\nPage text:\n${text}\nConsole errors:\n${errors.slice(0, 10).join('\n')}`);
            }
            await new Promise((resolve) => setTimeout(resolve, 100));
        }
        console.log(`ok - ${name}`);
    };
    const button = (text) => `[...document.querySelectorAll('main button')].find((b) => b.checkVisibility() && b.innerText.trim() === '${text}')`;

    const option = (text) => `[...document.querySelectorAll('main button')].find((b) => b.checkVisibility() && b.innerText.includes('${text}'))`;
    const tab = (text) => `[...document.querySelectorAll('main [role=tab]')].find((b) => b.innerText.trim().startsWith('${text}'))`;
    const capture = async (file) => {
        await new Promise((resolve) => setTimeout(resolve, 600));
        fs.writeFileSync(file, (await window.webContents.capturePage()).toPNG());
    };

    await window.loadURL(origin);
    await js(`localStorage.setItem('version', ${JSON.stringify(JSON.stringify(version))}); // no release notes`);
    window.webContents.reload();

    const field = (label) => `[...document.querySelectorAll('input')].find((i) => i.labels?.[0]?.innerText.startsWith('${label}'))`;
    const fill = async (label, text) => {
        await js(`${field(label)}.focus(); ${field(label)}.select()`);
        await window.webContents.insertText(text);
    };
    await step('the login form asks for the gateway', field('music-gateway address'));
    await fill('URL', 'https://navidrome.example.com');
    await step('it suggests an address', `${field('music-gateway address')}.placeholder === 'https://music-gateway.example.com'`);
    await fill('URL', origin);
    await fill('music-gateway address', `${origin}/gateway/`);
    await fill('Username', 'żółw');
    await fill('Password', 'secret');
    if (screenshot) await capture(screenshot.replace('.png', '-login.png'));
    await js(`document.querySelector('form button[type=submit]').click()`);

    const link = `document.querySelector('#left-sidebar a[href$="#/download"]')`;
    await step('sidebar has the Download item', link);
    await step('the item has its own icon and label', `${link}.querySelector('svg') && ${link}.innerText.trim() === 'Download'`);
    await js(`${link}.click()`);
    await step('the page opens and shows disk space', `document.querySelector('main').innerText.includes('20.0 GB free')`);
    await js(`document.querySelector('main button[aria-label="Gateway address"]').click()`);
    await step('the page shows the address from the login form', `${field('music-gateway address')}?.value === '${origin}/gateway'`);
    await js(`document.querySelector('main button[aria-label="Gateway address"]').click()`);
    await step('the address form closes', `!${field('music-gateway address')}`);
    await js(`document.querySelector('main form input').focus()`);
    await window.webContents.insertText('smoke');
    await step('search can be submitted', `${button('Search')} && !${button('Search')}.disabled`);
    await js(`${button('Search')}.click()`);
    await step('search shows albums', `document.querySelector('main').innerText.includes('Smoke Album') && ${button('Download')}`);
    await step('tracks can be searched too', `document.querySelector('main').innerText.includes('Tracks')`);
    await js(`${button('Download')}.click()`);
    await step('editions are listed', option('deluxe'));
    const provider = (text) => `[...document.querySelectorAll('main [role=radiogroup] label')].find((l) => l.checkVisibility() && l.innerText.trim() === '${text}')`;
    await step('the provider can be chosen before the download', provider('Other Shop'));
    await js(`${provider('Other Shop')}.click()`);
    await new Promise((resolve) => setTimeout(resolve, 300));
    if (screenshot) await capture(screenshot.replace('.png', '-edition.png'));
    await js(`${option('deluxe')}.click()`);
    await step('the Pending tab counts the new job', `${tab('Pending')}?.innerText.includes('1')`);
    if (JSON.parse(requested).provider !== 'othershop') throw new Error(`requested: ${requested}`);
    await step('the job stays out of the search results', `${tab('Search results')}.ariaSelected === 'true' && !document.querySelector('main').innerText.includes('Not found in lossless quality')`);
    if (screenshot) await capture(screenshot.replace('.png', '-results.png'));
    await step('the search result says what the job needs', button('Choose source'));
    await js(`${button('Choose source')}.click()`);
    await step('it leads to the Pending tab', `${tab('Pending')}.ariaSelected === 'true'`);
    await step('the search is only next to its results', `!document.querySelector('main form input:not([type=radio])')?.checkVisibility()`);
    await step('MP3 needs a decision', `${button('Choose source')} && document.querySelector('main').innerText.includes('Not found in lossless quality')`);
    await js(`${button('Choose source')}.click()`);
    await step('sources are listed', option('MP3 320 kbps'));
    await step('a similar source says what is different', option('2 tracks missing'));
    if (screenshot) await capture(screenshot.replace('.png', '-source.png'));
    await step('every source names its provider', `${option('Soulseek · peer')} && ${option('Other Shop · peer2')}`);
    await js(`${provider('Other Shop')}.click()`);
    await step('one provider can be chosen', `${option('Other Shop · peer2')} && !${option('Soulseek · peer')}`);
    if (screenshot) await capture(screenshot.replace('.png', '-provider.png'));
    await js(`${provider('Soulseek')}.click()`);
    await step('and another one', `${option('Soulseek · peer')} && !${option('Other Shop · peer2')}`);
    await js(`${option('MP3 320 kbps')}.click()`);
    await step('the job shows progress', `document.querySelector('main').innerText.includes('Downloading 40%')`);
    await step('it says where the files come from and how fast', `document.querySelector('main').innerText.includes('Soulseek · peer · MP3 · 5/12 files · 3.0 MB/s')`);
    if (screenshot) await capture(screenshot.replace('.png', '-progress.png'));
    await step('an uncertain album can be reviewed', button('Add to library as…'));
    await step('it says why a source failed', `document.querySelector('main').innerText.includes('Other Shop: does not have it for download (Stream error: 404)')`);
    await step('a broken provider is announced', `document.querySelector('main').innerText.includes('Soulseek: the session has expired, sign in again on the server (401)')`);
    await js(`${button('Add to library as…')}.click()`);
    await step('the review lists editions', option('deluxe'));
    await js(`${option('deluxe')}.click()`);
    await step('a finished job leaves the Pending tab', `document.querySelector('main').innerText.includes('Nothing is being downloaded')`);
    await js(`${tab('Downloaded')}.click()`);
    await step('a finished job can be played', button('Play'));
    if (screenshot) await capture(screenshot);
    await js(`location.hash = '#/library/folders'`);
    await step('another page opens', `!${tab('Downloaded')}`);
    await js(`location.hash = '#/download'`);
    await step('the page remembers the tab and the search', `${tab('Downloaded')}?.ariaSelected === 'true' && document.querySelector('main form input:not([type=radio])').value === 'smoke'`);
    await js(`${tab('Search results')}.click()`);
    await step('the results are still there', `document.querySelector('main').innerText.includes('Smoke Album') && ${button('Play')}`);
    await js(`${tab('Downloaded')}.click()`);
    await step('the list can be cleared', button('Clear list'));
    await js(`${button('Clear list')}.click()`);
    await step('the cleared list is empty', `document.querySelector('main').innerText.includes('Finished downloads will appear here')`);

    isDown = true;
    await step('it says when the gateway is down', `document.querySelector('main').innerText.includes('is not running or is just restarting (HTTP 502)')`);
    await new Promise((resolve) => setTimeout(resolve, 6000));
    if (screenshot) await capture(screenshot.replace('.png', '-down.png'));
    await step('nothing else pops up', `document.body.innerText.match(/HTTP 502/g)?.length === 1`);
    isDown = false;
    await step('it gets well by itself', `!document.body.innerText.includes('HTTP 502')`);

    await step('the Queue tab counts what waits', `${tab('Queue')}?.innerText.includes('3')`);
    await js(`${tab('Queue')}.click()`);
    await step('it lists music added by hand', `document.querySelector('main').innerText.includes('Not recognized, choose what it is')`);
    await step('a folder of a download is settled in Pending', button('Show in Pending'));
    await js(`${button('Choose album')}.click()`);
    const found = option('Radiohead – Smoke Album');
    const what = `document.querySelector('main input[aria-label="What is it?"]')`;
    await step('the panel searches by the tags', `${what}?.value === 'bambi B'`);
    await step('it suggests albums and compares the number of tracks', `${option('Suggested Album')}?.innerText.includes('The folder has 9 files')`);
    await js(`${button('Show tracks')}.click()`);
    await step('it shows the tracks', `document.querySelector('main').innerText.includes('1 · First Song · 2:05')`);
    if (screenshot) await capture(screenshot.replace('.png', '-suggested.png'));
    await js(`${what}.focus(); ${what}.select()`);
    await window.webContents.insertText('bambi');
    await step('the new name is in the field', `${what}.value === 'bambi'`);
    await js(`${what}.form.requestSubmit()`);
    await step('the panel lists albums', found);
    if (screenshot) await capture(screenshot.replace('.png', '-queue.png'));
    await js(`${found}.click()`);
    await step('a MusicBrainz album needs an edition', option('deluxe'));
    await js(`${option('deluxe')}.click()`);
    await step('the folder is imported', `document.body.innerText.includes('It will appear in the library in a moment') && !document.querySelector('main').innerText.includes('286 MB\\nNot recognized, choose what it is\\nChoose album\\nRadiohead')`);
    if (imported !== JSON.stringify({ directory: 'B', kind: 'album', mbid: 'r' })) throw new Error(`imported: ${imported}`);
    await js(`${button('Choose album')}.click()`);
    await step('a suggestion is there for the next folder', option('Suggested Album'));
    await js(`${button('Keep the current tags')}.click()`);
    await step('a folder can be imported with its tags', `!${button('Choose album')} && !document.querySelector('main').innerText.includes('Demo #1')`);
    if (keptTags !== 'Demo #1') throw new Error(`kept tags: ${keptTags}`);

    const main = `document.querySelector('main').innerText`;
    const labelled = (text) => `document.querySelector('main [aria-label="${text}"]')`;
    const discoverLink = `document.querySelector('#left-sidebar a[href$="#/discover"]')`;
    await step('sidebar has the Discover item', `${discoverLink}?.innerText.trim() === 'Discover'`);
    await js(`${discoverLink}.click()`);
    await step('Discover waits until the gateway has made the page', `${main}.includes('Looking for music for you')`);
    await step('it shows the sections that the gateway sends', `${main}.includes('Because you listen to X') && ${main}.includes('Weekly Exploration')`);
    if (screenshot) await capture(screenshot.replace('.png', '-discover.png'));
    await js(`document.querySelector('main a[aria-label="Found Album"]').click()`);
    await step('an album opens without downloading it', `${main}.includes('New Song') && ${main}.includes('2:05') && ${button('Download')}`);
    await step('a song from the library plays in full, another one as a sample', `${labelled('Play Owned Song')} && ${labelled('Preview New Song')}`);
    if (screenshot) await capture(screenshot.replace('.png', '-discover-album.png'));
    // As a click of the user: a page may not start sounds by itself.
    await window.webContents.executeJavaScript(`${labelled('Preview New Song')}.click()`, true);
    await step('a sample plays', labelled('Stop the preview of New Song'));
    await new Promise((resolve) => setTimeout(resolve, 1000));
    await step('it goes on', labelled('Stop the preview of New Song'));
    await js(`${labelled('Stop the preview of New Song')}.click()`);
    await step('it can be stopped', labelled('Preview New Song'));
    requested = '';
    await js(`${labelled('Download: New Song')}.click()`);
    await step('one track can be downloaded', `!${labelled('Download: New Song')}?.matches('[data-loading]')`);
    const deadline = Date.now() + 5000;
    while (!requested && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 50));
    if (JSON.parse(requested).mbid !== 'deezer:8') throw new Error(`requested: ${requested}`);
    job = null;
    if (screenshot) {
        window.setContentSize(390, 800);
        await capture(screenshot.replace('.png', '-discover-album-phone.png'));
        await js(`location.hash = '#/discover'`);
        await step('the phone shows Discover', `${main}.includes('Because you listen to X')`);
        await capture(screenshot.replace('.png', '-discover-phone.png'));
        await js(`location.hash = '#/discover/artist?artist=Found+Artist'`);
        await step('the phone shows an artist', `${main}.includes('Similar artists')`);
        await capture(screenshot.replace('.png', '-discover-artist-phone.png'));
        await js(`location.hash = '#/discover/settings'`);
        await step('the phone shows the settings', field('First address'));
        await capture(screenshot.replace('.png', '-discover-settings-phone.png'));
        window.setContentSize(1280, 800);
    }
    await js(`location.hash = '#/discover/settings'`);
    await step('the settings are drawn from what the gateway sends', `${field('First token')}?.placeholder.startsWith('Saved') && ${field('Second address')}`);
    await js(`${labelled('Move Second up')}.click()`);
    await fill('First address', 'https://two.example.com');
    if (screenshot) await capture(screenshot.replace('.png', '-discover-settings.png'));
    await js(`${button('Test')}.click()`);
    await step('a test says what is wrong', `${main}.includes('no such user')`);
    const [sent] = [discoverSaved?.sources];
    if (JSON.stringify(sent?.map(({ name, values }) => [name, values])) !== '[["second",{}],["first",{"url":"https://two.example.com"}]]') {
        throw new Error(`settings: ${JSON.stringify(discoverSaved)}`);
    }
    console.log('ok - only changed settings are sent, in the new order');

    await js(`location.hash = '#/library/folders'`);
    const row = `[...document.querySelectorAll('main *')].find((e) => !e.children.length && e.textContent.trim() === 'Old Artist')`;
    await step('the Folders view lists folders', row);
    const menuItem = `[...document.querySelectorAll('[role=menuitem], [class*=context-menu] button, [class*=context-menu] [class*=item]')].find((e) => e.textContent.trim() === 'Delete from library')`;
    await js(`(() => { const r = ${row}.getBoundingClientRect(); ${row}.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.x + 5, clientY: r.y + 5 })); })()`);
    await step('its menu can delete from the library', menuItem);
    await js(`${menuItem}.click()`);
    const confirm = `[...document.querySelectorAll('[role=dialog] button')].find((b) => b.innerText.trim() === 'Delete')`;
    await step('the dialog lists what will be deleted', `${confirm} && document.querySelector('[role=dialog]').innerText.includes('Old Song') && document.querySelector('[role=dialog]').innerText.includes('for 7 days')`);
    if (deleted) throw new Error('deleted before it was confirmed');
    if (screenshot) await capture(screenshot.replace('.png', '-delete.png'));
    await js(`${confirm}.click()`);
    await step('it says that the songs are in the trash', `document.body.innerText.includes('Moved 1 track to the trash')`);
    await step('the folder is gone from the list', `!document.querySelector('main').innerText.includes('Old Artist')`);
    if (JSON.stringify(deleted) !== '["song-of-artist-1"]') throw new Error(`deleted: ${deleted}`);

    if (!authorization.startsWith('Subsonic u=%C5%BC')) throw new Error(`bad Authorization: ${authorization}`);
    console.log('ok - the login reaches the gateway');
};

app.whenReady()
    .then(run)
    .then(() => app.exit(0))
    .catch((error) => {
        console.error(`FAILED - ${error.message}`);
        app.exit(1);
    });
