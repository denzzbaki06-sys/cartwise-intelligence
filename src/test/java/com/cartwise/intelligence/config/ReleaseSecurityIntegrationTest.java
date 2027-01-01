package com.cartwise.intelligence.config;

import com.cartwise.intelligence.product.ProductRepository;
import com.cartwise.intelligence.user.UserService;
import com.cartwise.intelligence.user.dto.LoginRequest;
import com.cartwise.intelligence.user.dto.RegisterRequest;
import com.cartwise.intelligence.user.dto.UserResponse;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "app.cors.allowed-origins=http://localhost:5173")
class ReleaseSecurityIntegrationTest {
    private static final String PASSWORD = "synthetic-release-test-password-123";
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();

    @LocalServerPort
    int port;

    @Autowired
    UserService users;

    @Autowired
    ProductRepository products;

    @Autowired
    JdbcTemplate jdbc;

    @Test
    void sharedCatalogueReadForCustomersAndWriteOnlyForStaff() throws Exception {
        UserResponse customer = register();
        UserResponse manager = register();
        UserResponse admin = register();
        String name = "release-test-" + UUID.randomUUID();
        String updated = name + "-updated";
        String body = product(name);
        try {
            jdbc.update("UPDATE users SET role = 'STORE_MANAGER' WHERE id = ?", manager.id());
            jdbc.update("UPDATE users SET role = 'ADMIN' WHERE id = ?", admin.id());
            String customerToken = login(customer);
            String managerToken = login(manager);
            String adminToken = login(admin);

            assertEquals(401, send("GET", "/api/products", null, null).statusCode());
            assertEquals(200, send("GET", "/api/products", customerToken, null).statusCode());
            assertEquals(403, send("POST", "/api/products", customerToken, body).statusCode());
            assertEquals(201, send("POST", "/api/products", managerToken, body).statusCode());
            long id = products.findByNameContainingIgnoreCase(name).getFirst().getId();
            String path = "/api/products/" + id;
            assertEquals(200, send("GET", path, customerToken, null).statusCode());
            assertEquals(403, send("PUT", path, customerToken, product(updated)).statusCode());
            assertEquals(403, send("DELETE", path, customerToken, null).statusCode());
            assertEquals(200, send("PUT", path, adminToken, product(updated)).statusCode());
            assertEquals(updated, products.findById(id).orElseThrow().getName());

            // A stale staff token cannot bypass the role currently stored in the DB.
            jdbc.update("UPDATE users SET role = 'CUSTOMER' WHERE id = ?", manager.id());
            assertEquals(403, send("DELETE", path, managerToken, null).statusCode());
            assertEquals(204, send("DELETE", path, adminToken, null).statusCode());
            assertEquals(404, send("GET", path, customerToken, null).statusCode());
        } finally {
            jdbc.update("DELETE FROM products WHERE name IN (?, ?)", name, updated);
            for (UserResponse user : new UserResponse[]{customer, manager, admin}) {
                jdbc.update("DELETE FROM users WHERE id = ?", user.id());
            }
        }
    }

    @Test
    void healthAndCorsAreMinimalAndExact() throws Exception {
        for (String path : new String[]{"/api/health/live", "/api/health/ready"}) {
            var healthy = send("GET", path, null, null);
            assertEquals(200, healthy.statusCode());
            assertEquals("{\"status\":\"UP\"}", healthy.body());
            assertTrue(healthy.headers().firstValue("Cache-Control").orElse("").contains("no-store"));
        }
        var allowed = preflight("http://localhost:5173");
        assertEquals(200, allowed.statusCode());
        assertEquals("http://localhost:5173", allowed.headers().firstValue("Access-Control-Allow-Origin").orElse(""));
        assertFalse(allowed.headers().firstValue("Access-Control-Allow-Credentials").isPresent());
        var rejected = preflight("https://unknown.example.invalid");
        assertEquals(403, rejected.statusCode());
        assertTrue(rejected.headers().firstValue("Access-Control-Allow-Origin").isEmpty());
    }

    private HttpResponse<String> preflight(String origin) throws Exception {
        return http.send(HttpRequest.newBuilder(uri("/api/products")).timeout(Duration.ofSeconds(10))
                .header("Origin", origin).header("Access-Control-Request-Method", "GET")
                .header("Access-Control-Request-Headers", "authorization,content-type")
                .method("OPTIONS", HttpRequest.BodyPublishers.noBody()).build(),
                HttpResponse.BodyHandlers.ofString());
    }

    private HttpResponse<String> send(String method, String path, String token, String body) throws Exception {
        var request = HttpRequest.newBuilder(uri(path)).timeout(Duration.ofSeconds(10));
        if (token != null) request.header("Authorization", "Bearer " + token);
        if (body != null) request.header("Content-Type", "application/json");
        return http.send(request.method(method, body == null ? HttpRequest.BodyPublishers.noBody()
                : HttpRequest.BodyPublishers.ofString(body)).build(), HttpResponse.BodyHandlers.ofString());
    }

    private URI uri(String path) {
        return URI.create("http://localhost:" + port + path);
    }

    private UserResponse register() {
        return users.register(new RegisterRequest("Release", "Test",
                "release-" + UUID.randomUUID() + "@example.invalid", PASSWORD));
    }

    private String login(UserResponse user) {
        return users.login(new LoginRequest(user.email(), PASSWORD)).accessToken();
    }

    private String product(String name) {
        return "{\"name\":\"" + name + "\",\"category\":\"TOP\",\"currentPrice\":10,\"currency\":\"TRY\"}";
    }
}
