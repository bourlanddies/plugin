import { normalizeServerAddress } from "./serverConfig";

/** 运行时节点，全部来自远程列表或用户配置。 */
export interface OfficialServers {
    nodes: {
        id: string;
        address: string;
        kind: "primary" | "mirror";
        owner?: string;
        upstreamUrl?: string;
        region?: string;
        mode?: "" | "read-write" | "upstream-first" | "read-only";
        provider?: { name: string; url: string };
        source?: string;
    }[];
}

export interface ServerPreferences {
    migratedFrom: "0.16.0";
    catalogVersion?: 1;
    /** null 按列表顺序选择；字符串为用户固定的首选节点。 */
    primary: string | null;
    followOfficial: boolean;
    /** 以规范化后的 URL 标识列表节点。 */
    excludedIds: string[];
    added: string[];
}

export function normalizeServerPreferences(preferences: ServerPreferences): ServerPreferences {
    const primary = preferences.primary === null ? null : normalizeServerAddress(preferences.primary);
    const added = [...new Set(preferences.added.map(normalizeServerAddress).filter(Boolean))];
    if (primary === preferences.primary && added.length === preferences.added.length &&
        added.every((address, index) => address === preferences.added[index])) return preferences;
    return { ...preferences, primary, added };
}

export type ServerKind = "primary" | "mirror" | "custom";

export function getServerKind(address: string, servers: OfficialServers): ServerKind {
    return servers.nodes.find(node => node.address === normalizeServerAddress(address))?.kind ?? "custom";
}

export const SERVER_KIND_MESSAGE: Record<ServerKind, string> = {
    primary: "officialPrimaryServer",
    mirror: "officialMirrorServer",
    custom: "customMirrorServer",
};

export function defaultServerPreferences(): ServerPreferences {
    return { migratedFrom: "0.16.0", catalogVersion: 1, primary: null, followOfficial: true, excludedIds: [], added: [] };
}

export function resolveServers(servers: OfficialServers, preferences: ServerPreferences) {
    const listed = preferences.followOfficial
        ? servers.nodes.filter(node => !preferences.excludedIds.includes(node.id)).map(node => node.address) : [];
    const primary = preferences.primary === null ? listed[0] ?? "" : normalizeServerAddress(preferences.primary);
    const mirrors = [...new Set([...listed, ...preferences.added].map(normalizeServerAddress).filter(Boolean))]
        .filter(address => address !== primary);
    return { primary, mirrors };
}
