import type { WardrobeItem } from "./contracts.ts";

export const categories = ["TOP", "BOTTOM", "DRESS", "OUTERWEAR", "SHOES", "BAG", "ACCESSORY", "OTHER"] as const;
export const wardrobeSeasons = ["SPRING", "SUMMER", "AUTUMN", "WINTER", "ALL_SEASON"] as const;
export const sorts = ["Recent", "Most worn", "Least worn", "Name"] as const;
export type Category = typeof categories[number];
export type WardrobeSeason = typeof wardrobeSeasons[number];
export type WardrobeSort = typeof sorts[number];
export type WardrobeDraft = {
    name: string; brand: string; category: Category; color: string; size: string;
    season: WardrobeSeason; price: string; currency: string; purchaseDate: string;
};
export type WardrobeMetadata = {
    name: string; brand: string | null; category: Category; color: string | null; size: string | null;
    season: WardrobeSeason; purchasePrice: number | null; currency: string | null; purchaseDate: string | null;
};
const member = <T extends string>(values: readonly T[], value: unknown): value is T => values.some(entry => entry === value);
const optional = (value: string) => value.trim() || null;

export function validCalendarDate(value: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const [year, month, day] = value.split("-").map(Number);
    if (year < 1 || month < 1 || month > 12 || day < 1) return false;
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    return day <= [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
}
export function validateDraft(draft: WardrobeDraft): { ok: true; value: WardrobeMetadata } | { ok: false; message: string } {
    const name = draft.name.trim(), brand = optional(draft.brand), color = optional(draft.color), size = optional(draft.size);
    if (!name || name.length > 200) return { ok: false, message: "Enter a piece name (1–200 characters)." };
    if ((brand?.length ?? 0) > 100 || (color?.length ?? 0) > 100 || (size?.length ?? 0) > 50) return { ok: false, message: "Brand, color or size is too long." };
    if (!member(categories, draft.category) || !member(wardrobeSeasons, draft.season)) return { ok: false, message: "Choose a category and season." };
    const price = draft.price.trim().replace(",", "."), currency = draft.currency.trim().toUpperCase();
    if (price && !/^\d{1,10}(?:\.\d{1,2})?$/.test(price)) return { ok: false, message: "Enter a non-negative price with up to two decimal places." };
    if (Boolean(price) !== Boolean(currency) || (currency && !/^[A-Z]{3}$/.test(currency))) return { ok: false, message: "Enter price and a three-letter currency code together (e.g. TRY, USD, EUR), or leave both empty." };
    const purchaseDate = optional(draft.purchaseDate);
    if (purchaseDate && !validCalendarDate(purchaseDate)) return { ok: false, message: "Enter a valid purchase date as YYYY-MM-DD." };
    return { ok: true, value: { name, brand, category: draft.category, color, size, season: draft.season,
        purchasePrice: price ? Number(price) : null, currency: currency || null, purchaseDate } };
}

export function makeDraft(item?: WardrobeItem): WardrobeDraft {
    return { name: item?.name ?? "", brand: item?.brand ?? "", category: member(categories, item?.category) ? item.category : "TOP",
        color: item?.color ?? "", size: item?.size ?? "", season: member(wardrobeSeasons, item?.season) ? item.season : "ALL_SEASON",
        price: item?.purchasePrice == null ? "" : String(item.purchasePrice), currency: item?.currency ?? "", purchaseDate: item?.purchaseDate ?? "" };
}

const nullableText = (value: unknown) => value == null || typeof value === "string";
const nullableMoney = (value: unknown) => value == null || (typeof value === "number" && Number.isFinite(value) && value >= 0);
export function isWardrobeItem(value: unknown): value is WardrobeItem {
    if (!value || typeof value !== "object") return false;
    const item = value as Partial<WardrobeItem>;
    return Number.isSafeInteger(item.id) && (item.id ?? 0) > 0 && typeof item.name === "string"
        && member(categories, item.category) && member(wardrobeSeasons, item.season)
        && Number.isSafeInteger(item.wearCount) && (item.wearCount ?? -1) >= 0
        && [item.brand, item.color, item.size, item.imageUrl, item.currency, item.purchaseDate, item.lastWornAt, item.createdAt, item.updatedAt].every(nullableText)
        && nullableMoney(item.purchasePrice) && nullableMoney(item.costPerWear);
}

export function itemPath(id: number): string {
    if (!Number.isSafeInteger(id) || id <= 0) throw new Error("Invalid wardrobe item.");
    return "/wardrobe/" + id;
}
export function filterWardrobe(items: readonly WardrobeItem[], query: string, category: Category | "ALL",
    season: WardrobeSeason | "ALL", sort: WardrobeSort): WardrobeItem[] {
    const needle = query.trim().toLowerCase();
    const filtered = items.filter(item => (category === "ALL" || item.category === category)
        && (season === "ALL" || item.season === season)
        && (!needle || [item.name, item.brand, item.color, item.size, item.category].some(field => field?.toLowerCase().includes(needle))));
    const recent = (a: WardrobeItem, b: WardrobeItem) => (b.createdAt ?? "").localeCompare(a.createdAt ?? "") || b.id - a.id;
    return filtered.sort((a, b) => sort === "Most worn" ? b.wearCount - a.wearCount || recent(a, b)
        : sort === "Least worn" ? a.wearCount - b.wearCount || recent(a, b)
        : sort === "Name" ? a.name.localeCompare(b.name) || recent(a, b) : recent(a, b));
}

export function wardrobeStats(items: readonly WardrobeItem[]) {
    const unworn = items.filter(item => item.wearCount === 0).length;
    return { total: items.length, unworn, loggedWears: items.reduce((sum, item) => sum + item.wearCount, 0),
        usedPercent: items.length ? Math.round(100 * (items.length - unworn) / items.length) : null };
}

export function costPerWearLabel(item: WardrobeItem): string | null {
    const value = item.costPerWear, currency = item.currency?.trim().toUpperCase();
    // Do not infer a currency or invent cost-per-wear when never worn.
    return item.wearCount > 0 && typeof value === "number" && Number.isFinite(value) && value >= 0
        && currency && /^[A-Z]{3}$/.test(currency) ? currency + " " + value.toFixed(2) : null;
}
