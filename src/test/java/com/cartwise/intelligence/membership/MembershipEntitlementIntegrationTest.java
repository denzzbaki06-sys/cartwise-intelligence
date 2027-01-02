package com.cartwise.intelligence.membership;

import com.cartwise.intelligence.user.UserService;
import com.cartwise.intelligence.user.dto.AuthResponse;
import com.cartwise.intelligence.user.dto.LoginRequest;
import com.cartwise.intelligence.user.dto.RegisterRequest;
import com.cartwise.intelligence.user.dto.UserResponse;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.AccessDeniedException;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class MembershipEntitlementIntegrationTest {
    private static final String PASSWORD = "synthetic-membership-test-password-123";
    private static final String PATH = "/api/me/entitlements";
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();

    @LocalServerPort
    int port;

    @Autowired
    UserService users;

    @Autowired
    MembershipEntitlementService entitlements;

    @Autowired
    JdbcTemplate jdbc;

    @Test
    void authenticatedSubjectDeterminesPlanAndClientCannotSelfUpgradeOrReadOtherAccount() throws Exception {
        UserResponse first = register();
        UserResponse second = register();
        try {
            assign(second, MembershipPlan.BLACK);
            AuthResponse firstAuth = login(first);
            AuthResponse secondAuth = login(second);
            assertEquals(401, send("GET", PATH, null, null).statusCode());
            assertEquals(401, send("GET", PATH, firstAuth.refreshToken(), null).statusCode());
            var firstResult = send("GET", PATH + "?plan=BLACK&userId=" + second.id(), firstAuth.accessToken(), null);
            assertPlan(firstResult, MembershipPlan.ESSENTIAL);
            assertTrue(firstResult.headers().firstValue("Cache-Control").orElse("").contains("no-store"));
            assertFalse(firstResult.body().contains("\"feature\":\"LIVE_STREAM\""));
            assertFalse(firstResult.body().contains(second.email()));
            assertPlan(send("GET", PATH + "?userId=" + first.id(), secondAuth.accessToken(), null), MembershipPlan.BLACK);
            assertEquals(405, send("POST", PATH, firstAuth.accessToken(), "{\"plan\":\"BLACK\"}").statusCode());
            assertPlan(send("GET", PATH, firstAuth.accessToken(), null), MembershipPlan.ESSENTIAL);
            assertEquals(201, send("POST", "/api/wishlist", firstAuth.accessToken(),
                    "{\"name\":\"Private synthetic piece\",\"category\":\"TOP\",\"currency\":\"TRY\"}").statusCode());
            var otherWishlist = send("GET", "/api/wishlist?userId=" + first.id(), secondAuth.accessToken(), null);
            assertEquals(200, otherWishlist.statusCode());
            assertFalse(otherWishlist.body().contains("Private synthetic piece"));
            assertEquals(0L, jdbc.queryForObject("SELECT COUNT(*) FROM membership_assignments WHERE user_id = ?",
                    Long.class, first.id()));
        } finally {
            clean(first, second);
        }
    }

    @Test
    void databaseAssignmentsAndDowngradesTakeEffectForSameTokenAndLegacyWishlistWorks() throws Exception {
        UserResponse user = register();
        try {
            String token = login(user).accessToken();
            for (MembershipPlan plan : MembershipPlan.values()) {
                assign(user, plan);
                assertPlan(send("GET", PATH, token, null), plan);
                var policy = entitlements.getEntitlements(user.email());
                assertEquals(plan.activeWorldLimit(), policy.worldCountPolicy().limit());
                assertEquals(plan == MembershipPlan.BLACK, policy.worldCountPolicy().unlimitedCount());
                assertFalse(policy.worldCountPolicy().enforced());
                for (MembershipAction action : MembershipAction.values()) {
                    if (action == MembershipAction.WISHLIST_ADD_ITEM || action == MembershipAction.WISHLIST_READ_ITEMS) {
                        assertDoesNotThrow(() -> entitlements.requireAction(user.email(), action));
                    } else {
                        assertThrows(AccessDeniedException.class, () -> entitlements.requireAction(user.email(), action));
                    }
                }
                assertEquals(200, send("GET", "/api/wishlist", token, null).statusCode());
                assertEquals(201, send("POST", "/api/wishlist", token,
                        "{\"name\":\"Synthetic wishlist piece\",\"category\":\"TOP\",\"currency\":\"TRY\"}").statusCode());
            }
            // Same access token must observe a downgrade without reauthentication.
            jdbc.update("DELETE FROM membership_assignments WHERE user_id = ?", user.id());
            assertPlan(send("GET", PATH, token, null), MembershipPlan.ESSENTIAL);
            assertEquals(4L, jdbc.queryForObject("SELECT COUNT(*) FROM wishlist_items WHERE user_id = ?", Long.class, user.id()));
        } finally {
            clean(user);
        }
    }

    @Test
    void tierDoesNotGrantStaffPrivilegesAndStaffRoleDoesNotGrantPaidTier() throws Exception {
        UserResponse customer = register();
        UserResponse admin = register();
        try {
            assign(customer, MembershipPlan.BLACK);
            jdbc.update("UPDATE users SET role = 'ADMIN' WHERE id = ?", admin.id());
            String customerToken = login(customer).accessToken();
            String adminToken = login(admin).accessToken();
            assertPlan(send("GET", PATH, customerToken, null), MembershipPlan.BLACK);
            assertEquals(403, send("GET", "/api/admin/test", customerToken, null).statusCode());
            assertPlan(send("GET", PATH, adminToken, null), MembershipPlan.ESSENTIAL);
            assertEquals(200, send("GET", "/api/admin/test", adminToken, null).statusCode());
        } finally {
            clean(customer, admin);
        }
    }

    private UserResponse register() {
        return users.register(new RegisterRequest("Membership", "Test",
                "membership-" + UUID.randomUUID() + "@example.invalid", PASSWORD));
    }

    private AuthResponse login(UserResponse user) {
        return users.login(new LoginRequest(user.email(), PASSWORD));
    }

    private void assign(UserResponse user, MembershipPlan plan) {
        // Synthetic privileged DB fixture, not an application assignment endpoint.
        jdbc.update("INSERT INTO membership_assignments (user_id, plan) VALUES (?, ?) "
                + "ON CONFLICT (user_id) DO UPDATE SET plan = EXCLUDED.plan", user.id(), plan.name());
    }

    private void assertPlan(HttpResponse<String> response, MembershipPlan plan) {
        assertEquals(200, response.statusCode(), response.body());
        assertTrue(response.body().contains("\"plan\":\"" + plan.name() + "\""), response.body());
        assertTrue(response.body().contains("\"enforced\":false"), response.body());
        assertTrue(response.body().contains("\"unlimitedCount\":" + (plan == MembershipPlan.BLACK)), response.body());
        assertTrue(response.body().contains("\"limit\":" + plan.activeWorldLimit()), response.body());
        assertTrue(response.body().contains("\"planCatalog\":"), response.body());
        for (MembershipPlan tier : MembershipPlan.values()) {
            assertTrue(response.body().contains("\"tier\":\"" + tier.name() + "\""), response.body());
        }
    }

    private void clean(UserResponse... testUsers) {
        for (UserResponse user : testUsers) {
            jdbc.update("DELETE FROM users WHERE id = ?", user.id());
        }
    }

    private HttpResponse<String> send(String method, String path, String token, String body) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path)).timeout(Duration.ofSeconds(10));
        if (token != null) request.header("Authorization", "Bearer " + token);
        if (body != null) request.header("Content-Type", "application/json");
        // Deliberately untrusted; server must ignore this value.
        request.header("X-Membership-Plan", "BLACK");
        return http.send(request.method(method, body == null ? HttpRequest.BodyPublishers.noBody()
                : HttpRequest.BodyPublishers.ofString(body)).build(), HttpResponse.BodyHandlers.ofString());
    }
}
