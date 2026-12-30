export type Engine = 'javascript' | 'pcre';
export type ErrorKind = 'load' | 'syntax' | 'flags' | 'timeout' | 'worker' | 'cancelled' | 'memory' | 'input';
export type Snapshot = { engine: Engine; pattern: string; flags: string; text: string };
export type MatchResult = { totalMatches: number; ranges: Uint32Array; executionMs: number; version: string; projected?: boolean };
export type WorkerRequest = { type: 'init'; id: number; engine: Engine } | { type: 'run'; id: number; snapshot: Snapshot };
export type WorkerResponse = { type: 'ready'; id: number; version: string } | { type: 'result'; id: number; result: MatchResult } | { type: 'error'; id: number; kind: ErrorKind; message: string; offset?: number };

export const MAX_TEXT_BYTES = 10 * 1024 * 1024;
export const MAX_HIGHLIGHTS = 10000;
export const DEBOUNCE_MS = 300;
export const MATCH_TIMEOUT_MS = 3000;
export const LOAD_TIMEOUT_MS = 15000;

export class RegexError extends Error {

    kind: ErrorKind;
    offset: number | undefined;

    constructor(kind: ErrorKind, message: string, offset?: number) {
        super(message);
        this.name = 'RegexError';
        this.kind = kind;
        this.offset = offset;
    }
}
