#!/usr/bin/env node
/**
 * scripts/release-regexr.mts
 * Static release manifest generator and Service Worker builder for AI-RegExr.
 *
 * Scans self-contained tool assets and vendor dependencies, computes deterministic
 * content hashes, and writes:
 * 1. ai-regexr/release-manifest.json (without volatile timestamps for reproducibility)
 * 2. ai-regexr/sw.js (with embedded expected SHA-256 hashes and integrity verification)
 */

import { readdirSync, readFileSync, statSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, relative, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT_DIR = resolve(__dirname, '..');
const TOOL_DIR = resolve(ROOT_DIR, 'ai-regexr');

function collectFilesRecursively(dir: string): string[] {
    if (!existsSync(dir)) return [];
    const results: string[] = [];
    const entries = readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
        if (entry.name.startsWith('.')) continue;
        const fullPath = join(dir, entry.name);
        if (entry.isDirectory()) {
            results.push(...collectFilesRecursively(fullPath));
        } else if (entry.isFile()) {
            results.push(fullPath);
        }
    }
    return results;
}

function getSha256(input: string | Buffer) {
    const data = typeof input === 'string' ? readFileSync(input) : input;
    return createHash('sha256').update(data).digest('hex');
}

async function buildRelease() {
    console.log('[release-regexr] Scanning tool assets in', TOOL_DIR);

    const assetMap = new Map<string, { size: number; sha256: string }>();

    // 1. Core tool page and stylesheet (must exist, throws if missing)
    const coreFiles = [
        'index.html',
        'css/style.css'
    ];
    for (const rel of coreFiles) {
        const full = join(TOOL_DIR, rel);
        if (!existsSync(full)) {
            throw new Error(`[release-regexr] Required core resource missing: ${rel} at ${full}`);
        }
        const stat = statSync(full);
        assetMap.set(rel, { size: stat.size, sha256: getSha256(full) });
    }

    // 2. JavaScript modules
    const jsDir = join(TOOL_DIR, 'js');
    if (!existsSync(jsDir)) {
        throw new Error(`[release-regexr] Required js directory missing: ${jsDir}`);
    }
    const jsFiles = collectFilesRecursively(jsDir).filter(f => f.endsWith('.js'));
    for (const file of jsFiles) {
        const rel = relative(TOOL_DIR, file).replace(/\\/g, '/');
        const stat = statSync(file);
        assetMap.set(rel, { size: stat.size, sha256: getSha256(file) });
    }

    // 3. Vendor assets
    const vendorDir = join(TOOL_DIR, 'vendor');
    if (existsSync(vendorDir)) {
        const vendorFiles = collectFilesRecursively(vendorDir);
        for (const file of vendorFiles) {
            const rel = relative(TOOL_DIR, file).replace(/\\/g, '/');
            const stat = statSync(file);
            assetMap.set(rel, { size: stat.size, sha256: getSha256(file) });
        }
    }

    // 4. Parent resources with explicit relative paths (must exist, throws if missing)
    const parentResources = [
        '../favicon.ico',
        '../img/notepad-apple-icon.png'
    ];
    for (const rel of parentResources) {
        const full = resolve(TOOL_DIR, rel);
        if (!existsSync(full)) {
            throw new Error(`[release-regexr] Required parent resource missing: ${rel} at ${full}`);
        }
        const stat = statSync(full);
        assetMap.set(rel, { size: stat.size, sha256: getSha256(full) });
    }

    // Sort manifest keys deterministically
    const sortedKeys = Array.from(assetMap.keys()).sort();

    // Include generator source hash so generator/SW policy changes trigger a new release version
    const generatorSourceHash = getSha256(__filename);
    const workerTemplate = readFileSync(join(__dirname, 'regexr-sw.js'), 'utf8');

    // Compute combined release hash from individual file hashes and generator source hash
    const hashStream = createHash('sha256');
    hashStream.update(`generator:${generatorSourceHash}\n`);
    hashStream.update(workerTemplate);
    for (const key of sortedKeys) {
        const item = assetMap.get(key);
        hashStream.update(`${key}:${item?.sha256}\n`);
    }
    const combinedHash = hashStream.digest('hex');
    const releaseVersion = `regexr-v${combinedHash.slice(0, 12)}`;

    // Generate release-manifest.json content (NO volatile timestamp for strict reproducibility)
    const manifestAssets = sortedKeys.map(key => {
        const item = assetMap.get(key);
        return {
            path: key,
            size: item?.size,
            sha256: item?.sha256
        };
    });

    const manifestData = {
        version: releaseVersion,
        assetCount: sortedKeys.length,
        assets: manifestAssets
    };

    const manifestJsonString = JSON.stringify(manifestData, null, 2) + '\n';
    const manifestSha256 = getSha256(Buffer.from(manifestJsonString, 'utf8'));

    const manifestPath = join(TOOL_DIR, 'release-manifest.json');
    writeFileSync(manifestPath, manifestJsonString, 'utf8');
    console.log(`[release-regexr] Generated ${manifestPath} (version: ${releaseVersion}, ${sortedKeys.length} assets)`);

    // Build precache entries array with explicit url and expected sha256
    const indexItem = assetMap.get('index.html');
    if (!indexItem) throw new Error('[release-regexr] index.html not found in assetMap');

    const precacheEntries = [
        { url: './', sha256: indexItem.sha256 }
    ];
    for (const key of sortedKeys) {
        const item = assetMap.get(key);
        if (item) {
            precacheEntries.push({ url: key, sha256: item.sha256 });
        }
    }
    precacheEntries.push({ url: 'release-manifest.json', sha256: manifestSha256 });

    // Generate ai-regexr/sw.js with hash verification and install marker
    const swCode = `/**
 * AI-RegExr Independent Scoped Service Worker
 * Generated by scripts/release-regexr.mts
 * Version: ${releaseVersion}
 */

const RELEASE_VERSION = '${releaseVersion}';
const PRECACHE_ENTRIES = ${JSON.stringify(precacheEntries, null, 4)};
${workerTemplate}`;

    const swPath = join(TOOL_DIR, 'sw.js');
    writeFileSync(swPath, swCode, 'utf8');
    console.log(`[release-regexr] Generated ${swPath} successfully.`);
}

buildRelease().catch((err) => {
    console.error('[release-regexr] Error:', err);
    process.exit(1);
});
