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
const setting = (name, label, fields = []) => ({ description: `About ${label}.`, enabled: true, fields, label, name, status: null });
const settings = {
    discover: {
        canEditShared: true,
        general: [{ enabled: true, fields: [{ key: 'refreshHours', label: 'Refresh every (hours)', max: 168, min: 1, type: 'number', value: 12 }], name: 'general' }],
        sections: [setting('releases', 'New releases', [{ key: 'singles', label: 'Show singles', type: 'toggle', value: true }])],
        sources: ['First', 'Second'].map((label) => setting(label.toLowerCase(), label, [
            { key: 'token', isSet: true, label: `${label} token`, type: 'secret', value: '' },
            { advanced: true, key: 'url', label: `${label} address`, type: 'url', value: 'https://one.example.com' },
        ])),
    },
    download: {
        canEditShared: true,
        catalogs: [setting('one', 'Catalog One'), setting('two', 'Catalog Two')],
        providers: [
            setting('slskd', 'Soulseek'),
            { ...setting('othershop', 'Other Shop', [{ key: 'session', isSet: true, label: 'Session', type: 'secret', value: '' }]), status: { message: 'the session has expired', ok: false } },
        ],
    },
};
/** What the app sent to change the settings. */
const changes = [];
const changeSettings = (area, change) => {
    changes.push(change);
    for (const [group, entries] of Object.entries(change)) {
        const list = settings[area][group];
        for (const { enabled, name } of entries) if (enabled !== undefined) list.find((x) => x.name === name).enabled = enabled;
        if (entries.length > 1) list.sort((x, y) => entries.findIndex((e) => e.name === x.name) - entries.findIndex((e) => e.name === y.name));
    }
};
// Five seconds of silence.
const samples = Buffer.alloc(40_000, 128);
const wav = Buffer.from('UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=', 'base64');
wav.writeUInt32LE(36 + samples.length, 4);
wav.writeUInt32LE(samples.length, 40);
const sample = `data:audio/wav;base64,${Buffer.concat([wav, samples]).toString('base64')}`;
let isDown = false;
let discoverPolls = 0;
const discover = (route, body) => {
    if (route === '/album') return { album: found, genres: ['Rock'], label: 'Found Records', tracks };
    if (route === '/rating') return { rating: { label: 'Judge', url: 'https://example.com', value: 4.5, votes: 90 } };
    if (route === '/artist/ratings') return { ratings: { 'any:2': { url: null, value: 3.2, votes: 5 } } };
    if (route === '/artist/top') return { albums: [found], label: 'Counter', tracks: Array.from({ length: 8 }, (_, i) => ({ ...tracks[1], plays: 3_890_683 - i * 4e5, ref: `top:${i}`, title: `Hit ${i + 1}` })) };
    if (route === '/library-album') {
        const track = (title, position, navidromeSongId) => item('track', title, { disc: 1, downloadId: `deezer:30${position}`, lengthSeconds: 100, navidromeSongId, position, ref: `any:t${position}` });
        return { album: found, tracks: [track('Own Song', 1, 'own-0'), track('Other Song', 2, 'own-1'), track('Gap Song', 3, null)] };
    }
    if (route === '/artist') return { albums: [found, item('album', 'Żółty EP', { ref: 'any:2', type: 'EP' }), item('album', 'Lone Single', { ref: 'any:3', type: 'Single' }), item('album', 'Second Album', { navidromeAlbumId: 'album-1', ref: 'any:4' })], coverUrl: art('navy'), name: 'Found Artist', similar: [item('artist', 'Close Artist')] };
    if (route === '/preview') return { url: sample };
    if (route === '/test') {
        settings.discover.sources.find((x) => x.name === JSON.parse(body).name).status = { message: 'no such user', ok: false };
        return { message: 'no such user', ok: false };
    }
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
        const [, area] = /\/api\/(\w+)\/settings$/.exec(pathname) ?? [];
        if (area) {
            let body = '';
            req.on('data', (chunk) => (body += chunk));
            req.on('end', () => {
                if (body) changeSettings(area, JSON.parse(body));
                send(settings[area]);
            });
            return;
        }
        const [, discoverRoute] = /\/discover(\/.*)?$/.exec(pathname) ?? [];
        if (pathname.includes('/api/discover')) {
            let body = '';
            req.on('data', (chunk) => (body += chunk));
            req.on('end', () => send(discover(discoverRoute, body)));
            return;
        }
        if (pathname.endsWith('/status')) {
            return send({ disk: { freeBytes: 20 * 1024 ** 3, minFreeBytes: 5 * 1024 ** 3, ok: true }, features: { chooseProvider: true, delete: true, discover: true, downloadSettings: true, rankings: true, review: true, tracks: true }, minQueryLength: 2, providerInfo: [{ estimatesSize: false, hasPeers: true, label: 'Soulseek', name: 'slskd' }, { estimatesSize: true, hasPeers: false, label: 'Other Shop', name: 'othershop' }], providers: ['slskd', 'othershop'], trashDays: 7, providerStatus: { slskd: { code: 'session_expired', detail: '401', message: 'slskd: the session is invalid or has expired (401)', ok: false } } });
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
    const artist = { albumCount: 1, genres: [], id: 'artist-1', name: 'Old Artist', size: 1, songCount: 1, stats: {} };
    if (pathname === '/api/artist/artist-1') return send(artist);
    if (pathname === '/api/album/album-1') {
        return send({ albumArtist: 'Old Artist', albumArtistId: 'artist-1', artist: 'Old Artist', createdAt: '2020-01-01T00:00:00Z', duration: 100, genres: [], id: 'album-1', maxYear: 2020, minYear: 2020, name: 'Second Album', size: 1, songCount: 1, updatedAt: '2020-01-01T00:00:00Z' });
    }
    if (pathname === '/api/song') {
        return send(['Own Song', 'Other Song'].map((title, i) => ({ album: 'Second Album', albumArtist: 'Old Artist', albumArtistId: 'artist-1', albumId: 'album-1', artist: 'Old Artist', artistId: 'artist-1', bitRate: 900, channels: 2, createdAt: '2020-01-01T00:00:00Z', discNumber: 1, duration: 100, genres: [], id: `own-${i}`, path: 'a.flac', size: 1, suffix: 'flac', title, trackNumber: i + 1, updatedAt: '2020-01-01T00:00:00Z', year: 2020 })));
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
    const window = new BrowserWindow({ height: 800, show: false, webPreferences: { offscreen: true }, width: Number(process.env.SMOKE_WIDTH) || 1280 });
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
    const dialog = `document.querySelector('[role=dialog]')`;
    const inDialog = (label) => `${dialog}?.querySelector('[aria-label="${label}"]')`;
    const closeDialog = async () => {
        await js(`${dialog}.querySelector('.mantine-Modal-close').click()`);
        await step('the settings close', `!${dialog}`);
    };
    const type = async (element, text) => {
        await js(`${element}.focus(); ${element}.select()`);
        await window.webContents.insertText(text);
        // This window is hidden, so it is never told that a field was left.
        await js(`document.activeElement.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))`);
    };
    const sent = async (name, change) => {
        for (let i = 0; i < 100 && JSON.stringify(changes.at(-1)) !== JSON.stringify(change); i++) await new Promise((resolve) => setTimeout(resolve, 50));
        if (JSON.stringify(changes.at(-1)) !== JSON.stringify(change)) throw new Error(`${name}: ${JSON.stringify(changes)}`);
        console.log(`ok - ${name}`);
    };
    await js(`document.querySelector('main button[aria-label="Download settings"]').click()`);
    await step('the Download settings open in the settings of the app', `${dialog}?.querySelector('[role=tab][aria-selected=true]')?.innerText === 'Download'`);
    await step('they have the address from the login form', `${field('music-gateway address')}?.value === '${origin}/gateway'`);
    await js(`${field('music-gateway address')}.focus(); ${field('music-gateway address')}.select()`);
    await window.webContents.insertText('http://127.0.0.1:1/else');
    await js(`${field('music-gateway address')}.form.requestSubmit()`);
    await step('another address is saved and used', `localStorage.getItem('forkshin_gateway_urls')?.includes('127.0.0.1:1/else') && ${dialog}.querySelector('[role=alert]')`);
    await js(`${field('music-gateway address')}.focus(); ${field('music-gateway address')}.select()`);
    await window.webContents.insertText(origin + '/gateway');
    await js(`${field('music-gateway address')}.form.requestSubmit()`);
    await step('they list what the gateway has', `${dialog}.innerText.includes('Catalog Two') && ${dialog}.innerText.includes('the session has expired')`);
    await js(`${inDialog('Use Soulseek')}.click()`);
    await sent('a provider can be turned off', { providers: [{ name: 'slskd', enabled: false }] });
    await js(`${inDialog('Use Soulseek')}.click()`);
    await js(`${dialog}.querySelector('[aria-label^="Move Catalog Two"]').dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'ArrowUp' }))`);
    await sent('the order can be changed', { catalogs: [{ name: 'two' }, { name: 'one' }] });
    // The drawn height of a text differs from its own one when the row is stretched.
    const stretched = await js(`new Promise((resolve) => {
        const texts = [...${dialog}.querySelectorAll('[data-off]')];
        let worst = 0;
        const start = performance.now();
        const look = () => {
            for (const x of texts) worst = Math.max(worst, Math.abs(x.getBoundingClientRect().height / x.offsetHeight - 1));
            if (performance.now() - start < 600) requestAnimationFrame(look); else resolve(worst);
        };
        ${inDialog('Options of Other Shop')}.click();
        look();
    })`);
    if (stretched > 0.05) throw new Error(`opening the options stretches the rows: ${stretched}`);
    await step('a provider has its own fields', `${inDialog('Session')}?.placeholder.startsWith('Saved')`);
    if (screenshot) await capture(screenshot.replace('.png', '-settings-download.png'));
    await type(inDialog('Session'), 'new-session');
    await sent('a new session can be pasted', { providers: [{ name: 'othershop', values: { session: 'new-session' } }] });
    await step('and does not stay on the screen', `${inDialog('Session')}.value === ''`);
    await closeDialog();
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
    await js(`history.back()`);
    await step('Back returns to the tab before, inside the page', `location.hash.startsWith('#/download') && ${tab('Search results')}?.ariaSelected === 'true'`);
    await js(`history.forward()`);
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
    await step('it has the table and the tags of an album in the library', `document.querySelector('main input[placeholder=Search]') && ${main}.includes('Rock') && ${main}.includes('Found Records') && ${main}.toLowerCase().includes('external links')`);
    await step('it has a rating', `${main}.includes('Judge, 90 votes')`);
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
        window.setContentSize(1280, 800);
    }
    await js(`location.hash = '#/discover/artist?artist=Found+Artist'`);
    await step('an artist has the most popular tracks, with their plays', `${main}.includes('Hit 5') && !${main}.includes('Hit 6') && ${main}.includes('3.9M plays')`);
    await step('and all releases, with ratings', `${main}.includes('Żółty EP') && ${main}.includes('Lone Single') && ${main}.includes('3.2')`);
    if (screenshot) await capture(screenshot.replace('.png', '-discover-artist.png'));
    await js(`[...document.querySelectorAll('main label')].find((x) => x.innerText === 'EPs').click()`);
    await step('a type can be chosen', `${main}.includes('Żółty EP') && !${main}.includes('Lone Single')`);
    await js(`[...document.querySelectorAll('main label')].find((x) => x.innerText === 'All').click()`);
    await js(`${labelled('Search releases')}.focus()`);
    await window.webContents.insertText('zolty');
    await step('or a title searched', `${main}.includes('Żółty EP') && !${main}.includes('Lone Single')`);
    await js(`location.hash = '#/library/album-artists/artist-1'`);
    await step('an artist in the library gets the same, without what is there', `${main}.includes('Old Artist') && ${main}.includes('Hit 5') && ${main}.includes('Not in your library') && ${main}.includes('Lone Single') && !${main}.includes('Second Album')`);
    if (screenshot) {
        await js(`document.querySelector('[data-discover]').scrollIntoView()`);
        await capture(screenshot.replace('.png', '-library-artist.png'));
    }
    await js(`location.hash = '#/library/albums/album-1'`);
    await step('an album in the library has a rating', `${main}.includes('Second Album') && ${main}.includes('Other Song') && ${main}.includes('Judge, 90 votes')`);
    await step('and what is missing from it, in its place', `${main}.includes('Gap Song') && ${main}.includes('2 of 3 tracks')`);
    if (screenshot) await capture(screenshot.replace('.png', '-library-album.png'));
    await js(`[...document.querySelectorAll('main button')].find((b) => b.innerText === 'Hide missing').click()`);
    await step('which can be hidden', `!${main}.includes('Gap Song') && ${main}.includes('Other Song')`);
    await js(`[...document.querySelectorAll('main button')].find((b) => b.innerText === 'Show missing').click()`);
    await js(`location.hash = '#/discover'`);
    await step('Discover has a way to its settings', labelled('Discover settings'));
    await js(`${labelled('Discover settings')}.click()`);
    await step('they open at their tab, with the options folded', `${inDialog('Options of First')} && !${inDialog('First token')}`);
    if (screenshot) await capture(screenshot.replace('.png', '-settings-discover.png'));
    await js(`${inDialog('Options of First')}.click()`);
    const advanced = `[...${dialog}.querySelectorAll('button:not([role=tab])')].find((b) => b.innerText === 'Advanced')`;
    await step('rare options are behind one more click', `${inDialog('First token')} && !${inDialog('First address')} && ${advanced}`);
    await js(`${advanced}.click()`);
    await step('they show up', inDialog('First address'));
    await type(inDialog('First address'), 'https://two.example.com');
    await sent('a field is saved when it is left', { sources: [{ name: 'first', values: { url: 'https://two.example.com' } }] });
    await js(`[...${dialog}.querySelectorAll('button')].find((b) => b.innerText === 'Test').click()`);
    await step('a test says what is wrong', `${dialog}.innerText.includes('no such user')`);
    if (screenshot) {
        await capture(screenshot.replace('.png', '-settings-discover-open.png'));
        window.setContentSize(390, 800);
        await capture(screenshot.replace('.png', '-settings-discover-phone.png'));
        window.setContentSize(1280, 800);
    }
    await step('the settings are still open', dialog);
    await closeDialog();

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
