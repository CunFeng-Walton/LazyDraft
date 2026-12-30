type Dictionary = import('./core.js').BoshiamyDictionary;
export interface IndexedDictionary { maxCodeLength: number; lookup: (code: string) => readonly string[] }
export interface PackedDictionary { format: 1; codes: string; codeOffsets: Uint32Array; candidateOffsets: Uint32Array; text: string; textOffsets: Uint32Array; maxCodeLength: number }

const EMPTY: readonly string[] = Object.freeze([]);

export function packDictionary(dictionary: Dictionary): PackedDictionary {
    const codes = Object.keys(dictionary).sort();
    const codeOffsets = new Uint32Array(codes.length + 1);
    const candidateOffsets = new Uint32Array(codes.length + 1);
    let codeLength = 0;
    let wordCount = 0;
    let maxCodeLength = 0;
    for (let i = 0; i < codes.length; i++) {
        const code = codes[i];
        codeOffsets[i] = codeLength;
        candidateOffsets[i] = wordCount;
        codeLength += code.length;
        wordCount += dictionary[code].length;
        if (code.length > maxCodeLength) maxCodeLength = code.length;
    }
    codeOffsets[codes.length] = codeLength;
    candidateOffsets[codes.length] = wordCount;

    const words = new Array<string>(wordCount);
    const textOffsets = new Uint32Array(wordCount + 1);
    let index = 0;
    let textLength = 0;
    for (const code of codes) {
        for (const word of dictionary[code]) {
            words[index] = word;
            textOffsets[index++] = textLength;
            textLength += word.length;
        }
    }
    textOffsets[wordCount] = textLength;
    return {
        format: 1, codes: codes.join(''), codeOffsets, candidateOffsets,
        text: words.join(''), textOffsets, maxCodeLength,
    };
}

export function isPackedDictionary(value: unknown): value is PackedDictionary {
    return value !== null && typeof value === 'object'
        && 'format' in value && value.format === 1
        && 'codes' in value && typeof value.codes === 'string' && 'text' in value && typeof value.text === 'string'
        && 'codeOffsets' in value && 'candidateOffsets' in value && 'textOffsets' in value
        && 'maxCodeLength' in value && typeof value.maxCodeLength === 'number'
        && value.codeOffsets instanceof Uint32Array && value.codeOffsets.length > 0
        && value.candidateOffsets instanceof Uint32Array
        && value.candidateOffsets.length === value.codeOffsets.length
        && value.textOffsets instanceof Uint32Array && value.textOffsets.length > 0
        && value.codeOffsets[0] === 0 && value.candidateOffsets[0] === 0 && value.textOffsets[0] === 0
        && value.codeOffsets[value.codeOffsets.length - 1] === value.codes.length
        && value.candidateOffsets[value.candidateOffsets.length - 1] === value.textOffsets.length - 1
        && value.textOffsets[value.textOffsets.length - 1] === value.text.length
        && Number.isInteger(value.maxCodeLength) && value.maxCodeLength >= 0;
}

export function createDictionaryIndex(table: PackedDictionary): IndexedDictionary {
    const decoded: Map<string, readonly string[]> = new Map();
    return {
        maxCodeLength: table.maxCodeLength,
        lookup(code) {
            const cached = decoded.get(code);
            if (cached) return cached;
            if (code.length > table.maxCodeLength) return EMPTY;
            let low = 0;
            let high = table.codeOffsets.length - 2;
            while (low <= high) {
                const middle = (low + high) >>> 1;
                const start = table.codeOffsets[middle];
                const length = table.codeOffsets[middle + 1] - start;
                const common = Math.min(length, code.length);
                let order = 0;
                for (let i = 0; i < common; i++) {
                    order = table.codes.charCodeAt(start + i) - code.charCodeAt(i);
                    if (order !== 0) break;
                }
                if (order === 0) order = length - code.length;
                if (order < 0) low = middle + 1;
                else if (order > 0) high = middle - 1;
                else {
                    const first = table.candidateOffsets[middle];
                    const end = table.candidateOffsets[middle + 1];
                    if (first === end) return EMPTY;
                    const candidates = new Array<string>(end - first);
                    for (let word = first; word < end; word++) {
                        candidates[word - first] = table.text.slice(table.textOffsets[word], table.textOffsets[word + 1]);
                    }
                    // Only actual dictionary entries are memoized; unknown codes
                    // do not grow a cache, and repeated edits reuse decoded arrays.
                    decoded.set(code, candidates);
                    return candidates;
                }
            }
            return EMPTY;
        },
    };
}
