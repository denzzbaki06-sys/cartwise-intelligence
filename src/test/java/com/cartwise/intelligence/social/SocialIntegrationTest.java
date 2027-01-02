package com.cartwise.intelligence.social;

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
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "app.social.enabled=true")
class SocialIntegrationTest {
    private static final String PASSWORD = "synthetic-social-password-123";
    private static final String BASE = "/api/social";
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();

    @LocalServerPort int port;
    @Autowired UserService users;
    @Autowired JdbcTemplate jdbc;

    @Test
    void profilesAreOptInHiddenByDefaultAndNeverExposeAccountMetadata() throws Exception {
        Person a = person(), b = person();
        try {
            assertEquals(401, send("GET", BASE + "/me/profile", null, null).statusCode());
            assertEquals(404, send("GET", BASE + "/me/profile", a.token, null).statusCode());
            assertEquals(200, save(a, "PRIVATE", false, "Private synthetic biography").statusCode());
            assertEquals(200, save(b, "PUBLIC", true, "Other public bio").statusCode());
            assertEquals(404, getProfile(b, a).statusCode());
            assertEquals(0L, jdbc.queryForObject("SELECT COUNT(*) FROM membership_assignments WHERE user_id = ?", Long.class, a.user.id()));

            assertEquals(200, save(a, "PRIVATE", true, "Private synthetic biography").statusCode());
            var view = getProfile(b, a);
            assertEquals(200, view.statusCode(), view.body());
            assertTrue(view.headers().firstValue("Cache-Control").orElse("").contains("no-store"));
            assertTrue(view.body().contains(a.handle));
            assertFalse(view.body().contains("Private synthetic biography"));
            assertFalse(view.body().contains(a.user.email()));
            assertFalse(view.body().contains("userId"));
            assertFalse(view.body().contains("Account-only-Synthetic"));
            assertFalse(view.body().contains("password"));
            assertEquals(400, send("POST", profile(a) + "/follow", a.token, null).statusCode());

            // Ownership comes from the authenticated subject, not a request field.
            String request = json(b.handle, "PUBLIC", true, "B updated");
            var forged = send("PUT", BASE + "/me/profile", b.token,
                    request.substring(0, request.length() - 1) + ",\"userId\":" + a.user.id() + "}");
            assertTrue(forged.statusCode() == 200 || forged.statusCode() == 400, forged.body());
            assertTrue(send("GET", BASE + "/me/profile", a.token, null).body().contains("Private synthetic biography"));
        } finally { clean(a, b); }
    }

    @Test
    void privateFollowRequiresOwnerApprovalAndRealCountsTrackAcceptedRelationships() throws Exception {
        Person a = person(), b = person(), c = person();
        try {
            assertEquals(200, save(a, "PRIVATE", true, "Private detail").statusCode());
            assertEquals(200, save(b, "PRIVATE", false, "Hidden requester bio").statusCode());
            assertEquals(200, save(c, "PUBLIC", true, "Public detail").statusCode());
            assertTrue(follow(b, a).body().contains("\"relationship\":\"PENDING\""));
            assertTrue(follow(b, a).body().contains("\"relationship\":\"PENDING\""));
            assertEquals(0, followers(a));
            assertEquals(0, following(b));
            assertFalse(getProfile(b, a).body().contains("Private detail"));
            var list = send("GET", BASE + "/me/follow-requests", a.token, null);
            assertEquals(200, list.statusCode());
            assertTrue(list.body().contains(b.handle));
            assertFalse(list.body().contains("Hidden requester bio"));
            assertEquals(404, send("POST", BASE + "/me/follow-requests/" + b.handle + "/accept", c.token, null).statusCode());
            assertEquals(204, send("POST", BASE + "/me/follow-requests/" + b.handle + "/accept", a.token, null).statusCode());
            assertEquals(204, send("POST", BASE + "/me/follow-requests/" + b.handle + "/accept", a.token, null).statusCode());
            assertEquals(1, followers(a));
            assertEquals(1, following(b));
            assertTrue(getProfile(b, a).body().contains("Private detail"));
            assertFalse(getProfile(a, b).body().contains("Hidden requester bio"));
            assertTrue(send("GET", BASE + "/me/followers", a.token, null).body().contains(b.handle));
            assertTrue(send("GET", BASE + "/me/following", b.token, null).body().contains(a.handle));
            assertFalse(send("GET", BASE + "/me/followers?userId=" + a.user.id(), c.token, null).body().contains(b.handle));
            assertEquals(404, send("DELETE", BASE + "/me/followers/" + b.handle, c.token, null).statusCode());
            assertEquals(204, send("DELETE", BASE + "/me/followers/" + b.handle, a.token, null).statusCode());
            assertFalse(getProfile(b, a).body().contains("Private detail"));
            assertEquals(0, followers(a));
            assertTrue(follow(b, a).body().contains("\"relationship\":\"PENDING\""));
            assertEquals(204, send("POST", BASE + "/me/follow-requests/" + b.handle + "/accept", a.token, null).statusCode());
            assertEquals(204, send("DELETE", profile(a) + "/follow", b.token, null).statusCode());
            assertEquals(0, followers(a));
            assertEquals(404, getProfile(a, b).statusCode());
            assertTrue(follow(b, a).body().contains("PENDING"));
            assertEquals(204, send("DELETE", BASE + "/me/follow-requests/" + b.handle, a.token, null).statusCode());
            assertEquals(0, followers(a));
            assertTrue(follow(b, c).body().contains("\"relationship\":\"FOLLOWING\""));
            assertEquals(1, followers(c));
        } finally { clean(a, b, c); }
    }

    @Test
    void blocksRemoveBothDirectionsAndPreventNewInteractionsEvenWithConcurrentFollow() throws Exception {
        Person a = person(), b = person();
        try {
            assertEquals(200, save(a, "PUBLIC", true, "A").statusCode());
            assertEquals(200, save(b, "PUBLIC", true, "B").statusCode());
            assertEquals(200, follow(a, b).statusCode());
            assertEquals(200, follow(b, a).statusCode());
            assertEquals(1, followers(a));
            assertEquals(1, followers(b));
            assertEquals(204, send("POST", profile(b) + "/block", a.token, null).statusCode());
            assertEquals(204, send("POST", profile(b) + "/block", a.token, null).statusCode());
            assertEquals(0, followers(a));
            assertEquals(0, followers(b));
            assertEquals(404, getProfile(a, b).statusCode());
            assertEquals(404, getProfile(b, a).statusCode());
            assertEquals(404, follow(b, a).statusCode());
            assertEquals(404, send("DELETE", profile(a) + "/block", b.token, null).statusCode());
            assertTrue(send("GET", BASE + "/me/blocks", a.token, null).body().contains(b.handle));
            assertEquals(204, send("DELETE", profile(b) + "/block", a.token, null).statusCode());
            assertEquals(0, followers(a));
            assertEquals(0, following(a));

            try (var pool = Executors.newFixedThreadPool(2)) {
                var follow = pool.submit(() -> follow(b, a));
                var block = pool.submit(() -> send("POST", profile(b) + "/block", a.token, null));
                int followStatus = follow.get(15, TimeUnit.SECONDS).statusCode();
                assertTrue(followStatus == 200 || followStatus == 404, "follow status " + followStatus);
                assertEquals(204, block.get(15, TimeUnit.SECONDS).statusCode());
            }
            assertEquals(0, followers(a));
            assertEquals(0, following(b));
            assertEquals(404, getProfile(b, a).statusCode());
        } finally { clean(a, b); }
    }

    @Test
    void stableNormalizedHandleAndDuplicateConflictDoNotOverwriteProfiles() throws Exception {
        Person a = person(), b = person();
        try {
            assertEquals(200, send("PUT", BASE + "/me/profile", a.token,
                    json(a.handle.toUpperCase(java.util.Locale.ROOT), "PRIVATE", false, "A")).statusCode());
            assertEquals(409, send("PUT", BASE + "/me/profile", b.token, json(a.handle, "PUBLIC", true, "B")).statusCode());
            assertEquals(404, send("GET", BASE + "/me/profile", b.token, null).statusCode());
            assertEquals(409, send("PUT", BASE + "/me/profile", a.token, json(b.handle, "PUBLIC", true, "Changed")).statusCode());
            assertEquals(400, send("PUT", BASE + "/me/profile", b.token, "{\"handle\":\"abc\",\"displayName\":\"Example\"}").statusCode());
            assertTrue(send("GET", BASE + "/me/profile", a.token, null).body().contains(a.handle));
        } finally { clean(a,b); }
    }

    private record Person(UserResponse user, String token, String handle) {}
    private Person person() {
        String id = UUID.randomUUID().toString().replace("-", "");
        var user = users.register(new RegisterRequest("Account-only-Synthetic", "Private",
                "social-" + id + "@example.invalid", PASSWORD));
        return new Person(user, users.login(new LoginRequest(user.email(), PASSWORD)).accessToken(), "s_" + id.substring(0, 18));
    }
    private String profile(Person person) { return BASE + "/profiles/" + person.handle; }
    private String json(String handle, String visibility, boolean discoverable, String bio) {
        return "{\"handle\":\"" + handle + "\",\"displayName\":\"Synthetic style\",\"bio\":\"" + bio
                + "\",\"visibility\":\"" + visibility + "\",\"discoverable\":" + discoverable + "}";
    }
    private HttpResponse<String> save(Person person, String v, boolean d, String bio) throws Exception {
        return send("PUT", BASE + "/me/profile", person.token, json(person.handle, v, d, bio));
    }
    private HttpResponse<String> follow(Person from, Person to) throws Exception {
        return send("POST", profile(to) + "/follow", from.token, null);
    }
    private HttpResponse<String> getProfile(Person from, Person to) throws Exception {
        return send("GET", profile(to), from.token, null);
    }
    private long followers(Person person) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM social_follows WHERE followed_id = ? AND status = 'ACCEPTED'", Long.class, person.user.id());
    }
    private long following(Person person) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM social_follows WHERE follower_id = ? AND status = 'ACCEPTED'", Long.class, person.user.id());
    }
    private HttpResponse<String> send(String method, String path, String token, String body) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path)).timeout(Duration.ofSeconds(10));
        if (token != null) request.header("Authorization", "Bearer " + token);
        if (body != null) request.header("Content-Type", "application/json");
        return http.send(request.method(method, body == null ? HttpRequest.BodyPublishers.noBody()
                : HttpRequest.BodyPublishers.ofString(body)).build(), HttpResponse.BodyHandlers.ofString());
    }
    private void clean(Person... people) {
        for (Person person : people) jdbc.update("DELETE FROM users WHERE id = ?", person.user.id());
    }
}
