import { expect, test } from "./fixtures/extension";
import { readLocalStorage, readSyncStorage } from "./support/extensionStorage";

test("远程列表源保存、刷新、缓存回退、首选选择与清空", async ({ extensionPage: page, extensionContext: context, extensionId, extensionServiceWorker: worker }) => {
    const source = "https://remote-catalog.example/servers.json";
    let responseStatus = 200;
    let urls = ["https://first.catalog-node.example", "https://second.catalog-node.example"];
    await context.route(source, route => route.fulfill({
        status: responseStatus, contentType: "application/json", body: JSON.stringify({
            schemaVersion: 4, updatedAt: "2026-12-08", servers: urls.map((url, index) => ({
                url, region: "JP", mode: index === 0 ? "read-only" : "read-write", owner: "example-user", role: index === 0 ? "mirror" : "primary", upstreamUrl: "",
                provider: { name: "Example provider", url: "https://github.com/example-user" },
            })),
        }),
    }));
    await page.goto(`chrome-extension://${extensionId}/options/options.html#advanced`);
    await page.locator("#serverListSources").fill(source);
    await page.locator("#saveServerListSources").click();
    await expect.poll(() => readSyncStorage(worker, "serverListSources")).toEqual([source]);
    await expect(page.locator("#serverListSourceStatus")).toContainText("2 个节点");
    await expect(page.locator("#primaryServerRow .server-address-input")).toHaveValue(urls[0]);
    await expect(page.locator("#primaryServerMetadata")).toContainText("example-user");
    await expect(page.locator("#primaryServerMetadata")).toContainText("JP · 只读");
    const writeTargets: string[] = [];
    for (const url of urls) {
        await context.route(`${url}/api/settings`, route => {
            writeTargets.push(route.request().url());
            return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
        });
    }
    const writeResult = await page.evaluate(() => new Promise<{ ok: boolean }>(resolve => {
        chrome.runtime.sendMessage({ message: "sendRequest", type: "POST", endpoint: "/api/settings", data: {} }, resolve);
    }));
    expect(writeResult.ok).toBe(true);
    expect(writeTargets).toEqual([`${urls[1]}/api/settings`]);
    await page.locator("#serverMirrorToggle").click();
    const second = page.locator(".server-node-row").filter({ hasText: urls[1] });
    await expect(second).toHaveAttribute("data-server-kind", "primary");
    await second.locator("[data-server-action=prefer]").click();
    await expect(page.locator("#primaryServerRow .server-address-input")).toHaveValue(urls[1]);

    responseStatus = 503;
    await page.locator("#refreshServerListSources").click();
    await expect(page.locator("#serverListSourceStatus")).toContainText("继续使用上次列表");
    await expect(page.locator("#primaryServerRow .server-address-input")).toHaveValue(urls[1]);

    responseStatus = 200;
    urls = [];
    await page.locator("#refreshServerListSources").click();
    await expect(page.locator("#serverListSourceStatus")).toContainText("0 个节点");
    page.once("dialog", dialog => dialog.accept());
    await page.locator("#primaryServerRow .text-change-reset").click();
    await expect(page.locator("#primaryServerRow .server-address-input")).toHaveValue("");
    await page.locator("#serverListSources").fill("");
    await page.locator("#saveServerListSources").click();
    await expect.poll(() => readSyncStorage(worker, "serverListSources")).toEqual([]);
    expect(await readLocalStorage<Record<string, unknown>>(worker, "serverCatalogs")).toBeDefined();
    await page.setViewportSize({ width: 640, height: 900 });
    await page.locator(".server-settings").screenshot({ path: "ignored/server-catalog-settings.png" });
});
