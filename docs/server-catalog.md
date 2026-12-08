# 远程服务器列表

插件只内置列表源地址，BSB 节点从远程 JSON 获取。默认源是：

```text
https://raw.githubusercontent.com/BilibiliSponsorBlock/server_list/main/data/servers.json
```

列表项目：[BilibiliSponsorBlock/server_list](https://github.com/BilibiliSponsorBlock/server_list)。

## 设置

打开设置页的「高级 → 远程服务器列表源」，每行填写一个 HTTPS JSON 地址，最多 8 个。保存后立即获取，也可以点击「立即刷新」或「恢复默认列表源」。清空列表源可仅使用手动节点。

多个列表按源的填写顺序、源内的记录顺序合并，以规范化后的 `url` 去重，同一地址保留先出现的记录。`primary` 和 `mirror` 只描述节点类型；首条可用节点是默认首选，其余节点参与现有的自动切换。可以在节点旁点击「设为首选」，也可以填写手动地址。首选节点的「重置」恢复按列表顺序选择；备用节点的「重置」恢复远程节点并清除手动备用节点和排除记录。

「使用远程列表中的节点作为备用」控制列表节点是否进入路由。关闭后仅使用手动首选和手动备用节点。上游地址是元数据，不会自动变成请求目标。设置页展示节点类型、所有者、提供者、地区和读写模式，悬停元数据可查看来源及上游地址。

## 兼容格式

列表源返回 `server_list` 的 `schemaVersion: 4` JSON，同时兼容 v3。`$schema` 是可选的编辑器提示；其余字段沿用服务器列表项目的格式：

```json
{
    "schemaVersion": 4,
    "updatedAt": "2026-12-08",
    "servers": [
        {
            "owner": "example-user",
            "url": "https://mirror.example.org",
            "upstreamUrl": "",
            "role": "mirror",
            "region": "",
            "mode": "read-write",
            "provider": { "name": "", "url": "" }
        }
    ]
}
```

`servers` 可为空；`provider.name`、`provider.url` 和 `upstreamUrl` 可为空字符串。单个列表最多 512 条记录、256 KiB，服务器地址使用 HTTPS origin。多个源可使用相同格式提供独立列表。

v4 的 `region` 为不超过 32 字符的地区或网络类型，可留空。`mode` 为 `read-write`、`upstream-first`、`read-only` 或空字符串。只读节点参与读取，但写请求会选择其他可写节点；`upstream-first` 节点由服务端处理转发，插件不会直接向 `upstreamUrl` 发请求。全部候选节点均为只读时，写请求返回不可用。v3 缺少这两个字段，按空值处理，沿用普通节点的请求方式。

## 获取与缓存

下载在扩展后台独立执行，不经过 BSB 节点。首次使用等待列表完成获取；以后每 6 小时更新，失败后 5 分钟重试，也支持手动刷新。单个源超时为 10 秒。每个源单独保存最近成功结果，失败保留该源的缓存；源移除后，它的节点立即退出路由。空列表表示清除该源的节点。首次获取失败且没有手动地址时，节点列表为空。

Chrome、Firefox 和 Safari 的 HTTPS 网络访问范围为 `https://*/*`，用于获取可配置列表源和连接源中列出的节点。内容脚本的匹配范围仍为 Bilibili；手动 HTTP 节点沿用可选主机权限申请。

旧版本已保存的手动首选和备用节点继续保留。未保存服务器偏好的安装开始跟随远程列表；旧编译默认值与 OTA 节点缓存不再参与路由。旧节点 ID 排除项首次迁移时清空，此后使用 URL 记录移除选择。测试服务器也通过手动节点配置。

BSB `/api/ota` 继续提供正则规则，不再用于更新服务器地址。
