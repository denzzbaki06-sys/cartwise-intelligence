// Presentation only; the API independently enforces the current database role.
export function canManageCatalogue(role) {
    return role === "ADMIN" || role === "STORE_MANAGER";
}
