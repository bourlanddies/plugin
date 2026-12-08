/** @jest-environment node */
import { normalizeServerListSources, parseServerCatalog, SERVER_LIST_MAX_BYTES } from "../src/config/serverCatalog";

const source = "https://catalog.example/servers.json";
const server = { owner: "example", url: "https://mirror.example/", role: "mirror", upstreamUrl: "", provider: { name: "", url: "" } };
const catalog = (servers: unknown[] = [server]) => ({ schemaVersion: 3, updatedAt: "2026-12-08", servers });

test("直接兼容 server_list v3，URL 作为标识，保留提供者和上游信息", () => {
    const snapshot = parseServerCatalog(JSON.stringify(catalog([{ ...server, upstreamUrl: "https://primary.example", provider: { name: "Example", url: "https://github.com/example" } }])), source, 42);
    expect(snapshot).toEqual({ source, updatedAt: "2026-12-08", fetchedAt: 42, nodes: [{
        id: "https://mirror.example", address: "https://mirror.example", kind: "mirror", owner: "example",
        upstreamUrl: "https://primary.example", provider: { name: "Example", url: "https://github.com/example" }, source,
    }] });
});

test("允许空清单、空提供者、以及带 $schema 的兼容源", () => {
    expect(parseServerCatalog(JSON.stringify(catalog([])), source).nodes).toEqual([]);
    expect(parseServerCatalog(JSON.stringify({ ...catalog(), $schema: "https://schema.example/server-list.json" }), source).nodes).toHaveLength(1);
});

test.each([
    { ...catalog(), schemaVersion: 2 }, { ...catalog(), servers: null },
    catalog([server, { ...server, url: "https://MIRROR.example:443" }]),
    catalog([{ ...server, role: "alias" }]), catalog([{ ...server, provider: null }]),
    catalog([{ ...server, url: "http://mirror.example" }]),
    catalog([{ ...server, url: "https://user:password@mirror.example" }]),
    catalog([{ ...server, url: "https://mirror.example/api" }]),
    catalog([{ ...server, url: "https://mirror.example?query=1" }]),
    catalog([{ ...server, upstreamUrl: "https://upstream.example/api" }]),
    catalog([{ ...server, provider: { name: "", url: "javascript:alert(1)" } }]),
])("拒绝不兼容记录：%j", value => {
    expect(() => parseServerCatalog(JSON.stringify(value), source)).toThrow();
});

test("超过下载大小限制的响应不解析", () => {
    expect(() => parseServerCatalog(" ".repeat(SERVER_LIST_MAX_BYTES + 1), source)).toThrow();
});

test("列表源规范化、去重，并支持清空", () => {
    expect(normalizeServerListSources([` ${source} `, source])).toEqual([source]);
    expect(normalizeServerListSources([])).toEqual([]);
    for (const value of [["http://catalog.example"], ["https://user:pass@catalog.example"], ["https://catalog.example/#fragment"], Array(9).fill(source), null]) {
        expect(() => normalizeServerListSources(value)).toThrow();
    }
});
