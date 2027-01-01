// A credential belongs to one exact API origin/path. Use an injective,
// SecureStore-compatible key so a changed preview host cannot get an old token.
export function scopedCredentialKey(base: string): string {
    return "cartwise.refresh.v2." + Array.from(base, char => char.charCodeAt(0).toString(16).padStart(4, "0")).join("");
}
