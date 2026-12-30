type Dictionary = import('./core.js').BoshiamyDictionary;
type IndexedDictionary = import('./dictionary-table.js').IndexedDictionary;

import { packDictionary, isPackedDictionary, createDictionaryIndex } from './dictionary-table.js';

const DB_NAME = 'lazydraft-ime-cache';
const DB_VERSION = 1;
const STORE_NAME = 'dictionaries';
const SOURCE_URL = new URL('./boshiamy-dict.json', import.meta.url).href;

function isDictionary(value: unknown): value is Dictionary {
    return value !== null && typeof value === 'object' && !Array.isArray(value)
        && Object.values(value).every(words =>
            Array.isArray(words) && words.every((word: unknown) => typeof word === 'string'));
}

function openDatabase(): Promise<IDBDatabase | null> {
    return new Promise(resolve => {
        let request: IDBOpenDBRequest;
        try {
            if (typeof indexedDB === 'undefined') {
                resolve(null);
                return;
            }
            request = indexedDB.open(DB_NAME, DB_VERSION);
        } catch {
            resolve(null);
            return;
        }

        let abandoned = false;
        request.onblocked = () => {
            abandoned = true;
            resolve(null);
        };
        request.onerror = () => resolve(null);
        request.onupgradeneeded = () => {
            try {
                if (!request.result.objectStoreNames.contains(STORE_NAME)) {
                    request.result.createObjectStore(STORE_NAME);
                }
            } catch {
                request.transaction?.abort();
            }
        };
        request.onsuccess = () => {
            const db = request.result;
            db.onversionchange = () => db.close();
            if (abandoned) db.close();
            else resolve(db);
        };
    });
}

// Only connection/schema setup happens at import; dictionary data stays unread
// until activation. Consume this connection once and close it after the request.
let initialConnection: Promise<IDBDatabase | null> | null = openDatabase();

async function cacheRequest<T>(mode: 'readonly' | 'readwrite', operation: (store: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
    const pending = initialConnection;
    initialConnection = null;
    const db = await (pending || openDatabase());
    if (!db) return undefined;
    try {
        return await new Promise(resolve => {
            const transaction = db.transaction(STORE_NAME, mode);
            let result: T | undefined;
            transaction.oncomplete = () => resolve(result);
            transaction.onabort = () => resolve(undefined);
            const request = operation(transaction.objectStore(STORE_NAME));
            request.onsuccess = () => {
                result = request.result;
                if (mode === 'readonly') resolve(result);
            };
        });
    } catch {
        return undefined;
    } finally {
        db.close();
    }
}

let dictionaryPromise: Promise<IndexedDictionary> | null = null;

export function loadDictionary() {
    if (!dictionaryPromise) {
        dictionaryPromise = (async () => {
            const cached = await cacheRequest<unknown>('readonly', store => store.get(SOURCE_URL));
            if (isPackedDictionary(cached)) return createDictionaryIndex(cached);

            const response = await fetch(SOURCE_URL);
            if (!response.ok) throw new Error(`嘸蝦米字典載入失敗（HTTP ${response.status}）`);
            const dictionary: unknown = await response.json();
            if (!isDictionary(dictionary)) throw new Error('嘸蝦米字典格式錯誤');
            const table = packDictionary(dictionary);
            await cacheRequest('readwrite', store => store.put(table, SOURCE_URL));
            return createDictionaryIndex(table);
        })().catch((error: unknown) => {
            dictionaryPromise = null;
            throw error;
        });
    }
    return dictionaryPromise;
}
