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
    @Autowired SocialService social;

    @Test
    void profilesAreOptInHiddenByDefaultAndNeverExposeAccountMetadata() throws Exception {
        Person a = person(), b = person();
        try {
            assertEquals(401, send("GET", BASE + "/availability", null, null).statusCode());
            var availability = send("GET", BASE + "/availability", a.token, null);
            assertEquals(200, availability.statusCode());
            assertTrue(availability.body().contains("\"preview\":\"SOCIAL_V1\""));
            assertTrue(availability.headers().firstValue("Cache-Control").orElse("").contains("no-store"));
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
            String changed = json(b.handle, "PUBLIC", true, "Blocked member private bio")
                    .replace("Synthetic style", "Changed blocked member display");
            assertEquals(200, send("PUT", BASE + "/me/profile", b.token, changed).statusCode());
            for (String endpoint : new String[]{"/me/blocks", "/me/blocks/page"}) {
                var blocked = send("GET", BASE + endpoint, a.token, null);
                assertEquals(200, blocked.statusCode());
                assertTrue(blocked.body().contains(b.handle));
                assertFalse(blocked.body().contains("Changed blocked member display"));
                assertFalse(blocked.body().contains("Blocked member private bio"));
                assertFalse(blocked.body().contains("Synthetic style"));
            }
            assertEquals(404, getProfile(a,b).statusCode());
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

    @Test
    void muteRemainsOwnerOnlyDoesNotUnfollowAndCanBeRemovedAfterBlock() throws Exception {
        Person a = person(), b = person(), c = person();
        try {
            for (Person person : new Person[]{a,b,c}) assertEquals(200, save(person, "PUBLIC", true, "Synthetic bio").statusCode());
            assertEquals(200, follow(a,b).statusCode());
            assertEquals(401, send("POST", profile(b) + "/mute", null, null).statusCode());
            assertEquals(400, send("POST", profile(a) + "/mute", a.token, null).statusCode());
            assertEquals(204, send("POST", profile(b) + "/mute", a.token, null).statusCode());
            assertEquals(204, send("POST", profile(b) + "/mute", a.token, null).statusCode());
            assertEquals(1, actionUsed(a,"MUTE"));
            assertEquals(1, followers(b));
            assertTrue(send("GET", BASE + "/me/mutes", a.token, null).body().contains(b.handle));
            assertFalse(send("GET", BASE + "/me/mutes?userId=" + a.user.id(), c.token, null).body().contains(b.handle));
            assertFalse(getProfile(b,a).body().toLowerCase(java.util.Locale.ROOT).contains("mute"));
            assertEquals(204, send("POST", profile(a) + "/block", b.token, null).statusCode());
            var hiddenMute = send("GET", BASE + "/me/mutes", a.token, null);
            assertTrue(hiddenMute.body().contains(b.handle));
            assertFalse(hiddenMute.body().contains("Synthetic style"));
            assertEquals(204, send("DELETE", profile(b) + "/mute", a.token, null).statusCode());
            assertFalse(send("GET", BASE + "/me/mutes", a.token, null).body().contains(b.handle));
            assertEquals(404, send("POST", profile(b) + "/mute", a.token, null).statusCode());
        } finally { clean(a,b,c); }
    }

    @Test
    void reportsArePrivateDeduplicatedAndOnlyCurrentAdminsCanTriage() throws Exception {
        Person a = person(), b = person(), staff = person(), admin = person();
        try {
            assertEquals(200, save(a, "PUBLIC", true, "Reporter").statusCode());
            assertEquals(200, save(b, "PRIVATE", false, "Secret Target Bio").statusCode());
            String report = "{\"reason\":\"SPAM\"}";
            String target = profile(b) + "/report";
            String queue = "/api/admin/social/reports";
            assertEquals(401, send("POST", target, null, report).statusCode());
            assertEquals(404, send("POST", target, a.token, report).statusCode());
            assertEquals(400, send("POST", profile(a) + "/report", a.token, report).statusCode());
            assertEquals(200, save(b, "PRIVATE", true, "Secret Target Bio").statusCode());
            assertEquals(400, send("POST", target, a.token, "{}").statusCode());
            // Reporting after your own block remains possible without reopening contact.
            assertEquals(204, send("POST", profile(b) + "/block", a.token, null).statusCode());
            assertEquals(204, send("POST", target, a.token, report).statusCode());
            assertEquals(204, send("POST", target, a.token, "{\"reason\":\"HARASSMENT\"}").statusCode());
            assertEquals(1, actionUsed(a,"REPORT"));
            Long id = jdbc.queryForObject("SELECT id FROM social_reports WHERE reporter_id = ? AND target_id = ? AND status = 'OPEN'",
                    Long.class, a.user.id(), b.user.id());
            assertNotNull(id);
            assertEquals("SPAM", jdbc.queryForObject("SELECT reason FROM social_reports WHERE id = ?", String.class, id));
            assertEquals(403, send("GET", queue, a.token, null).statusCode());
            // Service-level authorization is independent of the HTTP role matcher.
            assertThrows(org.springframework.security.access.AccessDeniedException.class,
                    () -> social.reportQueue(a.user.email(), null, 1));
            assertThrows(org.springframework.security.access.AccessDeniedException.class,
                    () -> social.reviewReport(a.user.email(), id,
                            new SocialSafetyModels.ReviewRequest(SocialSafetyPolicy.ReviewDecision.REVIEWED)));
            jdbc.update("UPDATE users SET role = 'STORE_MANAGER' WHERE id = ?", staff.user.id());
            String staffToken = users.login(new LoginRequest(staff.user.email(), PASSWORD)).accessToken();
            assertEquals(403, send("GET", queue, staffToken, null).statusCode());
            assertEquals(403, send("POST", queue + "/" + id + "/review", staffToken, "{\"decision\":\"REVIEWED\"}").statusCode());
            jdbc.update("UPDATE users SET role = 'ADMIN' WHERE id = ?", admin.user.id());
            String adminToken = users.login(new LoginRequest(admin.user.email(), PASSWORD)).accessToken();
            var listing = send("GET", queue + "?after=" + (id - 1) + "&limit=1", adminToken, null);
            assertEquals(200, listing.statusCode(), listing.body());
            assertTrue(listing.body().contains(b.handle));
            assertTrue(listing.body().contains("SPAM"));
            assertFalse(listing.body().contains(a.handle));
            assertFalse(listing.body().contains(a.user.email()));
            assertFalse(listing.body().contains("Secret Target Bio"));
            assertFalse(listing.body().contains("reporterId"));
            assertEquals(400, send("POST", queue + "/" + id + "/review", adminToken, "{\"decision\":\"BANNED\"}").statusCode());
            assertEquals(204, send("POST", queue + "/" + id + "/review", adminToken, "{\"decision\":\"REVIEWED\"}").statusCode());
            assertEquals("REVIEWED", jdbc.queryForObject("SELECT status FROM social_reports WHERE id = ?", String.class, id));
            assertEquals(admin.user.id(), jdbc.queryForObject("SELECT reviewed_by FROM social_reports WHERE id = ?", Long.class, id));
            assertEquals(404, send("POST", queue + "/" + id + "/review", adminToken, "{\"decision\":\"DISMISSED\"}").statusCode());
            assertFalse(send("GET", queue + "?after=" + (id - 1), adminToken, null).body().contains(b.handle));
            assertEquals("CUSTOMER", jdbc.queryForObject("SELECT role FROM users WHERE id = ?", String.class, b.user.id()));
            jdbc.update("UPDATE users SET role = 'CUSTOMER' WHERE id = ?", admin.user.id());
            assertEquals(403, send("GET", queue, adminToken, null).statusCode());
        } finally { clean(a,b,staff,admin); }
    }

    @Test
    void durableLimitsSerializeConcurrentFollowsAndDoNotPreventSafetyActions() throws Exception {
        Person a = person(), b = person(), c = person();
        try {
            for (Person person : new Person[]{a,b,c}) assertEquals(200, save(person, "PUBLIC", true, "Original bio").statusCode());
            seedLimit(a, "FOLLOW", 29);
            int first, second;
            try (var pool = Executors.newFixedThreadPool(2)) {
                var one = pool.submit(() -> follow(a,b));
                var two = pool.submit(() -> follow(a,c));
                first = one.get(15, TimeUnit.SECONDS).statusCode();
                second = two.get(15, TimeUnit.SECONDS).statusCode();
            }
            assertTrue((first == 200 && second == 429) || (first == 429 && second == 200),
                    "Concurrent outcomes: " + first + ", " + second);
            assertEquals(30, actionUsed(a,"FOLLOW"));
            assertEquals(1, following(a));
            Person accepted = first == 200 ? b : c;
            Person rejected = first == 200 ? c : b;
            // An existing follow retry is free; safety actions cannot be blocked by a limit.
            assertEquals(200, follow(a,accepted).statusCode());
            assertEquals(204, send("POST", profile(accepted) + "/block", a.token, null).statusCode());
            assertEquals(429, follow(a,rejected).statusCode());
            jdbc.update("UPDATE social_action_limits SET window_start = window_start - interval '1 hour' WHERE user_id = ? AND action = 'FOLLOW'", a.user.id());
            assertEquals(200, follow(a,rejected).statusCode());
            assertEquals(1, actionUsed(a,"FOLLOW"));

            seedLimit(a,"PROFILE_EDIT",20);
            assertEquals(429, save(a,"PUBLIC",true,"Rejected edit").statusCode());
            assertTrue(send("GET", BASE + "/me/profile", a.token, null).body().contains("Original bio"));
            seedLimit(a,"REPORT",10);
            assertEquals(429, send("POST", profile(rejected) + "/report", a.token, "{\"reason\":\"SPAM\"}").statusCode());
            assertEquals(0L, jdbc.queryForObject("SELECT COUNT(*) FROM social_reports WHERE reporter_id = ?", Long.class, a.user.id()));
            seedLimit(a,"MUTE",50);
            assertEquals(429, send("POST", profile(rejected) + "/mute", a.token, null).statusCode());
            assertEquals(204, send("POST", profile(rejected) + "/block", a.token, null).statusCode());
        } finally { clean(a,b,c); }
    }

    @Test
    void cursorPagesAreStableAndScopedToCallerWhileOldListContractRemains() throws Exception {
        Person a = person(), b = person(), c = person(), d = person();
        try {
            for (Person person : new Person[]{a,b,c,d}) assertEquals(200, save(person, "PUBLIC", true, "Synthetic").statusCode());
            for (Person person : new Person[]{b,c,d}) assertEquals(200, follow(person,a).statusCode());
            var ordered = java.util.stream.Stream.of(b.handle,c.handle,d.handle).sorted().toList();
            String path = BASE + "/me/followers/page";
            var first = send("GET", path + "?limit=2", a.token, null);
            assertEquals(200, first.statusCode(), first.body());
            assertTrue(first.body().contains(ordered.get(0)));
            assertTrue(first.body().contains("\"nextAfter\":\"" + ordered.get(1) + "\""));
            assertFalse(first.body().contains(ordered.get(2)));
            var second = send("GET", path + "?limit=2&after=" + ordered.get(1), a.token, null);
            assertEquals(200, second.statusCode(), second.body());
            assertTrue(second.body().contains(ordered.get(2)));
            assertFalse(second.body().contains(ordered.get(0)));
            assertFalse(second.body().contains(ordered.get(1)));
            assertFalse(send("GET", path + "?limit=2&userId=" + a.user.id(), b.token, null).body().contains(ordered.get(2)));
            assertEquals(400, send("GET", path + "?limit=101", a.token, null).statusCode());
            assertEquals(400, send("GET", path + "?after=!!", a.token, null).statusCode());
            var legacy = send("GET", BASE + "/me/followers", a.token, null);
            assertTrue(legacy.body().startsWith("["));
            for (String handle : ordered) assertTrue(legacy.body().contains(handle));
        } finally { clean(a,b,c,d); }
    }

    private int actionUsed(Person person, String action) {
        return jdbc.queryForObject("SELECT used FROM social_action_limits WHERE user_id = ? AND action = ?", Integer.class, person.user.id(), action);
    }

    private void seedLimit(Person person, String action, int used) {
        jdbc.update("""
                INSERT INTO social_action_limits(user_id, action, window_start, used)
                VALUES (?, ?, date_trunc('hour', statement_timestamp(), 'UTC'), ?)
                ON CONFLICT (user_id, action) DO UPDATE SET used = EXCLUDED.used, window_start = EXCLUDED.window_start
                """, person.user.id(), action, used);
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
