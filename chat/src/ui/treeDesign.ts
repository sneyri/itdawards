export type BranchPosition = {
    height: number;
    angle: number;
};
export type TreeDesign = {
    width: number;
    height: number;
    title: string;
    profile?: number[];
    branches: Record<string, BranchPosition>;
};
export const defaultTreeDesign: TreeDesign = {
    width: 1,
    height: 1,
    title: '',
    branches: {},
};
export function readTreeDesign(key: string): TreeDesign {
    try {
        const saved = JSON.parse(localStorage.getItem(key) ?? 'null');
        if (!saved || !Number.isFinite(saved.width) || typeof saved.title !== 'string') {
            return defaultTreeDesign;
        }
        const branches = Object.fromEntries(
            Object.entries<BranchPosition>(saved.branches ?? {}).filter(
                ([
                    , value
                ]) =>
                    value &&
                    Number.isFinite(value.angle) &&
                    value.height >= 0.12 &&
                    value.height <= 0.84,
            ),
        );
        return {
            width: Math.min(1.6, Math.max(0.65, saved.width)),
            height: Number.isFinite(saved.height) ? Math.min(1, Math.max(0.65, saved.height)) : 1,
            title: saved.title.slice(0, 44),
            profile:
                Array.isArray(saved.profile) &&
                saved.profile.length === 25 &&
                saved.profile.every(
                    (value: number) => Number.isFinite(value) && value >= 0.05 && value <= 1.65,
                )
                    ? saved.profile
                    : undefined,
            branches,
        };
    } catch {
        return defaultTreeDesign;
    }
}
export function radiusAt(height: number, profile?: number[]) {
    if (!profile) return (1 - height) ** 0.83;
    const level = Math.min(24, Math.max(0, height * 24));
    const low = Math.floor(level);
    return profile[low] + (profile[Math.min(24, low + 1)] - profile[low]) * (level - low);
}
