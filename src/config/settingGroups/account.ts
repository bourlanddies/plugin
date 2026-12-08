import { Category } from "../../types";
import { ServerPreferences, defaultServerPreferences, normalizeServerPreferences } from "../officialServers";
import { DEFAULT_SERVER_LIST_SOURCES, normalizeServerListSources, ServerCatalogState } from "../serverCatalog";
import { composeSettingGroup } from "./compose";
import { defineSettingGroup } from "./types";

// ───── account ─────

export interface Permission {
    canSubmit: boolean;
}

export interface AccountSettings {
    userID: string;
    isVip: boolean;
    permissions: Partial<Record<Category, Permission | boolean>>;
    minutesSaved: number;
    skipCount: number;
    sponsorTimesContributed: number;
    submissionCountSinceCategories: number; // 用于显示「阅读提交规范」提示的计数
}

/** 账号身份与本地累计统计；这些值由服务端或使用过程写入，设置页只读。 */
export const accountGroup = defineSettingGroup<AccountSettings>({
    id: "account",
    label: "账号与统计",
    sync: {
        userID: null,
        isVip: false,
        permissions: {},
        minutesSaved: 0,
        skipCount: 0,
        sponsorTimesContributed: 0,
        submissionCountSinceCategories: 0,
    },
    local: {},
});

// ───── server ─────

export interface ServerSettings {
    invidiousInstances: string[];
    serverAddress: string;
    mirrorServerAddresses: string[];
    serverPreferences: ServerPreferences;
    serverListSources: string[];
}

export interface ServerStorage {
    serverCatalogs: Record<string, ServerCatalogState>;
}

const serverDefaults = {
    invidiousInstances: ["invidious.snopyta.org"], // leave as default
    serverAddress: "",
    mirrorServerAddresses: [],
    serverPreferences: defaultServerPreferences(),
    serverListSources: DEFAULT_SERVER_LIST_SOURCES,
};

/** 服务器地址、镜像与 Invidious 实例：决定请求发到哪。 */
export const serverGroup = defineSettingGroup<ServerSettings, ServerStorage>({
    id: "server",
    label: "服务器与镜像",
    sync: serverDefaults,
    local: {
        serverCatalogs: {},
    },
    legacyKeys: { testingServer: "drop" },

    normalize(key, value) {
        if (value === undefined) return value;
        if (key === "serverPreferences" && value !== null) return normalizeServerPreferences(value as ServerPreferences);
        if (key === "serverListSources") {
            try { return normalizeServerListSources(value); }
            catch { return [...DEFAULT_SERVER_LIST_SOURCES]; }
        }
        return value;
    },

    migrate(config, context) {
        // 旧地址字段不含配置来源，转为远程列表；已明确保存的首选节点与手动节点继续使用。
        if (!context.initialSyncKeys.has("serverPreferences") || !config["serverPreferences"]) {
            config["serverPreferences"] = defaultServerPreferences();
        } else if (config["serverPreferences"].catalogVersion !== 1) {
            config["serverPreferences"] = { ...config["serverPreferences"], catalogVersion: 1, excludedIds: [] };
        }
    },
});

// ───── tracking ─────

export interface TrackingSettings {
    trackViewCount: boolean;
    trackViewCountInPrivate: boolean;
    trackDownvotes: boolean;
    trackDownvotesInPrivate: boolean;
}

/** 观看数与踩的统计上报开关；隐私相关，单独成组便于在「高级」页集中说明。 */
export const trackingGroup = defineSettingGroup<TrackingSettings>({
    id: "tracking",
    label: "统计上报",
    sync: {
        trackViewCount: true,
        trackViewCountInPrivate: true,
        trackDownvotes: true,
        trackDownvotesInPrivate: false,
    },
    local: {},
});

// ───── contributions ─────

export interface ContributionsStorage {
    /** 弹窗里的贡献日历入口是否已读：读过就不再显示「新」标记 */
    contributionCalendarNewDismissed: boolean;
}

/**
 * 贡献统计页面的界面状态。
 *
 * 0.18.0 新增的贡献日历是一个独立页面；这里只保存「新功能标记已读」这类本地状态，
 * 统计数字本身来自服务端，不落同步存储。
 */
export const contributionsGroup = defineSettingGroup<object, ContributionsStorage>({
    id: "contributions",
    label: "贡献统计",
    sync: {},
    local: {
        contributionCalendarNewDismissed: false,
    },
});

/** 账号与服务：由 account, server, tracking, contributions 几个功能模块合成。 */
export const accountSettingGroup = composeSettingGroup("account", "账号与服务", [accountGroup, serverGroup, trackingGroup, contributionsGroup]);
