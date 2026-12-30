/**
 * Syntax Highlighting Web Worker
 * Uses self-contained Prism.js bundle (Offline & CSP-safe)
 */
interface WorkerGlobalScope {
    Prism?: {
        languages: Record<string, object>;
        highlight(text: string, grammar: object, language: string): string;
    };
}

let loadError: string | null = null;
try {
    const origin = (self.location && self.location.origin) || '';
    const bundleUrl = origin + '/js/libraries/prism-bundle.js';
    self.importScripts(bundleUrl);
} catch (e) {
    loadError = e instanceof Error ? e.message : String(e);
}

function sendHighlight(response: HighlightResponse) {
    self.postMessage(response);
}

self.addEventListener('message', function (e: MessageEvent<HighlightRequest>) {
    const data = e.data;
    if (!data) return;

    const id = data.id;
    const text = data.text || '';
    const language = data.language || 'markup';

    if (loadError) {
        sendHighlight({ id, error: 'Prism bundle load error: ' + loadError });
        return;
    }
    if (!self.Prism || !self.Prism.languages) {
        sendHighlight({ id, error: 'Prism or languages undefined. typeof Prism=' + (typeof self.Prism) });
        return;
    }
    try {
        const grammar = self.Prism.languages[language];
        if (!grammar) {
            sendHighlight({ id, error: 'Unknown language: ' + language });
            return;
        }

        const highlighted = self.Prism.highlight(text, grammar, language);
        sendHighlight({ id, language, highlighted });
    } catch (err) {
        sendHighlight({ id, error: err instanceof Error ? err.message : String(err) });
    }
});
