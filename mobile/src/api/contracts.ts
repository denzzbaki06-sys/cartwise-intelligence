export type User = {
    id: number;
    firstName: string;
    lastName: string;
    email: string;
    role: "CUSTOMER" | "STORE_MANAGER" | "ADMIN";
};

export type AuthPayload = { accessToken: string; refreshToken: string; tokenType: string; user: User };
export type Registration = { firstName: string; lastName: string; email: string; password: string };
export type Dashboard = {
    wardrobeItemCount: number;
    wishlistItemCount: number;
    purchaseCount: number;
    mostWornItem: string | null;
    leastWornItem: string | null;
    budgetHealth: string;
};
export type WardrobeItem = {
    id: number;
    name: string;
    brand: string | null;
    category: string;
    color: string | null;
    season: string;
    wearCount: number;
    imageUrl: string | null;
    size?: string | null;
    purchasePrice?: number | null;
    currency?: string | null;
    purchaseDate?: string | null;
    lastWornAt?: string | null;
    costPerWear?: number | null;
    createdAt?: string | null;
    updatedAt?: string | null;
};
export const seasons = ["SPRING", "SUMMER", "AUTUMN", "WINTER"] as const;
export const occasions = ["CASUAL", "WORK", "DATE", "FORMAL", "PARTY", "EVENING", "TRAVEL"] as const;
export type Season = typeof seasons[number];
export type Occasion = typeof occasions[number];
export type Recommendation = { score: number; season: string; occasion: string; items: WardrobeItem[]; reasons: string[] };

export function isAuthPayload(value: unknown): value is AuthPayload {
    if (!value || typeof value !== "object") return false;
    const data = value as Partial<AuthPayload>;
    const user = data.user;
    return typeof data.accessToken === "string" && data.accessToken.length > 0
        && typeof data.refreshToken === "string" && data.refreshToken.length > 0
        && typeof data.tokenType === "string" && data.tokenType.toLowerCase() === "bearer"
        && !!user && Number.isSafeInteger(user.id) && user.id > 0
        && typeof user.firstName === "string" && typeof user.lastName === "string"
        && typeof user.email === "string"
        && ["CUSTOMER", "STORE_MANAGER", "ADMIN"].includes(user.role);
}
