export type NoteId = string | number;

export interface LegacyNote {
    id: NoteId;
    content: string;
    color: string;
    created_at?: string;
    updated_at?: string;
    provenance?: undefined;
}

export interface ReliableNote {
    id: NoteId;
    content: string;
    color: string;
    created_at?: string;
    updated_at: string;
    provenance: 'reliable';
}

export type Note = LegacyNote | ReliableNote;

export interface CloudSnapshot {
    app: 'tabbypad';
    schema_version: 1;
    exported_at: string;
    note_count: number;
    notes: Note[];
}

export interface NotebookState {
    revision: number;
    notes: Note[];
    canonicalText: string;
}

export type RestoreMode = 'merge' | 'overwrite';

export interface RestorePlan {
    mode: RestoreMode;
    targetNotes: Note[];
    localCount: number;
    targetCount: number;
    addedCount: number;
    updatedCount: number;
    conflictCount: number;
    unchangedCount: number;
    isNoOp: boolean;
}

export interface RecoveryCheckpoint {
    key: 'recovery';
    checkpointId: string;
    createdAt: string;
    notes: Note[];
}



export const APPLICATION_NAME = 'tabbypad';
export const CURRENT_SCHEMA_VERSION = 1;
export const PROVENANCE_RELIABLE = 'reliable';
export const DEFAULT_COLOR = 'default-grid-color';
const NOTE_COLORS = new Set([
    DEFAULT_COLOR, 'pastel-yellow', 'pastel-blue', 'pastel-green', 'pastel-pink', 'pastel-purple'
]);

export function toTypedKey(id: unknown): string {
    if (typeof id === 'number') {
        if (!Number.isFinite(id)) {
            throw new TypeError('Note ID cannot be NaN or infinite');
        }
        return `n:${id}`;
    }
    if (typeof id === 'string') {
        if (id.length === 0) {
            throw new TypeError('Note ID string cannot be empty');
        }
        return `s:${id}`;
    }
    throw new TypeError(`Unsupported note ID type: ${typeof id}`);
}


export function isReliableUpdate(note: unknown): boolean {
    if (typeof note !== 'object' || note === null) return false;
    const n = (note as Record<string, unknown>);
    if (n.provenance !== PROVENANCE_RELIABLE) return false;
    if (typeof n.updated_at !== 'string' || !n.updated_at) return false;
    const time = new Date(n.updated_at).getTime();
    return !Number.isNaN(time);
}


export function validateNote(note: unknown): Note {
    if (typeof note !== 'object' || note === null) {
        throw new TypeError('Note must be a non-null object');
    }
    const n = (note as Record<string, unknown>);

    if (typeof n.id !== 'string' && typeof n.id !== 'number') {
        throw new TypeError('Note id must be a string or finite number');
    }
    if (typeof n.id === 'number' && !Number.isFinite(n.id)) {
        throw new TypeError('Note numeric id must be finite');
    }
    if (typeof n.id === 'string' && n.id.length === 0) {
        throw new TypeError('Note string id cannot be empty');
    }

    if (typeof n.content !== 'string') {
        throw new TypeError(`Note content must be a string, got ${typeof n.content}`);
    }

    if (typeof n.color !== 'string' || !NOTE_COLORS.has(n.color)) {
        throw new TypeError('Note color must be a supported Tabbypad color');
    }

    if (n.created_at !== undefined) {
        if (typeof n.created_at !== 'string' || !n.created_at || Number.isNaN(new Date(n.created_at).getTime())) {
            throw new TypeError('Note created_at must be a valid date string when provided');
        }
    }

    if (n.updated_at !== undefined) {
        if (typeof n.updated_at !== 'string' || !n.updated_at || Number.isNaN(new Date(n.updated_at).getTime())) {
            throw new TypeError('Note updated_at must be a valid date string when provided');
        }
    }

    if (n.provenance !== undefined) {
        if (n.provenance !== PROVENANCE_RELIABLE) {
            throw new TypeError('Invalid provenance value');
        }
        if (typeof n.updated_at !== 'string' || !n.updated_at) {
            throw new TypeError('Reliable note must have valid updated_at');
        }
    }

    return projectNote(n);
}


export function projectNote(raw: Record<string, unknown> | Note): Note {
    const id = (typeof raw.id === 'number' || typeof raw.id === 'string') ? raw.id : String(raw.id ?? '');
    const content = typeof raw.content === 'string' ? raw.content : String(raw.content ?? '');
    const color = typeof raw.color === 'string' && raw.color ? raw.color : DEFAULT_COLOR;

    
    const note: LegacyNote = {
        id,
        content,
        color
    };

    if (typeof raw.created_at === 'string' && raw.created_at) {
        note.created_at = raw.created_at;
    }

    if (typeof raw.updated_at === 'string' && raw.updated_at) {
        note.updated_at = raw.updated_at;
    }

    if (raw.provenance === PROVENANCE_RELIABLE && typeof note.updated_at === 'string') {
        return { ...note, updated_at: note.updated_at, provenance: PROVENANCE_RELIABLE };
    }

    return note;
}


function compareTypedKeys(a: string, b: string): number {
    return a < b ? -1 : a > b ? 1 : 0;
}


export function canonicalizeNotes(notes: readonly Note[]): Note[] {
    const projected = notes.map(n => projectNote(n));
    return [...projected].sort((a, b) => compareTypedKeys(toTypedKey(a.id), toTypedKey(b.id)));
}


export function canonicalizeNotesText(notes: readonly Note[]): string {
    const sorted = canonicalizeNotes(notes);
    const normalized = sorted.map(note => {
        
        const obj: Record<string, unknown> = {
            id: note.id,
            content: note.content,
            color: note.color
        };
        if (note.created_at !== undefined) {
            obj.created_at = note.created_at;
        }
        if (note.updated_at !== undefined) {
            obj.updated_at = note.updated_at;
        }
        if (note.provenance !== undefined) {
            obj.provenance = note.provenance;
        }
        return obj;
    });
    return JSON.stringify(normalized);
}


export async function sha256Hex(text: string): Promise<string> {
    const subtle = (typeof globalThis !== 'undefined' ? globalThis.crypto?.subtle : undefined);
    if (!subtle || typeof subtle.digest !== 'function') {
        throw new Error('SHA-256 requires Web Crypto API (globalThis.crypto.subtle)');
    }
    const encoder = new TextEncoder();
    const data = encoder.encode(text);
    const hashBuffer = await subtle.digest('SHA-256', data);
    const bytes = new Uint8Array(hashBuffer);
    let hex = '';
    for (let i = 0; i < bytes.length; i++) {
        hex += bytes[i].toString(16).padStart(2, '0');
    }
    return hex;
}


export async function computeNotesFingerprint(notes: readonly Note[]): Promise<string> {
    const canonicalText = canonicalizeNotesText(notes);
    return sha256Hex(canonicalText);
}


export async function computeVariantHash(note: Note): Promise<string> {
    const variantRepresentation = JSON.stringify({
        typedId: toTypedKey(note.id),
        content: note.content,
        color: note.color || DEFAULT_COLOR,
        created_at: note.created_at || '',
        updated_at: note.updated_at || '',
        provenance: note.provenance || ''
    });
    return sha256Hex(variantRepresentation);
}


export function encodeSnapshot(notes: readonly Note[], options: { exportedAt?: string } = {}): string {
    const seen = new Set();
    for (const note of notes) {
        const key = toTypedKey(note.id);
        if (seen.has(key)) {
            throw new Error(`Duplicate note ID cannot be encoded into snapshot: ${note.id}`);
        }
        seen.add(key);
    }

    const canonicalNotes = canonicalizeNotes(notes);
    const snapshot = {
        app: APPLICATION_NAME,
        schema_version: CURRENT_SCHEMA_VERSION,
        exported_at: options.exportedAt || new Date().toISOString(),
        note_count: canonicalNotes.length,
        notes: canonicalNotes
    };

    return JSON.stringify(snapshot, null, 2);
}


export function decodeSnapshot(jsonString: string): CloudSnapshot {
    if (typeof jsonString !== 'string') {
        throw new TypeError('Snapshot input must be a JSON string');
    }

    let parsed: unknown;
    try {
        parsed = JSON.parse(jsonString);
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        throw new Error(`INVALID_SNAPSHOT_JSON: ${message}`);
    }

    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        throw new Error('INVALID_SNAPSHOT_SCHEMA: Root must be an object');
    }

    const snapshot = parsed as Record<string, unknown>;

    if (snapshot.app !== APPLICATION_NAME) {
        throw new Error(`UNSUPPORTED_SNAPSHOT_APP: Expected "${APPLICATION_NAME}", got "${snapshot.app}"`);
    }

    if (snapshot.schema_version !== CURRENT_SCHEMA_VERSION) {
        throw new Error(`UNSUPPORTED_SCHEMA_VERSION: Expected ${CURRENT_SCHEMA_VERSION}, got ${snapshot.schema_version}`);
    }

    if (typeof snapshot.exported_at !== 'string' || Number.isNaN(Date.parse(snapshot.exported_at))) {
        throw new Error('INVALID_SNAPSHOT_TIMESTAMP: exported_at must be a valid date string');
    }

    if (!Array.isArray(snapshot.notes)) {
        throw new Error('INVALID_SNAPSHOT_NOTES: notes must be an array');
    }

    if (typeof snapshot.note_count !== 'number' || !Number.isSafeInteger(snapshot.note_count) || snapshot.note_count < 0 || snapshot.note_count !== snapshot.notes.length) {
        throw new Error('NOTE_COUNT_MISMATCH: A valid count matching the notes array is required');
    }

    const validatedNotes = [];
    const seenIds = new Set();

    for (let i = 0; i < snapshot.notes.length; i++) {
        const rawNote: unknown = snapshot.notes[i];
        const validNote = validateNote(rawNote);
        const typedKey = toTypedKey(validNote.id);
        if (seenIds.has(typedKey)) {
            throw new Error(`DUPLICATE_NOTE_ID: Snapshot contains duplicate note id: ${validNote.id}`);
        }
        seenIds.add(typedKey);
        validatedNotes.push(validNote);
    }

    return {
        app: APPLICATION_NAME,
        schema_version: CURRENT_SCHEMA_VERSION,
        exported_at: snapshot.exported_at,
        note_count: validatedNotes.length,
        notes: validatedNotes
    };
}


export function isNotebookStateUnchanged(captured: NotebookState, current: { revision: number, notes: readonly Note[] }): boolean {
    if (captured.revision !== current.revision) {
        return false;
    }
    const currentCanonicalText = canonicalizeNotesText(current.notes);
    return captured.canonicalText === currentCanonicalText;
}


export async function planRestore(localNotes: readonly Note[], snapshotNotes: readonly Note[], mode: RestoreMode): Promise<RestorePlan> {
    const validSnapshotNotes = snapshotNotes.map(n => validateNote(n));
    const validLocalNotes = localNotes.map(n => validateNote(n));

    if (mode === 'overwrite') {
        if (validSnapshotNotes.length === 0) {
            throw new Error('EMPTY_CLOUD_BACKUP: Empty cloud data must never silently clear local notes');
        }

        const targetNotes = canonicalizeNotes(validSnapshotNotes);
        const localCanonical = canonicalizeNotesText(validLocalNotes);
        const targetCanonical = canonicalizeNotesText(targetNotes);
        const isNoOp = localCanonical === targetCanonical;

        return {
            mode: 'overwrite',
            targetNotes,
            localCount: validLocalNotes.length,
            targetCount: targetNotes.length,
            addedCount: isNoOp ? 0 : targetNotes.length,
            updatedCount: 0,
            conflictCount: 0,
            unchangedCount: isNoOp ? targetNotes.length : 0,
            isNoOp
        };
    }

    if (mode === 'merge') {
        
        const localMap: Map<string, Note> = new Map();
        
        const allOccupiedKeys: Set<string> = new Set();

        for (const note of validLocalNotes) {
            const key = toTypedKey(note.id);
            localMap.set(key, note);
            allOccupiedKeys.add(key);
        }
        for (const note of validSnapshotNotes) {
            allOccupiedKeys.add(toTypedKey(note.id));
        }

        
        const resultMap: Map<string, Note> = new Map();
        for (const note of validLocalNotes) {
            resultMap.set(toTypedKey(note.id), { ...note });
        }

        let addedCount = 0;
        let updatedCount = 0;
        let conflictCount = 0;
        let unchangedCount = 0;

        for (const cloudNote of validSnapshotNotes) {
            const typedKey = toTypedKey(cloudNote.id);
            const localNote = localMap.get(typedKey);

            if (!localNote) {
                resultMap.set(typedKey, { ...cloudNote });
                allOccupiedKeys.add(typedKey);
                addedCount++;
                continue;
            }

            const isDataEqual = localNote.content === cloudNote.content && localNote.color === cloudNote.color;
            if (isDataEqual) {
                unchangedCount++;
                continue;
            }

            const localReliable = isReliableUpdate(localNote);
            const cloudReliable = isReliableUpdate(cloudNote);

            if (localReliable && cloudReliable && localNote.updated_at !== undefined && cloudNote.updated_at !== undefined) {
                const localTime = new Date(localNote.updated_at).getTime();
                const cloudTime = new Date(cloudNote.updated_at).getTime();

                if (cloudTime > localTime) {
                    resultMap.set(typedKey, { ...cloudNote });
                    updatedCount++;
                    continue;
                }

                if (localTime > cloudTime) {
                    unchangedCount++;
                    continue;
                }
            }

            const variantHash = await computeVariantHash(cloudNote);
            const baseConflictId = `conflict-${toTypedKey(cloudNote.id).replace(':', '-')}-${variantHash}`;

            let alreadyPreserved = false;
            let probeId = baseConflictId;
            let probeSuffix = 1;
            while (localMap.has(toTypedKey(probeId))) {
                const existing = localMap.get(toTypedKey(probeId));
                if (existing
                    && existing.content === cloudNote.content
                    && existing.color === cloudNote.color
                    && (existing.created_at || '') === (cloudNote.created_at || '')
                    && (existing.updated_at || '') === (cloudNote.updated_at || '')
                    && (existing.provenance || '') === (cloudNote.provenance || '')) {
                    alreadyPreserved = true;
                    break;
                }
                probeId = `${baseConflictId}-${probeSuffix}`;
                probeSuffix++;
            }

            if (alreadyPreserved) {
                unchangedCount++;
                continue;
            }

            let candidateId = baseConflictId;
            let counter = 1;
            while (allOccupiedKeys.has(toTypedKey(candidateId))) {
                candidateId = `${baseConflictId}-${counter}`;
                counter++;
            }

            
            const conflictNote: Note = {
                ...cloudNote,
                id: candidateId
            };

            const candidateKey = toTypedKey(candidateId);
            resultMap.set(candidateKey, conflictNote);
            allOccupiedKeys.add(candidateKey);
            conflictCount++;
        }

        const targetNotes = canonicalizeNotes(Array.from(resultMap.values()));
        const localCanonical = canonicalizeNotesText(validLocalNotes);
        const targetCanonical = canonicalizeNotesText(targetNotes);
        const isNoOp = localCanonical === targetCanonical;

        return {
            mode: 'merge',
            targetNotes,
            localCount: validLocalNotes.length,
            targetCount: targetNotes.length,
            addedCount,
            updatedCount,
            conflictCount,
            unchangedCount,
            isNoOp
        };
    }

    throw new Error(`UNSUPPORTED_RESTORE_MODE: Expected "merge" or "overwrite", got "${mode}"`);
}
