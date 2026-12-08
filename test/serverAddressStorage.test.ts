/** @jest-environment node */
import { DEFAULT_SERVER_LIST_SOURCES, parseServerCatalog } from "../src/config/serverCatalog";
import type { ServerPreferences } from "../src/config/officialServers";

jest.mock("../src/utils/", () => ({ isFirefox: () => false }));

async function loadConfig(sync: Record<string, unknown>, local: Record<string, unknown> = {}) {
    jest.resetModules();
    jest.useFakeTimers();
    const clone = (value: unknown) => JSON.parse(JSON.stringify(value));
    let onChanged: (changes: Record<string, chrome.storage.StorageChange>, area: string) => void;
    const emit = (values: Record<string, unknown>, area: string) => onChanged(
        Object.fromEntries(Object.entries(values).map(([key, newValue]) => [key, { newValue }])), area
    );
    const syncWrites: Record<string, unknown>[] = [];
    const localWrites: Record<string, unknown>[] = [];
    const storageArea = (stored: Record<string, unknown>, writes: Record<string, unknown>[], area: string) => ({
        get: (_keys, done) => done(clone(stored)),
        set: (items, done = () => undefined) => {
            const values = clone(items);
            writes.push(values);
            Object.assign(stored, values);
            emit(values, area);
            done();
        },
        remove: (key) => { delete stored[String(key)]; },
    });
    global.chrome = {
        runtime: {},
        storage: {
            onChanged: { addListener: listener => { onChanged = listener; } },
            sync: storageArea(sync, syncWrites, "sync"),
            local: storageArea(local, localWrites, "local"),
        },
    } as unknown as typeof chrome;
    const Config = (await import("../src/config")).default;
    await Config.ready;
    jest.runOnlyPendingTimers();
    const servers = await import("../src/config/serverPreferences");
    return { Config, servers, syncWrites, localWrites };
}

afterEach(() => { jest.clearAllTimers(); jest.useRealTimers(); });

test("fresh installs have a remote source and no built-in BSB nodes", async () => {
    const { Config, servers } = await loadConfig({});
    expect(Config.config.serverListSources).toEqual(DEFAULT_SERVER_LIST_SOURCES);
    expect(servers.getEffectiveServers()).toEqual({ primary: "", mirrors: [] });
    expect(Config.config.serverPreferences.primary).toBeNull();
});

test("old OTA caches and compile defaults cannot introduce nodes", async () => {
    const { servers } = await loadConfig({ serverAddress: "https://retired.example" }, {
        officialServers: { version: 99, nodes: [{ id: "old", address: "https://old.example", kind: "primary" }] },
    });
    expect(servers.getEffectiveServers()).toEqual({ primary: "", mirrors: [] });
});

test("migration preserves saved manual addresses and switches exclusions to URL once", async () => {
    const sync: Record<string, unknown> = { serverPreferences: {
        migratedFrom: "0.16.0", primary: " https://manual.example/ ", followOfficial: true,
        excludedIds: ["old-node-id"], added: ["https://fallback.example/", "https://fallback.example"],
    } };
    const source = DEFAULT_SERVER_LIST_SOURCES[0];
    const snapshot = parseServerCatalog(JSON.stringify({ schemaVersion: 3, updatedAt: "2026-12-08", servers: [{
        owner: "example", url: "https://remote.example", role: "mirror", upstreamUrl: "", provider: { name: "", url: "" },
    }] }), source);
    const local = { serverCatalogs: { [source]: { lastAttempt: 1, status: "success", error: "", snapshot } } };
    const first = await loadConfig(sync, local);
    expect(first.servers.getEffectiveServers()).toEqual({ primary: "https://manual.example", mirrors: ["https://remote.example", "https://fallback.example"] });
    expect(first.Config.config.serverPreferences).toMatchObject({ catalogVersion: 1, excludedIds: [] });
    first.Config.config.serverPreferences = { ...first.Config.config.serverPreferences, excludedIds: ["https://remote.example"] };
    jest.runOnlyPendingTimers();
    const second = await loadConfig(sync, local);
    expect(second.servers.getEffectiveServers()).toEqual({ primary: "https://manual.example", mirrors: ["https://fallback.example"] });
    expect(second.syncWrites.some(write => "serverPreferences" in write)).toBe(false);
});

test("saving preferences stores canonical manual addresses", async () => {
    const sync: Record<string, unknown> = {};
    const { Config, servers } = await loadConfig(sync);
    Config.config.serverPreferences = {
        ...Config.config.serverPreferences, primary: "https://manual.example/", followOfficial: false,
        added: [" https://fallback.example/ ", "https://fallback.example"],
    };
    jest.runOnlyPendingTimers();
    const persisted = sync.serverPreferences as ServerPreferences;
    expect(persisted.primary).toBe("https://manual.example");
    expect(persisted.added).toEqual(["https://fallback.example"]);
    expect(servers.getEffectiveServers()).toEqual({ primary: persisted.primary, mirrors: persisted.added });
});
