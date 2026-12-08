/** @jest-environment node */
import Config from "../src/config";
import { defaultServerPreferences, getServerKind } from "../src/config/officialServers";
import { parseServerCatalog } from "../src/config/serverCatalog";
import {
    addServer, getEffectiveServers, getOfficialServers, removeServer, resetServerList, setPrimaryServer,
} from "../src/config/serverPreferences";

jest.mock("../src/config", () => ({ __esModule: true, default: { config: {}, local: {} } }));

const source = "https://catalog.example/servers.json";
const otherSource = "https://other.example/servers.json";
const entry = (url: string, role = "mirror") => ({ owner: "example", url, role, upstreamUrl: "", provider: { name: "", url: "" } });
const feed = (servers: unknown[], url = source) => parseServerCatalog(JSON.stringify({ schemaVersion: 3, updatedAt: "2026-12-08", servers }), url);

beforeEach(() => {
    Config.config.serverPreferences = defaultServerPreferences();
    Config.config.serverListSources = [source];
    Config.local.serverCatalogs = {};
});

test("没有缓存时没有任何内置 BSB 节点", () => {
    expect(getOfficialServers()).toEqual({ nodes: [] });
    expect(getEffectiveServers()).toEqual({ primary: "", mirrors: [] });
});

test("多个源按配置顺序合并，以 URL 去重；节点类型不改变顺序", () => {
    Config.config.serverListSources = [source, otherSource];
    Config.local.serverCatalogs = {
        [source]: { lastAttempt: 1, status: "success", error: "", snapshot: feed([entry("https://one.example"), entry("https://two.example", "primary")]) },
        [otherSource]: { lastAttempt: 1, status: "success", error: "", snapshot: feed([entry("https://one.example", "primary"), entry("https://three.example")], otherSource) },
    };
    expect(getEffectiveServers()).toEqual({ primary: "https://one.example", mirrors: ["https://two.example", "https://three.example"] });
    expect(getServerKind("https://one.example", getOfficialServers())).toBe("mirror");
    Config.config.serverListSources = [otherSource];
    expect(getEffectiveServers()).toEqual({ primary: "https://one.example", mirrors: ["https://three.example"] });
    expect(getServerKind("https://one.example", getOfficialServers())).toBe("primary");
});

test("删除节点用 URL 记忆，清单更新和刷新后仍保持排除，重置恢复列表", () => {
    Config.local.serverCatalogs[source] = { lastAttempt: 1, status: "success", error: "", snapshot: feed([entry("https://one.example"), entry("https://two.example")]) };
    removeServer(" https://two.example/ ");
    addServer("https://manual.example/");
    Config.local.serverCatalogs[source].snapshot = feed([entry("https://one.example"), entry("https://two.example"), entry("https://three.example")]);
    expect(getEffectiveServers().mirrors).toEqual(["https://three.example", "https://manual.example"]);
    expect(Config.config.serverPreferences.excludedIds).toEqual(["https://two.example"]);
    resetServerList();
    expect(getEffectiveServers().mirrors).toEqual(["https://two.example", "https://three.example"]);
});

test("手动首选与多个手动备用保留，并支持独立关闭列表节点", () => {
    Config.local.serverCatalogs[source] = { lastAttempt: 1, status: "success", error: "", snapshot: feed([entry("https://one.example")]) };
    setPrimaryServer(" https://manual.example/ ");
    addServer("https://fallback.example/");
    addServer("https://fallback.example");
    expect(getEffectiveServers()).toEqual({ primary: "https://manual.example", mirrors: ["https://one.example", "https://fallback.example"] });
    Config.config.serverPreferences = { ...Config.config.serverPreferences, followOfficial: false };
    expect(getEffectiveServers()).toEqual({ primary: "https://manual.example", mirrors: ["https://fallback.example"] });
    removeServer("https://fallback.example/");
    expect(getEffectiveServers().mirrors).toEqual([]);
});

test("空的远程清单移除列表节点，仍保留手动地址", () => {
    Config.local.serverCatalogs[source] = { lastAttempt: 1, status: "success", error: "", snapshot: feed([]) };
    addServer("https://manual.example");
    expect(getEffectiveServers()).toEqual({ primary: "", mirrors: ["https://manual.example"] });
});
