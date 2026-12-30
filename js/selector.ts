function getState(state: string) {
    return localStorage.getItem(state);
}

function setState(state: string, value: string) {
    localStorage.setItem(state, value);
}

function removeState(state: string) {
    localStorage.removeItem(state);
}

function selectById<T extends HTMLElement = HTMLElement>(id: string) {
    return $<T>(`#${id}`);
}

function selectByClassName(className: string) {
    return $(`.${className}`);
}

function get<T extends HTMLElement>(context: T) {
    return $(context);
}

function selector() {
    return {
        notepad: {
            clearNotes: selectById('clearNotes'),
            copyToClipboard: selectById('copyToClipboard'),
            downloadNotes: selectById('downloadNotes'),
            openLocalFile: selectById('openLocalFile'),
            localFileInput: selectById<HTMLInputElement>('localFileInput'),
            fontSize: selectById<HTMLSelectElement>('fontSize'),
            fontWeight: selectById<HTMLSelectElement>('fontWeight'),
            lineHeight: selectById<HTMLSelectElement>('lineHeight'),
            texture: selectById<HTMLSelectElement>('texture'),
            note: selectById<HTMLTextAreaElement>('note'),
            preferencesModal: selectById('preferencesModal'),
            resetPreferences: selectById('resetPreferences'),
            showWordCountPill: selectById<HTMLInputElement>('showWordCountPill'),
            wordCountPref: selectById('wordCountPref'),
            boshiamyToggle: selectById('boshiamyToggle'),
            boshiamyImePref: selectById<HTMLInputElement>('boshiamyImePref'),
            voiceDictationToggle: selectById('voiceDictationToggle'),
            wordCount: selectById('wordCount'),
            wordCountContainer: selectByClassName('word-count-container'),
            keyboardShortcutsModal: selectById('keyboardShortcutsModal'),
            fullScreenButton: selectById('fullScreenButton'),
            optimalLineLength: selectById<HTMLInputElement>('optimalLineLength'),
            monospaced: selectById('monospaced'),
            shareNotes: selectById('shareNotes'),
            dyslexic: selectById('dyslexic'),
            spellCheck: selectById<HTMLInputElement>('spellCheck'),
            tabIndentation: selectById<HTMLInputElement>('tabIndentation'),
            voiceLang: selectById<HTMLSelectElement>('voiceLang'),
            openTabbypadModalBtn: selectById('openTabbypadModalBtn'),
            tabbypadModal: selectById('tabbypadModal'),
            tabbypadSaveNewBtn: selectById('tabbypadSaveNewBtn'),
            tabbypadUpdateLinkedBtn: selectById('tabbypadUpdateLinkedBtn'),
            tabbypadSearchInput: selectById<HTMLInputElement>('tabbypadSearchInput'),
            tabbypadList: selectById('tabbypadList'),
            tabbypadStats: selectById('tabbypadStats'),
            tabbypadLinkedPill: selectById('tabbypadLinkedPill'),
            tabbypadPillTitle: selectById('tabbypadPillTitle'),
            tabbypadPillUpdateBtn: selectById('tabbypadPillUpdateBtn'),
            tabbypadPillUnlinkBtn: selectById('tabbypadPillUnlinkBtn'),
            bottomLine: selectByClassName('bottom-line'),
            focusModeButton: selectById('focusModeButton'),
            focusModeCloseButton: selectById('focusModeCloseButton'),
            serif: selectById('serif'),
        },
        state: {
            note: getState('note'),
            mode: getState('mode'),
            isUserPreferredTheme: getState('isUserPreferredTheme'),
            userChosenFontSize: getState('userChosenFontSize'),
            userChosenFontWeight: getState('userChosenFontWeight'),
            userChosenLineHeight: getState('userChosenLineHeight'),
            userChosenWordCountPillSelected: getState('userChosenWordCountPillSelected'),
            userChosenTexture: getState('userChosenTexture'),
            userChosenOptimalLineLengthSelected: getState('userChosenOptimalLineLengthSelected'),
            isMonospaced: getState('monospaced'),
            isDyslexic: getState('dyslexicFont'),
            isSerif: getState('serifFont'),
            userChosenSpellCheck: getState('userChosenSpellCheck'),
            userChosenTabIndentation: getState('userChosenTabIndentation'),
            userChosenBoshiamy: getState('userChosenBoshiamy'),
            userChosenVoiceLang: getState('userChosenVoiceLang'),
            selectedFont: getState('selectedFont')
        },
        defaultConfig: {
            defaultFontSize: 18,
            defaultLineHeight: 26,
            defaultFont: 'default',
            defaultFontWeight: 'normal',
            defaultShowWordCountPill: 'Yes',
            defaultTexture: 'normal',
            defaultOptimalLineLength: false,
            defaultOptimalLineLengthPadding: '15px 24px 80px',
            defaultSpellCheck: true,
            defaultTabIndentation: false,
            defaultBoshiamy: false,
            defaultVoiceLang: 'auto',
        },
        get,
        getState,
        setState,
        removeState,
        selectById,
        selectByClassName
    }
}