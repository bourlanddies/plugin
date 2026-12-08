import Config from "../config";
import {
    normalizeServerPreferences,
    resolveServers, OfficialServers,
} from "./officialServers";
import { normalizeServerAddress } from "./serverConfig";

export function getOfficialServers(): OfficialServers {
    const seen = new Set<string>();
    const nodes: OfficialServers["nodes"] = [];
    for (const source of Config.config.serverListSources) {
        const snapshot = Config.local.serverCatalogs?.[source]?.snapshot;
        if (!snapshot || snapshot.source !== source) continue;
        for (const node of snapshot.nodes) {
            if (seen.has(node.address)) continue;
            seen.add(node.address);
            nodes.push(node);
        }
    }
    return { nodes };
}

export function getEffectiveServers() {
    return resolveServers(getOfficialServers(), Config.config.serverPreferences);
}

export function setPrimaryServer(address: string | null): void {
    if (address !== null) address = normalizeServerAddress(address);
    const preferences = Config.config.serverPreferences;
    Config.config.serverPreferences = normalizeServerPreferences({
        ...preferences, primary: address,
    });
}

export function addServer(address: string): void {
    const preferences = Config.config.serverPreferences;
    Config.config.serverPreferences = normalizeServerPreferences({
        ...preferences, added: [...new Set([...preferences.added, normalizeServerAddress(address)])],
    });
}

export function removeServer(address: string): void {
    address = normalizeServerAddress(address);
    const preferences = Config.config.serverPreferences;
    const node = getOfficialServers().nodes.find((node) => normalizeServerAddress(node.address) === address);
    Config.config.serverPreferences = normalizeServerPreferences({
        ...preferences,
        added: preferences.added.filter((item) => normalizeServerAddress(item) !== address),
        excludedIds: node ? [...new Set([...preferences.excludedIds, node.id])] : preferences.excludedIds,
    });
}

export function resetServerList(): void {
    Config.config.serverPreferences = {
        ...Config.config.serverPreferences, followOfficial: true, excludedIds: [], added: [],
    };
}

