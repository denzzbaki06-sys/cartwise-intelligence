package com.cartwise.intelligence.security;

import com.cartwise.intelligence.exception.InvalidCredentialsException;
import com.cartwise.intelligence.user.UserService;
import com.cartwise.intelligence.user.dto.AuthResponse;
import com.cartwise.intelligence.user.dto.LoginRequest;
import com.cartwise.intelligence.user.dto.RegisterRequest;
import com.cartwise.intelligence.user.dto.UserResponse;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
class SessionLifecycleIntegrationTest {

    private static final String TEST_PASSWORD = "synthetic-test-password-123";

    @Autowired
    private UserService userService;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void rapidLoginsAndRotationIssueDistinctTokensAndRejectReplays() {
        UserResponse user = register();
        try {
            AuthResponse first = login(user);
            AuthResponse second = login(user);
            assertNotEquals(first.refreshToken(), second.refreshToken());
            assertNotEquals(first.accessToken(), second.accessToken());
            assertTrue(jwtService.isAccessToken(first.accessToken()));
            assertFalse(jwtService.isAccessToken(first.refreshToken()));

            AuthResponse rotated = userService.refreshToken(first.refreshToken());
            assertNotEquals(first.refreshToken(), rotated.refreshToken());
            assertTrue(jwtService.isRefreshToken(rotated.refreshToken()));
            assertThrows(InvalidCredentialsException.class,
                    () -> userService.refreshToken(first.refreshToken()));
            userService.logout(rotated.refreshToken());
            assertThrows(InvalidCredentialsException.class,
                    () -> userService.refreshToken(rotated.refreshToken()));
            // Logging out one session must not revoke the user's other session.
            assertDoesNotThrow(() -> userService.refreshToken(second.refreshToken()));
        } finally {
            cleanUp(user);
        }
    }

    @Test
    void concurrentRefreshAttemptsAllowExactlyOneRotation() throws Exception {
        UserResponse user = register();
        try {
            String refresh = login(user).refreshToken();
            CountDownLatch start = new CountDownLatch(1);
            try (var executor = Executors.newFixedThreadPool(2)) {
                var first = executor.submit(() -> attemptRefresh(start, refresh));
                var second = executor.submit(() -> attemptRefresh(start, refresh));
                start.countDown();
                int successes = (first.get(20, TimeUnit.SECONDS) ? 1 : 0)
                        + (second.get(20, TimeUnit.SECONDS) ? 1 : 0);
                assertEquals(1, successes);
            }
        } finally {
            cleanUp(user);
        }
    }

    private boolean attemptRefresh(CountDownLatch start, String refresh) throws InterruptedException {
        if (!start.await(5, TimeUnit.SECONDS)) throw new IllegalStateException("Test start timed out");
        try {
            userService.refreshToken(refresh);
            return true;
        } catch (InvalidCredentialsException expected) {
            return false;
        }
    }

    private UserResponse register() {
        return userService.register(new RegisterRequest("Session", "Test",
                "session-" + UUID.randomUUID() + "@example.invalid", TEST_PASSWORD));
    }

    private AuthResponse login(UserResponse user) {
        return userService.login(new LoginRequest(user.email(), TEST_PASSWORD));
    }

    private void cleanUp(UserResponse user) {
        jdbcTemplate.update("DELETE FROM refresh_tokens WHERE user_id = ?", user.id());
        jdbcTemplate.update("DELETE FROM users WHERE id = ?", user.id());
    }
}
