package com.cartwise.intelligence.billing;

import com.cartwise.intelligence.membership.MembershipEntitlementService;
import com.cartwise.intelligence.membership.MembershipPlan;
import com.cartwise.intelligence.user.UserService;
import com.cartwise.intelligence.user.dto.RegisterRequest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;

@SpringBootTest
class SandboxIsolationIntegrationTest {
    @Autowired
    UserService users;

    @Autowired
    MembershipEntitlementService entitlements;

    @Autowired
    JdbcTemplate jdbc;

    @Test
    void syntheticPaidStateNeverGrantsApplicationMembership() {
        var user = users.register(new RegisterRequest("Sandbox", "Test",
                "sandbox-" + UUID.randomUUID() + "@example.invalid", "synthetic-sandbox-password-123"));
        try {
            Instant now = Instant.parse("2027-01-02T00:00:00Z");
            String subscription = "sandbox-" + UUID.randomUUID();
            var sandbox = new SandboxPaymentAdapter(Clock.fixed(now, ZoneOffset.UTC), new byte[32]);
            sandbox.register(user.id(), subscription);
            var event = new SubscriptionLifecycle.Event("test-" + UUID.randomUUID(), user.id(), subscription, 1,
                    SubscriptionLifecycle.Kind.ACTIVATE, MembershipPlan.BLACK, now.plusSeconds(86400), now);
            sandbox.accept(event, sandbox.sign(event));

            assertEquals(MembershipPlan.BLACK, sandbox.state(user.id()).effectivePlan(now));
            assertEquals(MembershipPlan.ESSENTIAL, entitlements.getEntitlements(user.email()).plan());
            assertEquals(0L, jdbc.queryForObject("SELECT COUNT(*) FROM membership_assignments WHERE user_id = ?",
                    Long.class, user.id()));
            assertEquals("CUSTOMER", jdbc.queryForObject("SELECT role FROM users WHERE id = ?", String.class, user.id()));
        } finally {
            jdbc.update("DELETE FROM users WHERE id = ?", user.id());
        }
    }
}
