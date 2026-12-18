/**
 * Opens the built web app in Electron against a fake server and clicks through the
 * Download page. Catches updates that still compile but break the fork.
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
    title: 'Smoke Album', trackCount: 10, type: 'Album', year: 2000,
};
let job = null;
let polls = 0;
let authorization = '';

const server = http.createServer((req, res) => {
    const { pathname } = new URL(req.url, 'http://x');
    const send = (body, status = 200) => {
        res.writeHead(status, { 'Content-Type': 'application/json', 'x-total-count': '0' });
        res.end(JSON.stringify(body));
    };
    if (pathname.startsWith('/gateway/')) {
        authorization = req.headers.authorization ?? '';
        if (pathname.endsWith('/status')) {
            return send({ disk: { freeBytes: 20 * 1024 ** 3, minFreeBytes: 5 * 1024 ** 3, ok: true } });
        }
        if (pathname.endsWith('/search')) return send([album]);
        if (pathname.endsWith('/download')) {
            job = { ...album, id: 'job', progress: 0.4, reason: null, state: 'downloading' };
            return send({ jobId: 'job' }, 202);
        }
        if (job && ++polls > 2) Object.assign(job, { navidromeAlbumId: 'album-1', state: 'ready' });
        return send(job ? [job] : []);
    }
    if (pathname.startsWith('/rest/')) {
        const user = { adminRole: true, folder: [1], username: 'żółw' };
        return send({
            'subsonic-response': {
                openSubsonicExtensions: [], serverVersion: '0.65.0', status: 'ok',
                type: 'navidrome', user, version: '1.16.1',
            },
        });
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
        const deadline = Date.now() + 20_000;
        while (!(await js(`Boolean(${expression})`).catch(() => false))) {
            if (Date.now() > deadline) {
                const text = await js('document.body.innerText.slice(0, 1500)');
                throw new Error(`${name}\nPage text:\n${text}\nConsole errors:\n${errors.slice(0, 10).join('\n')}`);
            }
            await new Promise((resolve) => setTimeout(resolve, 100));
        }
        console.log(`ok - ${name}`);
    };
    const button = (text) => `[...document.querySelectorAll('main button')].find((b) => b.innerText.trim() === '${text}')`;

    await window.loadURL(origin);
    const user = {
        credential: 'u=żółw&s=salt&t=token', id: 'smoke', name: 'smoke', ndCredential: 'token',
        savePassword: false, type: 'navidrome', url: origin, userId: 'user', username: 'żółw', version: '0.65.0',
    };
    const auth = { state: { currentServer: user, deviceId: 'smoke', serverList: { smoke: user } }, version: 2 };
    await js(`localStorage.setItem('store_authentication', ${JSON.stringify(JSON.stringify(auth))});
        localStorage.setItem('version', ${JSON.stringify(JSON.stringify(version))}); // no release notes
        localStorage.setItem('forkshin_gateway_url', '${origin}/gateway');`);
    window.webContents.reload();

    const link = `document.querySelector('#left-sidebar a[href$="#/download"]')`;
    await step('sidebar has the Download item', link);
    await step('the item has its own icon and label', `${link}.querySelector('svg') && ${link}.innerText.trim() === 'Download'`);
    await js(`${link}.click()`);
    await step('the page opens and shows disk space', `document.querySelector('main').innerText.includes('20.0 GB free')`);
    await js(`document.querySelector('main form input').focus()`);
    await window.webContents.insertText('smoke');
    await step('search can be submitted', `${button('Search')} && !${button('Search')}.disabled`);
    await js(`${button('Search')}.click()`);
    await step('search shows albums', `document.querySelector('main').innerText.includes('Smoke Album') && ${button('Download')}`);
    await js(`${button('Download')}.click()`);
    await step('the job shows progress', `document.querySelector('main').innerText.includes('Downloading 40%')`);
    await step('a finished job can be played', button('Play'));
    if (!authorization.startsWith('Subsonic u=%C5%BC')) throw new Error(`bad Authorization: ${authorization}`);
    console.log('ok - the login reaches the gateway');
    if (screenshot) {
        await new Promise((resolve) => setTimeout(resolve, 800));
        fs.writeFileSync(screenshot, (await window.webContents.capturePage()).toPNG());
    }
};

app.whenReady()
    .then(run)
    .then(() => app.exit(0))
    .catch((error) => {
        console.error(`FAILED - ${error.message}`);
        app.exit(1);
    });
