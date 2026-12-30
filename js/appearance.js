"use strict";
(() => {
    const mode = localStorage.getItem('mode');
    const dark = mode ? mode === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.body.classList.toggle('dark', dark);
    document.querySelector('.navbar')?.classList.toggle('navbar-default', !dark);
    const favicon = document.querySelector('link[rel="icon"]');
    document.addEventListener('visibilitychange', () => {
        if (favicon)
            favicon.href = document.hidden ? 'favicon-hidden.ico' : 'favicon.ico';
    });
})();
