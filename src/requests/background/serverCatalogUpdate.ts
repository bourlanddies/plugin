import Config from "../../config";
import { normalizeServerListSources, parseServerCatalog, SERVER_LIST_MAX_BYTES } from "../../config/serverCatalog";
import type { ServerCatalogState } from "../../config/serverCatalog";
import { readResponseText } from "../readResponseText";

const CHECK_INTERVAL = 6 * 60 * 60 * 1000;
const RETRY_INTERVAL = 5 * 60 * 1000;
const ALARM = "bsb-server-catalog";
let inFlight: { signature: string; promise: Promise<void> } | null = null;

async function fetchCatalog(source: string, previous?: ServerCatalogState): Promise<ServerCatalogState> {
    const now = Date.now();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    try {
        const response = await fetch(source, {
            headers: { Accept: "application/json" }, cache: "no-store", credentials: "omit",
            referrerPolicy: "no-referrer", signal: controller.signal,
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        if (response.url && new URL(response.url).protocol !== "https:") throw new Error("列表源需要使用 HTTPS。");
        const snapshot = parseServerCatalog(await readResponseText(response, SERVER_LIST_MAX_BYTES), source, now);
        return { lastAttempt: now, status: "success", error: "", snapshot };
    } catch (error) {
        return {
            ...previous, lastAttempt: now, status: "failed",
            error: error instanceof Error ? error.message : "获取失败",
        };
    } finally { clearTimeout(timeout); }
}

/** 直接读取列表源，不依赖 BSB API；同一批源的并发请求共用刷新任务。 */
export async function refreshServerCatalogs(force = false): Promise<void> {
    await Config.ready;
    const sources = normalizeServerListSources(Config.config.serverListSources);
    const signature = JSON.stringify(sources);
    if (inFlight) {
        if (inFlight.signature === signature) return inFlight.promise;
        await inFlight.promise;
        return refreshServerCatalogs(force);
    }
    const cached = Config.local.serverCatalogs ?? {};
    const due = sources.filter(source => {
        const state = cached[source];
        const interval = state?.status === "failed" ? RETRY_INTERVAL : CHECK_INTERVAL;
        const age = Date.now() - (state?.lastAttempt ?? 0);
        return force || !state || age < 0 || age >= interval;
    });
    if (!due.length) return;
    const promise = (async () => {
        const results = await Promise.all(due.map(async source => [source, await fetchCatalog(source, cached[source])] as const));
        // 刷新期间切换列表源时，旧请求的结果不写回新配置。
        const currentSources = Config.config.serverListSources;
        const next = Object.fromEntries(currentSources.filter(source => cached[source]).map(source => [source, cached[source]]));
        for (const [source, state] of results) if (currentSources.includes(source)) next[source] = state;
        Config.local.serverCatalogs = next;
    })();
    inFlight = { signature, promise };
    try { await promise; }
    finally { inFlight = null; }
}

export function setupServerCatalogs(): void {
    const run = () => { void refreshServerCatalogs().catch(error => console.warn("[BSB] Server catalog update failed", error)); };
    chrome.alarms.onAlarm.addListener(alarm => { if (alarm.name === ALARM) run(); });
    chrome.runtime.onStartup.addListener(run);
    Config.configSyncListeners.push(changes => { if (changes.serverListSources) run(); });
    void Config.ready.then(() => {
        chrome.alarms.create(ALARM, { periodInMinutes: 5 });
        run();
    });
}
