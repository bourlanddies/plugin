// 仅供自动化用例的虚构节点，不进入扩展构建产物。
export const officialServers = [
    { id: "https://primary.bsb.example", address: "https://primary.bsb.example", kind: "primary" },
    { id: "https://mirror.bsb.example", address: "https://mirror.bsb.example", kind: "mirror" },
];
export const primaryServerAddress = officialServers[0].address;
export const mirrorServerAddresses = officialServers.slice(1).map(node => node.address);

export function sponsorBlockApiPattern(path = "/**"): string {
    return `{${officialServers.map(node => node.address).join(",")}}${path}`;
}
