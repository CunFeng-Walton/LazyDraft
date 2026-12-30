export const MAX_TEXT_BYTES = 10 * 1024 * 1024;
export const MAX_HIGHLIGHTS = 10000;
export const DEBOUNCE_MS = 300;
export const MATCH_TIMEOUT_MS = 3000;
export const LOAD_TIMEOUT_MS = 15000;
export class RegexError extends Error {
    kind;
    offset;
    constructor(kind, message, offset) {
        super(message);
        this.name = 'RegexError';
        this.kind = kind;
        this.offset = offset;
    }
}
