import type { OfficialServers } from "./officialServers";

export const DEFAULT_SERVER_LIST_SOURCES = [
    "https://raw.githubusercontent.com/BilibiliSponsorBlock/server_list/main/data/servers.json",
];
export const SERVER_LIST_MAX_BYTES = 256 * 1024;
export const SERVER_LIST_MAX_SOURCES = 8;

export interface ServerCatalogSnapshot {
    source: string;
    updatedAt: string;
    fetchedAt: number;
    nodes: OfficialServers["nodes"];
}

export interface ServerCatalogState {
    lastAttempt: number;
    status: "success" | "failed";
    error: string;
    snapshot?: ServerCatalogSnapshot;
}

function record(value: unknown): value is Record<string, unknown> {
    return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function normalizeServerListSources(value: unknown): string[] {
    if (!Array.isArray(value) || value.length > SERVER_LIST_MAX_SOURCES) {
        throw new Error(`列表源最多填写 ${SERVER_LIST_MAX_SOURCES} 个 HTTPS JSON 地址。`);
    }
    return [...new Set(value.map(source => {
        if (typeof source !== "string" || source.trim().length > 2048) throw new Error("列表源地址格式不正确。");
        const url = new URL(source.trim());
        if (url.protocol !== "https:" || url.username || url.password || url.hash) {
            throw new Error("列表源请使用不含账号、密码和片段的 HTTPS JSON 地址。");
        }
        return url.href;
    }))];
}

function httpsUrl(value: unknown, originOnly: boolean, allowEmpty = false): string {
    if (allowEmpty && value === "") return "";
    if (typeof value !== "string" || value.length > 2048) throw new Error("服务器列表中的 URL 格式不正确。");
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash ||
        (originOnly && url.pathname !== "/")) throw new Error("服务器列表中的 URL 格式不正确。");
    return originOnly ? url.origin : url.href;
}

/** 接受 server_list schemaVersion 4，并兼容 v3；$schema 仅用于编辑器提示。 */
export function parseServerCatalog(text: string, source: string, fetchedAt = Date.now()): ServerCatalogSnapshot {
    if (new TextEncoder().encode(text).length > SERVER_LIST_MAX_BYTES) throw new Error("服务器列表超过大小限制。");
    const value: unknown = JSON.parse(text);
    if (!record(value) || (value.schemaVersion !== 3 && value.schemaVersion !== 4) || typeof value.updatedAt !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(value.updatedAt) || !Array.isArray(value.servers) || value.servers.length > 512) {
        throw new Error("需要 schemaVersion 为 4 或 3 的服务器列表 JSON。");
    }
    const seen = new Set<string>();
    const nodes = value.servers.map(server => {
        if (!record(server) || typeof server.owner !== "string" ||
            !/^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,37}$/.test(server.owner) ||
            !["primary", "mirror"].includes(String(server.role)) || !record(server.provider) ||
            typeof server.provider.name !== "string" || server.provider.name.length > 80) {
            throw new Error("服务器记录格式不正确。");
        }
        if (value.schemaVersion === 4 && (typeof server.region !== "string" || server.region.length > 32 ||
            typeof server.mode !== "string" || !["", "read-write", "upstream-first", "read-only"].includes(server.mode))) {
            throw new Error("v4 服务器记录需要有效的 region 和 mode。");
        }
        const address = httpsUrl(server.url, true);
        if (seen.has(address)) throw new Error(`服务器地址重复：${address}`);
        seen.add(address);
        return {
            id: address, address, kind: server.role as "primary" | "mirror", owner: server.owner,
            upstreamUrl: httpsUrl(server.upstreamUrl, true, true),
            region: value.schemaVersion === 4 ? server.region as string : "",
            mode: value.schemaVersion === 4 ? server.mode as OfficialServers["nodes"][number]["mode"] : "",
            provider: { name: server.provider.name, url: httpsUrl(server.provider.url, false, true) }, source,
        };
    });
    return { source, updatedAt: value.updatedAt, fetchedAt, nodes };
}
