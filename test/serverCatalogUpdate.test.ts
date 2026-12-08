/** @jest-environment node */
import Config from "../src/config";
import { refreshServerCatalogs } from "../src/requests/background/serverCatalogUpdate";
import { parseServerCatalog } from "../src/config/serverCatalog";
import { getEffectiveServers } from "../src/config/serverPreferences";
import { defaultServerPreferences } from "../src/config/officialServers";

jest.mock("../src/config", () => ({ __esModule: true, default: { ready: Promise.resolve(), config: {}, local: {} } }));
const source = "https://catalog.example/servers.json";
const other = "https://other.example/servers.json";
const catalog = (urls = ["https://node.example"]) => JSON.stringify({ schemaVersion: 4, updatedAt: "2026-12-08", servers: urls.map(url => ({
    owner: "example", url, upstreamUrl: "", role: "mirror", region: "", mode: "", provider: { name: "", url: "" },
})) });
const fetchMock = jest.fn();
const originalFetch = global.fetch;

beforeEach(() => {
    jest.useFakeTimers({ now: new Date("2026-12-08T08:00:00Z") });
    fetchMock.mockReset().mockImplementation(async () => new Response(catalog()));
    global.fetch = fetchMock;
    Config.config.serverListSources = [source];
    Config.config.serverPreferences = defaultServerPreferences();
    Config.local.serverCatalogs = {};
});
afterEach(() => { jest.useRealTimers(); });
afterAll(() => { global.fetch = originalFetch; });

test("首次直接获取列表，成功后路由使用节点；六小时内不重复下载", async () => {
    await refreshServerCatalogs();
    expect(fetchMock).toHaveBeenCalledWith(source, expect.objectContaining({ credentials: "omit", cache: "no-store" }));
    expect(getEffectiveServers().primary).toBe("https://node.example");
    await refreshServerCatalogs();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(6 * 60 * 60 * 1000);
    await refreshServerCatalogs();
    expect(fetchMock).toHaveBeenCalledTimes(2);
});

test("多个源独立失败，保留成功快照；首次失败没有内置兜底节点", async () => {
    Config.config.serverListSources = [source, other];
    const snapshot = parseServerCatalog(catalog(["https://cached.example"]), source);
    Config.local.serverCatalogs[source] = { lastAttempt: 0, status: "success", error: "", snapshot };
    fetchMock.mockImplementation(async url => url === source ? new Response("error", { status: 403 }) : new Response(catalog(["https://other-node.example"])));
    await refreshServerCatalogs(true);
    expect(Config.local.serverCatalogs[source].status).toBe("failed");
    expect(Config.local.serverCatalogs[source].snapshot).toBe(snapshot);
    expect(getEffectiveServers()).toEqual({ primary: "https://cached.example", mirrors: ["https://other-node.example"] });
    Config.config.serverListSources = ["https://failed.example/servers.json"];
    fetchMock.mockRejectedValue(new Error("offline"));
    await refreshServerCatalogs();
    expect(getEffectiveServers()).toEqual({ primary: "", mirrors: [] });
    await refreshServerCatalogs();
    expect(fetchMock).toHaveBeenCalledTimes(3);
    jest.advanceTimersByTime(5 * 60 * 1000);
    await refreshServerCatalogs();
    expect(fetchMock).toHaveBeenCalledTimes(4);
});

test("非法 JSON 保留缓存，成功的空列表会清除节点", async () => {
    await refreshServerCatalogs();
    const snapshot = Config.local.serverCatalogs[source].snapshot;
    fetchMock.mockResolvedValue(new Response('{"schemaVersion":2}'));
    await refreshServerCatalogs(true);
    expect(Config.local.serverCatalogs[source].snapshot).toBe(snapshot);
    fetchMock.mockResolvedValue(new Response(catalog([])));
    await refreshServerCatalogs(true);
    expect(getEffectiveServers()).toEqual({ primary: "", mirrors: [] });
});

test("并发刷新合并为一次请求", async () => {
    let finish: (value: Response) => void;
    fetchMock.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
    const first = refreshServerCatalogs();
    const second = refreshServerCatalogs(true);
    await Promise.resolve();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    finish(new Response(catalog()));
    await Promise.all([first, second]);
    expect(getEffectiveServers().primary).toBe("https://node.example");
});

test("刷新中切换源不会写回已移除源，随后获取新源", async () => {
    let finish: (value: Response) => void;
    fetchMock.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    const oldRequest = refreshServerCatalogs();
    await Promise.resolve();
    Config.config.serverListSources = [other];
    const newRequest = refreshServerCatalogs();
    finish(new Response(catalog(["https://old.example"])));
    await Promise.all([oldRequest, newRequest]);
    expect(Object.keys(Config.local.serverCatalogs)).toEqual([other]);
    expect(getEffectiveServers().primary).toBe("https://node.example");
});

test("停滞下载十秒后中止并记录失败", async () => {
    fetchMock.mockImplementation((_url, options) => new Promise((_resolve, reject) => {
        options.signal.addEventListener("abort", () => reject(new Error("timeout")));
    }));
    const request = refreshServerCatalogs();
    await jest.advanceTimersByTimeAsync(10_000);
    await request;
    expect(Config.local.serverCatalogs[source]).toMatchObject({ status: "failed", error: "timeout" });
});
