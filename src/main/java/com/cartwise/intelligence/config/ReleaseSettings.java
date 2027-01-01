package com.cartwise.intelligence.config;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;

final class ReleaseSettings {

    private ReleaseSettings() {}

    static List<String> parseOrigins(String csv, boolean production) {
        if (csv == null || csv.isBlank()) return List.of();
        return Arrays.stream(csv.split(",", -1)).map(String::strip).map(origin -> {
            try {
                URI uri = URI.create(origin);
                if (uri.getHost() == null || uri.getUserInfo() != null || uri.getRawQuery() != null
                        || uri.getRawFragment() != null || !uri.getRawPath().isEmpty()
                        || uri.getPort() > 65535 || uri.getPort() == 0
                        || !("https".equals(uri.getScheme()) || (!production && "http".equals(uri.getScheme())))) {
                    throw new IllegalArgumentException();
                }
                return origin;
            } catch (RuntimeException exception) {
                throw new IllegalArgumentException("CORS origins must be exact HTTP(S) origins without paths; production requires HTTPS.");
            }
        }).distinct().toList();
    }

    static void validateProduction(String jwtSecret, String dbUrl, String dbUser,
                                   String dbPassword, String uploadDir, String origins) {
        if (jwtSecret == null || jwtSecret.getBytes(StandardCharsets.UTF_8).length < 48
                || jwtSecret.chars().distinct().count() < 12 || obviousPlaceholder(jwtSecret)) {
            throw new IllegalStateException("Production JWT_SECRET must be a unique random secret of at least 48 bytes.");
        }
        if (dbUrl == null || !dbUrl.startsWith("jdbc:postgresql://") || dbUser == null || dbUser.isBlank()) {
            throw new IllegalStateException("Production requires an explicit PostgreSQL URL and username.");
        }
        if (dbPassword == null || dbPassword.length() < 24 || dbPassword.chars().distinct().count() < 10
                || obviousPlaceholder(dbPassword) || dbPassword.equals(jwtSecret)) {
            throw new IllegalStateException("Production DB_PASSWORD must be a separate randomly generated password of at least 24 characters.");
        }
        if (uploadDir == null || uploadDir.isBlank() || !Path.of(uploadDir).isAbsolute()) {
            throw new IllegalStateException("Production upload directory must use an absolute persistent path.");
        }
        parseOrigins(origins, true);
    }

    private static boolean obviousPlaceholder(String value) {
        String normalized = value.toLowerCase(Locale.ROOT);
        return normalized.contains("cartwise") || normalized.contains("development")
                || normalized.contains("replace-with") || normalized.contains("change-me")
                || normalized.contains("not-for-production");
    }
}
