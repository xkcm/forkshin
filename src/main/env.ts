export const disableAutoUpdates = () => {
    // Forkshin: upstream's updater would replace this fork with the original app.
    return true;
};

export const isMacOS = () => {
    return process.platform === 'darwin';
};

export const isWindows = () => {
    return process.platform === 'win32';
};

export const isLinux = () => {
    return process.platform === 'linux';
};
