package com.cartwise.intelligence.config;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class ReleaseSettingsTest {

    // Synthetic unit-test values only, never deployment credentials.
    private static final String JWT = "0123456789abcdef0123456789ABCDEF0123456789abcdef0123456789ABCDEF";
    private static final String DB_PASSWORD = "Test-0123456789-Aabbccddeeff";
    private static final String DB_URL = "jdbc:postgresql://test.invalid:5432/database";
    private static final String UPLOADS = "/app/uploads/wardrobe";

    @Test
    void allowsExactOriginsAndRejectsWildcardPathAndInsecureProductionOrigins() {
        assertEquals(List.of("http://localhost:5173", "https://example.invalid"),
                ReleaseSettings.parseOrigins("http://localhost:5173, https://example.invalid", false));
        assertEquals(List.of(), ReleaseSettings.parseOrigins("", true));
        assertEquals(List.of("https://example.invalid"),
                ReleaseSettings.parseOrigins("https://example.invalid", true));
        for (String origin : List.of("*", "https://*.example.invalid", "http://example.invalid",
                "https://example.invalid/path", "https://user@example.invalid", "https://example.invalid?x=y",
                "https://example.invalid/", "https://example.invalid,")) {
            assertThrows(IllegalArgumentException.class, () -> ReleaseSettings.parseOrigins(origin, true));
        }
    }

    @Test
    void productionRejectsMissingWeakAndDevelopmentSigningSecrets() {
        for (String secret : List.of("", "short", "a".repeat(64),
                "cartwise-intelligence-docker-development-secret-change-me",
                "replace-with-a-long-random-signing-secret-0123456789abcdef")) {
            assertThrows(IllegalStateException.class, () ->
                    ReleaseSettings.validateProduction(secret, DB_URL, "test", DB_PASSWORD, UPLOADS, ""));
        }
    }

    @Test
    void productionRequiresExplicitDatabaseAndPersistentUploadSettings() {
        assertThrows(IllegalStateException.class, () ->
                ReleaseSettings.validateProduction(JWT, "", "test", DB_PASSWORD, UPLOADS, ""));
        assertThrows(IllegalStateException.class, () ->
                ReleaseSettings.validateProduction(JWT, DB_URL, "", DB_PASSWORD, UPLOADS, ""));
        assertThrows(IllegalStateException.class, () ->
                ReleaseSettings.validateProduction(JWT, DB_URL, "test", "cartwise", UPLOADS, ""));
        assertThrows(IllegalStateException.class, () ->
                ReleaseSettings.validateProduction(JWT, DB_URL, "test", JWT, UPLOADS, ""));
        assertThrows(IllegalStateException.class, () ->
                ReleaseSettings.validateProduction(JWT, DB_URL, "test", DB_PASSWORD, "uploads/wardrobe", ""));
        assertDoesNotThrow(() -> ReleaseSettings.validateProduction(JWT, DB_URL, "test", DB_PASSWORD,
                UPLOADS, "https://example.invalid"));
    }
}
