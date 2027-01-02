package com.cartwise.intelligence.billing;

import com.cartwise.intelligence.membership.MembershipPlan;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Set;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import static com.cartwise.intelligence.billing.SubscriptionLifecycle.Kind.*;
import com.cartwise.intelligence.billing.SubscriptionLifecycle.Status;
import static com.cartwise.intelligence.membership.MembershipPlan.*;
import static org.junit.jupiter.api.Assertions.*;

class SubscriptionLifecycleTest {
    private static final Instant START = Instant.parse("2027-01-01T00:00:00Z");
    private static final Instant END = START.plusSeconds(30 * 86400L);
    private static final Instant NEXT_END = END.plusSeconds(30 * 86400L);

    private final SandboxPaymentAdapter adapter = new SandboxPaymentAdapter(
            Clock.fixed(NEXT_END.plusSeconds(86400), ZoneOffset.UTC), new byte[32]);

    SubscriptionLifecycleTest() {
        adapter.register(1, "subscription-one");
        adapter.register(2, "subscription-two");
    }

    @Test
    void activationUpgradeDowngradeAndExpiryDoNotInventAdditionalTerm() {
        assertEquals(ESSENTIAL, adapter.state(1).effectivePlan(START));
        apply(paid("activation", 1, ACTIVATE, PLUS, END, START));
        assertEquals(PLUS, adapter.state(1).effectivePlan(START));
        apply(paid("upgrade", 2, CHANGE_PLAN, BLACK, END, START.plusSeconds(10)));
        assertEquals(BLACK, adapter.state(1).effectivePlan(START.plusSeconds(10)));
        apply(paid("downgrade", 3, CHANGE_PLAN, ELITE, END, START.plusSeconds(20)));
        assertEquals(ELITE, adapter.state(1).effectivePlan(END.minusSeconds(1)));
        assertEquals(ESSENTIAL, adapter.state(1).effectivePlan(END));
        apply(simple("expiry", 4, EXPIRE, END));
        assertEquals(Status.EXPIRED, adapter.state(1).status());
        assertEquals(ESSENTIAL, adapter.state(2).effectivePlan(END));
    }

    @Test
    void cancellationExpiryAndResumePreserveAlreadyPaidTerm() {
        apply(paid("activation", 1, ACTIVATE, ELITE, END, START));
        apply(simple("cancel", 2, SCHEDULE_CANCEL, START.plusSeconds(1)));
        assertEquals(Status.CANCEL_AT_PERIOD_END, adapter.state(1).status());
        assertEquals(ELITE, adapter.state(1).effectivePlan(END.minusSeconds(1)));
        assertEquals(ESSENTIAL, adapter.state(1).effectivePlan(END));
        assertThrows(IllegalStateException.class, () -> apply(paid("invalid-renew", 3, RENEW, ELITE, NEXT_END, START.plusSeconds(2))));
        apply(simple("failed", 3, PAYMENT_FAILED, START.plusSeconds(2)));
        assertEquals(Status.CANCEL_AT_PERIOD_END, adapter.state(1).status());
        apply(simple("resume", 4, RESUME, START.plusSeconds(3)));
        assertEquals(Status.ACTIVE, adapter.state(1).status());
        apply(paid("renew", 5, RENEW, ELITE, NEXT_END, START.plusSeconds(4)));
        assertEquals(ELITE, adapter.state(1).effectivePlan(END));
        assertEquals(ESSENTIAL, adapter.state(1).effectivePlan(NEXT_END));
    }

    @Test
    void failedPaymentDoesNotGrantTimeAndVerifiedRenewalRecoveryIsExplicit() {
        apply(paid("activation", 1, ACTIVATE, PLUS, END, START));
        apply(simple("failed", 2, PAYMENT_FAILED, START.plusSeconds(4)));
        assertEquals(Status.PAST_DUE, adapter.state(1).status());
        assertEquals(PLUS, adapter.state(1).effectivePlan(END.minusSeconds(1)));
        assertEquals(ESSENTIAL, adapter.state(1).effectivePlan(END));
        assertThrows(IllegalStateException.class, () -> apply(paid("short-term", 3, RENEW, PLUS, END, START.plusSeconds(5))));
        apply(paid("payment-recovered", 3, RENEW, PLUS, NEXT_END, END.plusSeconds(1)));
        assertEquals(Status.ACTIVE, adapter.state(1).status());
        assertEquals(PLUS, adapter.state(1).effectivePlan(END.plusSeconds(1)));
    }

    @Test
    void fullSandboxRefundRevokesCurrentTierImmediately() {
        apply(paid("activation", 1, ACTIVATE, BLACK, END, START));
        Instant refund = START.plusSeconds(500);
        apply(simple("refund", 2, REFUND, refund));
        assertEquals(Status.REFUNDED, adapter.state(1).status());
        assertEquals(ESSENTIAL, adapter.state(1).effectivePlan(refund));
        assertThrows(IllegalStateException.class, () -> apply(paid("old-renewal", 3, RENEW, BLACK, NEXT_END, refund.plusSeconds(1))));
    }

    @Test
    void tamperingWrongAccountUnknownSignatureAndDuplicateConflictFailClosed() {
        var event = paid("activation", 1, ACTIVATE, PLUS, END, START);
        var spoofed = paid("activation", 1, ACTIVATE, BLACK, END, START);
        assertThrows(SecurityException.class, () -> adapter.accept(spoofed, adapter.sign(event)));
        assertThrows(SecurityException.class, () -> adapter.accept(event, "invalid"));
        var wrong = new SubscriptionLifecycle.Event("wrong-account", 2, "subscription-one", 1, ACTIVATE, BLACK, END, START);
        assertThrows(SecurityException.class, () -> adapter.accept(wrong, adapter.sign(wrong)));
        assertEquals(ESSENTIAL, adapter.state(1).effectivePlan(START));
        assertEquals(ESSENTIAL, adapter.state(2).effectivePlan(START));
        assertEquals(SandboxPaymentAdapter.Result.APPLIED, apply(event));
        assertEquals(SandboxPaymentAdapter.Result.DUPLICATE, apply(event));
        assertThrows(IllegalStateException.class, () -> apply(spoofed));
        assertEquals(PLUS, adapter.state(1).effectivePlan(START));
    }

    @Test
    void verifiedReplayAfterLaterTierChangeDoesNotRestoreTheOldTier() {
        var original = paid("activation", 1, ACTIVATE, PLUS, END, START);
        apply(original);
        apply(paid("upgrade", 2, CHANGE_PLAN, BLACK, END, START.plusSeconds(1)));
        assertEquals(SandboxPaymentAdapter.Result.DUPLICATE, apply(original));
        assertEquals(BLACK, adapter.state(1).effectivePlan(START.plusSeconds(1)));
        assertEquals(2L, adapter.state(1).revision());
        assertThrows(IllegalStateException.class, () -> adapter.register(2, "subscription-one"));
        assertThrows(IllegalStateException.class, () -> adapter.register(3, "subscription-one"));
        assertThrows(IllegalStateException.class, () -> adapter.register(1, "new-subscription"));
    }

    @Test
    void gapsStaleEventsAndTimeReversalAreRejectedWithoutRecordingFailedEvents() {
        apply(paid("activation", 1, ACTIVATE, PLUS, END, START));
        var later = simple("later", 3, SCHEDULE_CANCEL, START.plusSeconds(2));
        assertThrows(IllegalStateException.class, () -> apply(later));
        apply(simple("failed", 2, PAYMENT_FAILED, START.plusSeconds(1)));
        assertEquals(SandboxPaymentAdapter.Result.APPLIED, apply(later));
        assertThrows(IllegalStateException.class, () -> apply(simple("stale", 2, RESUME, START.plusSeconds(3))));
        assertThrows(IllegalStateException.class, () -> apply(simple("old-time", 4, RESUME, START)));
        assertThrows(IllegalArgumentException.class, () -> apply(simple("future", 4, EXPIRE, NEXT_END.plusSeconds(90000))));
        assertEquals(3L, adapter.state(1).revision());
    }

    @Test
    void concurrentReplayAppliesExactlyOnce() throws Exception {
        var event = paid("same-event", 1, ACTIVATE, PLUS, END, START);
        String signature = adapter.sign(event);
        try (var pool = Executors.newFixedThreadPool(2)) {
            var first = pool.submit(() -> adapter.accept(event, signature));
            var second = pool.submit(() -> adapter.accept(event, signature));
            assertEquals(Set.of(SandboxPaymentAdapter.Result.APPLIED, SandboxPaymentAdapter.Result.DUPLICATE),
                    Set.of(first.get(5, TimeUnit.SECONDS), second.get(5, TimeUnit.SECONDS)));
        }
        assertEquals(1L, adapter.state(1).revision());
    }

    @Test
    void invalidEventsCannotInventPaidTermsOrExpireEarly() {
        assertThrows(IllegalArgumentException.class, () -> paid("free", 1, ACTIVATE, ESSENTIAL, END, START));
        assertThrows(IllegalStateException.class, () -> apply(paid("expired", 1, ACTIVATE, PLUS, START, START)));
        apply(paid("activation", 1, ACTIVATE, PLUS, END, START));
        assertThrows(IllegalStateException.class, () -> apply(simple("early-expiry", 2, EXPIRE, START.plusSeconds(1))));
        assertThrows(IllegalStateException.class, () -> apply(paid("bad-change", 2, CHANGE_PLAN, BLACK, NEXT_END, START.plusSeconds(1))));
        assertEquals(1L, adapter.state(1).revision());
    }

    private SandboxPaymentAdapter.Result apply(SubscriptionLifecycle.Event event) {
        return adapter.accept(event, adapter.sign(event));
    }

    private SubscriptionLifecycle.Event paid(String id, long revision, SubscriptionLifecycle.Kind kind,
                                             MembershipPlan plan, Instant term, Instant time) {
        return new SubscriptionLifecycle.Event(id, 1, "subscription-one", revision, kind, plan, term, time);
    }
    private SubscriptionLifecycle.Event simple(String id, long revision, SubscriptionLifecycle.Kind kind, Instant time) {
        return new SubscriptionLifecycle.Event(id, 1, "subscription-one", revision, kind, null, null, time);
    }
}
