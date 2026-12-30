import type { WorkerResponse, MatchResult, WorkerRequest } from './contracts.js';

import { RegexError } from './contracts.js';
import { runJavaScript, JS_VERSION } from './engines/javascript.js';

declare const self: DedicatedWorkerGlobalScope;
const workerScope = self;

let pcreModule: typeof import('./engines/pcre.js') | null = null;

async function getPcreEngine() {
    if (!pcreModule) {
        try {
            pcreModule = await import('./engines/pcre.js');
        } catch (err) {
            throw new RegexError('load', `Failed to load PCRE2 engine: ${err instanceof Error ? err.message : String(err)}`);
        }
    }
    return pcreModule;
}

workerScope.onmessage = async (e: MessageEvent<WorkerRequest>) => {
    const data: WorkerRequest = e.data;
    if (!data || typeof data !== 'object') {
        return;
    }

    const { type, id } = data;
    if (typeof id !== 'number') {
        return;
    }

    if (type === 'init') {
        try {
            const engine = data.engine;
            if (engine === 'javascript') {

                const res: WorkerResponse = { type: 'ready', id, version: JS_VERSION };
                workerScope.postMessage(res);
            } else if (engine === 'pcre') {
                const pcre = await getPcreEngine();
                await pcre.getPcre2();

                const res: WorkerResponse = { type: 'ready', id, version: pcre.PCRE_VERSION };
                workerScope.postMessage(res);
            } else {
                throw new RegexError('load', `Unknown regex engine: '${engine}'`);
            }
        } catch (err) {
            const kind = (err instanceof RegexError && err.kind) ? err.kind : 'load';
            const offset = (err && (typeof err === 'object' || typeof err === 'function') && 'offset' in err && typeof err.offset === 'number') ? err.offset : undefined;

            const res: WorkerResponse = {
                type: 'error',
                id,
                kind,
                message: err instanceof Error ? err.message : String(err),
                offset
            };
            workerScope.postMessage(res);
        }
        return;
    }

    if (type === 'run') {
        try {
            const snapshot = data.snapshot;
            if (!snapshot || typeof snapshot !== 'object') {
                throw new RegexError('worker', 'Invalid snapshot payload');
            }

            const { engine } = snapshot;

            let result: MatchResult;

            if (engine === 'javascript') {
                result = runJavaScript(snapshot);
            } else if (engine === 'pcre') {
                const pcre = await getPcreEngine();
                result = await pcre.runPcre(snapshot);
            } else {
                throw new RegexError('load', `Unknown regex engine: '${engine}'`);
            }

            const res: WorkerResponse = { type: 'result', id, result };
            workerScope.postMessage(res, [result.ranges.buffer]);
        } catch (err) {
            const kind = (err instanceof RegexError && err.kind) ? err.kind : 'worker';
            const offset = (err && (typeof err === 'object' || typeof err === 'function') && 'offset' in err && typeof err.offset === 'number') ? err.offset : undefined;

            const res: WorkerResponse = {
                type: 'error',
                id,
                kind,
                message: err instanceof Error ? err.message : String(err),
                offset
            };
            workerScope.postMessage(res);
        }
    }
};
