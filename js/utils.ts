interface ThemeConfig {
    lightmodeText: string;
    darkmodeText: string;
    lightMetaColor: string;
    darkMetaColor: string;
    metaThemeColor: Element;
}

type NotepadControls = ReturnType<typeof selector>['notepad'];
type AlertIcon = 'error' | 'warning' | 'info' | 'question' | 'success';
interface AlertOptions {
    title: string;
    text?: string;
    type?: AlertIcon;
    icon?: AlertIcon;
    toast?: boolean;
    position?: string;
    showConfirmButton?: boolean;
    showCancelButton?: boolean;
    confirmButtonText?: string;
    cancelButtonText?: string;
    timer?: number;
    customClass?: { popup: string };
}
interface ChoiceOptions extends AlertOptions {
    input: 'radio';
    inputOptions: Record<string, string>;
    inputValue: string;
}
interface AlertResult<T> {
    value?: T;
    isConfirmed?: boolean;
    dismiss?: string;
}
interface AlertClient {
    fire(options: ChoiceOptions): Promise<AlertResult<string>>;
    fire(options: AlertOptions): Promise<AlertResult<boolean>>;
    isVisible(): boolean;
    close(): void;
    DismissReason: Readonly<Record<'cancel' | 'backdrop' | 'close' | 'esc' | 'timer', string>>;
}
interface Window {
    Sweetalert2: AlertClient;
    Swal: AlertClient;
    swal: AlertClient;
    _appTextareaContainer: HTMLElement | null;
}
interface Navigator {
    readonly standalone?: boolean;
}

function loadScript(src: string): Promise<void> {
    return new Promise((resolve, reject) => {
        const existing = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
        if (existing) {
            if (existing.dataset.loaded === 'true') {
                resolve();
                return;
            }
            existing.addEventListener('load', () => resolve(), { once: true });
            existing.addEventListener('error', () => reject(new Error(`Failed to load ${src}`)), { once: true });
            return;
        }
        const s = document.createElement('script');
        s.src = src;
        s.onload = () => {
            s.dataset.loaded = 'true';
            resolve();
        };
        s.onerror = () => reject(new Error(`Failed to load ${src}`));
        document.body.appendChild(s);
    });
}

let swalLoadingPromise: Promise<void> | null = null;
function ensureSwal() {
    if (typeof window.Sweetalert2 !== 'undefined') {
        return Promise.resolve();
    }
    if (swalLoadingPromise) {
        return swalLoadingPromise;
    }
    // Resolve readiness only: the SweetAlert2 constructor itself is thenable.
    swalLoadingPromise = loadScript('js/libraries/sweetalert2.all.min.js').then(() => {
        if (!window.Sweetalert2) throw new Error('SweetAlert2 did not initialize');
    }).catch(err => {
        swalLoadingPromise = null;
        console.error('Failed to lazy load SweetAlert2:', err);
        throw err;
    });
    return swalLoadingPromise;
}

function fireAlert(options: ChoiceOptions): Promise<AlertResult<string>>;
function fireAlert(options: AlertOptions): Promise<AlertResult<boolean>>;
async function fireAlert(options: AlertOptions | ChoiceOptions): Promise<AlertResult<string | boolean>> {
    await ensureSwal();
    return window.Sweetalert2.fire(options);
}

const Swal: AlertClient = {
    fire: fireAlert,
    isVisible: () => window.Sweetalert2?.isVisible() ?? false,
    close: () => window.Sweetalert2?.close(),
    DismissReason: Object.freeze({
        cancel: 'cancel', backdrop: 'backdrop', close: 'close', esc: 'esc', timer: 'timer'
    })
};
window.Swal = Swal;
window.swal = Swal;
window.ensureSwal = ensureSwal;
window.loadScript = loadScript;

function getFileName(text = '') {
    const source = String(text);
    const firstLine = source.split(/[\r\n]/, 1)[0].trim();
    return (firstLine || 'Notes-' + getCurrentDate()) + '.' + detectDownloadExtension(source);
}

function detectDownloadExtension(text: string) {
    const source = text.trimStart();

    if (source.startsWith('{') || source.startsWith('[')) {
        try {
            JSON.parse(source);
            return 'json';
        } catch {
            // A brace or bracket alone is not enough to identify JSON.
        }
    }

    if (/^<\?(?:php\b|=)/i.test(source)) return 'php';
    if (/^(?:<\?xml\s[^?]*\?>\s*)?<svg(?=[\s/>])/i.test(source)) return 'svg';
    if (/^<\?xml\s/.test(source)) return 'xml';
    if (/^(?:<!doctype\s+html\b|<(?:html|head|body|meta|link|title|script|style|main|article|section|header|footer|div|span|p|h[1-6]|a|img|br|button|form|input|ul|ol|li|pre|table)(?=[\s/>]))/i.test(source)) return 'html';

    const interpreter = /^#![^\r\n]*[\/ \t](python(?:3(?:\.\d+)?)?|bash|sh)(?=[ \t\r\n]|$)/.exec(source)?.[1];
    if (interpreter) return interpreter.startsWith('python') ? 'py' : 'sh';
    if (/^%YAML[ \t]+\d+\.\d+\b/.test(source)) return 'yaml';
    if (/^(?:(?:async[ \t]+)?def[ \t]+\w+[ \t]*\(|from[ \t]+[\w.]+[ \t]+import[ \t]+)/.test(source)) return 'py';
    if (/^(?:export[ \t]+)?(?:interface[ \t]+[$\w]+[ \t]*[<{]|type[ \t]+[$\w]+[ \t]*[<=]|import[ \t]+type[ \t]+)/.test(source)) return 'ts';
    if (/^(?:export[ \t]+)?(?:(?:const|let|var)[ \t]+[$\w]+[ \t]*=[^=]|(?:async[ \t]+)?function[ \t]+[$\w]+[ \t]*\()/.test(source)) return 'js';
    if (/^(?:[.#]?[a-z][\w-]*|\*)[ \t]*\{\s*[-a-z][\w-]*[ \t]*:/i.test(source)) return 'css';

    if (/^[ \t]{0,3}(?:#{1,6}[ \t]+\S|`{3,}|~{3,}|>[ \t]+\S|(?:[-+*]|\d+[.)])[ \t]+\S)/m.test(source)
        || /^\S[^\r\n]*\r?\n[ \t]*(?:={2,}|-{2,})[ \t]*$/m.test(source)
        || /\[[^\[\]\r\n]+\]\([^\r\n)]*\)|\*\*[^*\r\n]+\*\*|__[^_\r\n]+__/.test(source)) {
        return 'md';
    }

    return 'txt';
}

function getCurrentDate() {
    const currentDate = new Date();

    return currentDate.getDate() + '-' + (currentDate.getMonth() + 1) + '-' + currentDate.getFullYear();
}

function showToast(message: string, ownerDocument = document) {
    let toast = ownerDocument.getElementById('toast');
    if (!toast) {
        toast = ownerDocument.createElement('div');
        toast.id = 'toast';
        ownerDocument.body.appendChild(toast);
    }
    toast.setAttribute('role', 'status');
    toast.className = 'show';
    toast.innerHTML = message;

    setTimeout(function () {
        toast.className = toast.className.replace('show', '');
    }, 2000);
}

function debounce<T extends HTMLElement>(func: (this: T) => void, wait: number, immediate = false) {
    let timeout: number | undefined;
    return function (this: T) {
        const callNow = immediate && !timeout;
        clearTimeout(timeout);
        timeout = window.setTimeout(() => {
            timeout = undefined;
            if (!immediate) func.call(this);
        }, wait);
        if (callNow) func.call(this);
    };
}

function saveTextAsFile(textToWrite: string, fileNameToSaveAs: string) {
    let textFileAsBlob = new Blob([textToWrite], { type: 'text/plain' });
    let downloadLink = document.createElement('a');
    downloadLink.download = fileNameToSaveAs;
    downloadLink.href = window.URL.createObjectURL(textFileAsBlob);
    downloadLink.style.display = 'none';
    document.body.appendChild(downloadLink);
    downloadLink.click();
    setTimeout(() => {
        if (downloadLink.parentNode) {
            document.body.removeChild(downloadLink);
        }
        window.URL.revokeObjectURL(downloadLink.href);
    }, 100);
}

function getPWADisplayMode() {
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches;

    if (document.referrer.startsWith('android-app://')) {
        return 'twa';
    } else if (navigator.standalone || isStandalone) {
        return 'standalone';
    }

    return 'browser';
}

function syncTextareaContainerTheme() {
    const isDark = document.body ? document.body.classList.contains('dark') : false;
    const container = document.getElementById('textareaContainer') || window._appTextareaContainer;
    if (container) {
        container.classList.toggle('dark', isDark);
    }
}
window.syncTextareaContainerTheme = syncTextareaContainerTheme;

function enableDarkMode(lightmodeText: string, darkMetaColor: string, metaThemeColor: Element) {
    $(document.body).addClass('dark');
    syncTextareaContainerTheme();
    $('.navbar').removeClass('navbar-default');
    $('#mode').attr('title', lightmodeText);
    $('#themeIcon').attr('src', 'img/navbar/light-theme.svg');
    metaThemeColor.setAttribute('content', darkMetaColor);
    localStorage.setItem('mode', 'dark');
}

function enableLightMode(darkmodeText: string, lightMetaColor: string, metaThemeColor: Element) {
    $(document.body).removeClass('dark');
    syncTextareaContainerTheme();
    $('.navbar').addClass('navbar-default');
    $('#mode').attr('title', darkmodeText);
    $('#themeIcon').attr('src', 'img/navbar/dark-theme.svg');
    metaThemeColor.setAttribute('content', lightMetaColor);
    localStorage.setItem('mode', 'light');
}

function enableDeviceTheme(themeConfig: ThemeConfig) {
    if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
        enableDarkMode(themeConfig.lightmodeText, themeConfig.darkMetaColor, themeConfig.metaThemeColor)
    } else {
        enableLightMode(themeConfig.darkmodeText, themeConfig.lightMetaColor, themeConfig.metaThemeColor)
    }

    localStorage.setItem('mode', 'device');
}

function resetFontSize(defaultFontSize: number) {
    $('#note').css('font-size', defaultFontSize + "px");
    $('#fontSize').val(defaultFontSize);
}

function resetLineHeight(defaultLineHeight: number) {
    $('#note').css('line-height', defaultLineHeight + "px");
    $('#lineHeight').val(defaultLineHeight);
}

function resetFontWeight(defaultFontWeight: string) {
    $('#note').css('font-weight', defaultFontWeight);
    $('#fontWeight').val(defaultFontWeight);
}

function resetShowWordCountPill(defaultShowWordCountPill: string) {
    defaultShowWordCountPill === 'Yes' ? $('.word-count-container').show() : $('.word-count-container').hide();
    $('#showWordCountPill').prop('checked', defaultShowWordCountPill === 'Yes');
}


function resetTexture(defaultTexture: string) {
    $(document.body).removeClass('dotted-paper');
    $(document.body).removeClass('graph-paper');
    $(document.body).removeClass('chessboard-paper');
    $(document.body).removeClass('starfield-paper');
    $(document.body).removeClass('grain-paper');
    $(document.body).removeClass('linen-paper');
    $(document.body).removeClass('recycled-paper');
    $(document.body).removeClass('newspaper-paper');
    $(document.body).removeClass('marble-paper');
    $('#texture').val(defaultTexture);
}

function resetFont(defaultFont: string) {
    $('#note').removeClass('dyslexic monospaced serif handwritten humanist pixel typewriter crayon');
    $('#font').val(defaultFont);
}

function resetOptimalLineLength(defaultEditorPadding: string, defaultOption: boolean) {
    const textArea = document.getElementById('note');
    if (textArea) textArea.style.padding = defaultEditorPadding;
    $('#optimalLineLength').prop('checked', defaultOption);
}

/**
 * Counts Unicode code points, Han characters, and English words separately.
 * Whitespace contributes only to the total; internal apostrophes/hyphens join English words.
 */
function countText(str: string) {
    let characters = 0;
    let chinese = 0;
    let english = 0;
    const hanCharacter = /[\p{Unified_Ideograph}〇]/u;
    for (const character of str) {
        characters++;
        if (hanCharacter.test(character)) chinese++;
    }
    for (const match of str.matchAll(/[a-z]+(?:['’\-\u2010\u2011][a-z]+)*/gi)) {
        english++;
    }
    return { characters, chinese, english };
}

function calculateCharactersAndWords(str: string) {
    const { characters, chinese, english } = countText(str);
    return `共 ${characters} 字元 · 中文 ${chinese} 字 · 英文 ${english} 詞`;
}


function copyNotesToClipboard(note: string) {
    navigator.clipboard.writeText(note).then(function () {
        Swal.fire({
            toast: true,
            position: 'bottom',
            icon: 'success',
            title: 'Notes copied to clipboard!',
            showConfirmButton: false,
            timer: 2000,
            customClass: {
                popup: 'swal-toast-bottom-offset'
            }
        });
    }, function () {
        Swal.fire({
            toast: true,
            position: 'bottom',
            icon: 'error',
            title: 'Fail to copy. Check permissions for clipboard.',
            showConfirmButton: false,
            timer: 2000,
            customClass: {
                popup: 'swal-toast-bottom-offset'
            }
        });
    });
}

function toggleTheme({
    lightmodeText,
    darkmodeText,
    lightMetaColor,
    darkMetaColor,
    metaThemeColor
}: ThemeConfig) {
    get(document.body).toggleClass('dark');
    let bodyClass = get(document.body).attr('class');

    if (bodyClass === 'dark') {
        enableDarkMode(lightmodeText, darkMetaColor, metaThemeColor)
    } else {
        enableLightMode(darkmodeText, lightMetaColor, metaThemeColor)
    }

    setState('isUserPreferredTheme', 'true');
}

function deleteNotes() {
    const { notepad } = selector();

    try {
        setState('note', '');
    } catch (err) {
        Swal.fire({
            type: 'error',
            icon: 'error',
            title: '清空失敗',
            text: '無法清除儲存內容，原草稿已保留。'
        });
        return false;
    }

    notepad.note.val('').focus();
    notepad.note[0].dispatchEvent(new Event('input', { bubbles: true }));
    updateWordCountPill('');
    if (window.MarkdownPreview && typeof window.MarkdownPreview.disable === 'function') {
        window.MarkdownPreview.disable({ contentChanged: true });
    }
    if (window.HtmlPreview && typeof window.HtmlPreview.disable === 'function') {
        window.HtmlPreview.disable({ contentChanged: true });
    }
    return true;
}

function toggleFocusMode(notepad: NotepadControls) {
    const navbar = document.querySelector<HTMLElement>('.navbar');
    const bodyElement = document.body;
    const textArea = document.getElementById('note');
    const closeButton = document.getElementById('focusModeCloseButton');
    if (!navbar || !textArea || !closeButton) return;

    // Check if focus mode is currently active
    const isFocusMode = document.documentElement.hasAttribute('data-focus-mode');

    if (!isFocusMode) {
        // Entering focus mode
        document.documentElement.setAttribute('data-focus-mode', 'true');
        navbar.style.display = 'none';
        bodyElement.style.paddingTop = '0';
        textArea.style.borderRight = 'none';
        textArea.style.borderLeft = 'none';

        // Show close button
        closeButton.style.display = 'block';

        // Hide toast popup
        const toastPopup = document.querySelector('.toast-popup');
        if (toastPopup) {
            toastPopup.classList.remove('show');
        }

        notepad.bottomLine.hide();

        // Keep focus on preview if active, else textarea
        if (window.MarkdownPreview && typeof window.MarkdownPreview.focus === 'function' && window.MarkdownPreview.isEnabled()) {
            window.MarkdownPreview.focus();
        } else if (window.HtmlPreview && typeof window.HtmlPreview.focus === 'function' && window.HtmlPreview.isEnabled()) {
            window.HtmlPreview.focus();
        } else {
            textArea.focus();
        }
    } else {
        // Exiting focus mode
        turnOffFocusMode(notepad);
    }
}

// a function for turning off focus mode
function turnOffFocusMode(notepad: NotepadControls) {
    const navbar = document.querySelector<HTMLElement>('.navbar');
    const bodyElement = document.body;
    const textArea = document.getElementById('note');
    const closeButton = document.getElementById('focusModeCloseButton');
    if (!navbar || !textArea || !closeButton) return;

    // Remove focus mode
    document.documentElement.removeAttribute('data-focus-mode');

    // Hide close button
    closeButton.style.display = 'none';

    // Reset styles
    navbar.style.display = '';
    bodyElement.style.paddingTop = '';
    textArea.style.borderRight = '';
    textArea.style.borderLeft = '';

    if (localStorage.getItem('userChosenWordCountPillSelected') === 'Yes' || selector().defaultConfig.defaultShowWordCountPill === 'Yes') {
        notepad.bottomLine.show();
    }

    // Keep focus on preview if active, else textarea
    if (window.MarkdownPreview && typeof window.MarkdownPreview.focus === 'function' && window.MarkdownPreview.isEnabled()) {
        window.MarkdownPreview.focus();
    } else if (window.HtmlPreview && typeof window.HtmlPreview.focus === 'function' && window.HtmlPreview.isEnabled()) {
        window.HtmlPreview.focus();
    } else {
        textArea.focus();
    }
}

function toggleFullScreen() {
    if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen();
        $('#arrowPointsOut').hide();
        $('#arrowPointsIn').show();
    } else {
        if (document.exitFullscreen) {
            document.exitFullscreen();
            $('#arrowPointsIn').hide();
            $('#arrowPointsOut').show();
        }
    }
}

function shareNotes(textToShare: string) {
    if (navigator.share) {
        navigator.share({
            text: textToShare,
            url: window.location.href,
        })
        .then( () => console.log("Successful share"))
        .catch(e => console.log("Error sharing:", e))
    }
}

function updateWordCountPill (note = '') {
    // The editor container may have been adopted into a floating document.
    const counter = window._appTextareaContainer?.querySelector('#wordCount')
        || document.getElementById('wordCount');
    if (counter) counter.textContent = calculateCharactersAndWords(note);
}
