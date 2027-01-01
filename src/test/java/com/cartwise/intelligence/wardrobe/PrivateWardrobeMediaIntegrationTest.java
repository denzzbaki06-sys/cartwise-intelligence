package com.cartwise.intelligence.wardrobe;

import com.cartwise.intelligence.product.ProductCategory;
import com.cartwise.intelligence.user.UserService;
import com.cartwise.intelligence.user.dto.AuthResponse;
import com.cartwise.intelligence.user.dto.LoginRequest;
import com.cartwise.intelligence.user.dto.RegisterRequest;
import com.cartwise.intelligence.user.dto.UserResponse;
import com.cartwise.intelligence.wardrobe.dto.WardrobeItemRequest;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.Comparator;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class PrivateWardrobeMediaIntegrationTest {

    private static final String PASSWORD = "synthetic-image-test-password-123";
    private static final Path TEST_UPLOADS = temporaryUploads();
    private static final HttpClient HTTP = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();

    @LocalServerPort
    private int port;

    @Autowired
    private UserService userService;

    @Autowired
    private WardrobeService wardrobeService;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @DynamicPropertySource
    static void configureStorage(DynamicPropertyRegistry registry) {
        registry.add("app.upload.wardrobe-dir", TEST_UPLOADS::toString);
    }

    @Test
    void mediaRequiresAuthenticationAndOwnershipOnBothRoutes() throws Exception {
        UserResponse owner = register();
        UserResponse other = register();
        try {
            var item = wardrobeService.create(owner.email(), itemRequest(null));
            byte[] png = WardrobeImageStorageServiceTest.pngBytes();
            var uploaded = wardrobeService.uploadImage(owner.email(), item.id(),
                    new MockMultipartFile("file", "piece.png", "image/png", png));
            String legacyPath = uploaded.imageUrl();
            String filename = legacyPath.substring("/uploads/wardrobe/".length());
            String apiPath = "/api/wardrobe/images/" + filename;
            String ownerToken = login(owner).accessToken();
            String otherToken = login(other).accessToken();

            for (String path : new String[]{legacyPath, apiPath}) {
                assertEquals(401, get(path, null).statusCode());
                assertEquals(404, get(path, otherToken).statusCode());
                var response = get(path, ownerToken);
                assertEquals(200, response.statusCode());
                assertArrayEquals(png, response.body());
                assertEquals("image/png", response.headers().firstValue("Content-Type").orElse(""));
                assertTrue(response.headers().firstValue("Cache-Control").orElse("").contains("no-store"));
                assertEquals("nosniff", response.headers().firstValue("X-Content-Type-Options").orElse(""));
            }

            assertEquals(404, get("/api/wardrobe/images/missing.png", ownerToken).statusCode());
            assertEquals(404, get("/api/wardrobe/images/" + UUID.randomUUID() + ".png", ownerToken).statusCode());

            var rejected = assertThrows(ImageUploadException.class,
                    () -> wardrobeService.create(other.email(), itemRequest(legacyPath)));
            assertEquals(HttpStatus.BAD_REQUEST, rejected.getStatus());
            // Simulate an ambiguous legacy database reference from before validation.
            var legacyItem = wardrobeService.create(other.email(), itemRequest(null));
            jdbcTemplate.update("UPDATE wardrobe_items SET image_url = ? WHERE id = ?", legacyPath, legacyItem.id());
            assertEquals(404, get(apiPath, ownerToken).statusCode());
            assertEquals(404, get(apiPath, otherToken).statusCode());

            // Replacing the original photograph must not transfer ownership of
            // the old file to the account holding the conflicting reference.
            var replacement = wardrobeService.uploadImage(owner.email(), item.id(),
                    new MockMultipartFile("file", "replacement.png", "image/png", png));
            assertNotEquals(legacyPath, replacement.imageUrl());
            assertEquals(404, get(legacyPath, otherToken).statusCode());
            assertEquals(404, get(legacyPath, ownerToken).statusCode());
            assertEquals(200, get(replacement.imageUrl(), ownerToken).statusCode());

            var external = wardrobeService.create(owner.email(), itemRequest("https://example.invalid/photo.png"));
            assertEquals("https://example.invalid/photo.png", external.imageUrl());
        } finally {
            cleanUp(other);
            cleanUp(owner);
        }
    }

    @Test
    void onlyAdminCanAccessAdminRoutes() throws Exception {
        UserResponse customer = register();
        UserResponse admin = register();
        UserResponse manager = register();
        try {
            jdbcTemplate.update("UPDATE users SET role = ? WHERE id = ?", "ADMIN", admin.id());
            jdbcTemplate.update("UPDATE users SET role = ? WHERE id = ?", "STORE_MANAGER", manager.id());
            assertEquals(401, get("/api/admin/test", null).statusCode());
            assertEquals(403, get("/api/admin/test", login(customer).accessToken()).statusCode());
            assertEquals(403, get("/api/admin/test", login(manager).accessToken()).statusCode());
            assertEquals(200, get("/api/admin/test", login(admin).accessToken()).statusCode());
            assertEquals(200, get("/api/users/me", login(customer).accessToken()).statusCode());
        } finally {
            cleanUp(manager);
            cleanUp(admin);
            cleanUp(customer);
        }
    }

    private WardrobeItemRequest itemRequest(String imageUrl) {
        return new WardrobeItemRequest("Synthetic test garment", "Test",
                ProductCategory.TOP, "Black", "M", Season.SUMMER,
                null, null, null, imageUrl);
    }

    private HttpResponse<byte[]> get(String path, String accessToken) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                .timeout(Duration.ofSeconds(10)).GET();
        if (accessToken != null) request.header("Authorization", "Bearer " + accessToken);
        return HTTP.send(request.build(), HttpResponse.BodyHandlers.ofByteArray());
    }

    private UserResponse register() {
        return userService.register(new RegisterRequest("Media", "Test",
                "media-" + UUID.randomUUID() + "@example.invalid", PASSWORD));
    }

    private AuthResponse login(UserResponse user) {
        return userService.login(new LoginRequest(user.email(), PASSWORD));
    }

    private void cleanUp(UserResponse user) {
        jdbcTemplate.update("DELETE FROM users WHERE id = ?", user.id());
    }

    private static Path temporaryUploads() {
        try {
            return Files.createTempDirectory("cartwise-private-media-test-");
        } catch (IOException exception) {
            throw new IllegalStateException("Could not create test image directory", exception);
        }
    }

    @AfterAll
    static void removeTestFiles() throws IOException {
        try (var paths = Files.walk(TEST_UPLOADS)) {
            for (Path path : paths.sorted(Comparator.reverseOrder()).toList()) Files.deleteIfExists(path);
        }
    }
}
