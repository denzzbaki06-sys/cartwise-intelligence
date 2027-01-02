package com.cartwise.intelligence.billing;

import com.cartwise.intelligence.membership.MembershipPlan;

import java.time.Instant;
import java.util.Objects;

/**
 * Provider-neutral, pure subscription transition model for sandbox verification.
 * Not a Spring bean, payment processor, entitlement writer, or webhook verifier.
 * Real payment/term/refund semantics require a verified provider and product approval.
 */
public final class SubscriptionLifecycle {
    private SubscriptionLifecycle() {}

    public enum Status { INACTIVE, ACTIVE, PAST_DUE, CANCEL_AT_PERIOD_END, EXPIRED, REFUNDED }
    public enum Kind { ACTIVATE, RENEW, CHANGE_PLAN, PAYMENT_FAILED, SCHEDULE_CANCEL, RESUME, EXPIRE, REFUND }

    public record Event(String eventId, long accountId, String subscriptionId, long revision,
                        Kind kind, MembershipPlan plan, Instant paidThrough, Instant occurredAt) {
        public Event {
            validateIdentity(accountId, subscriptionId);
            validateKey(eventId);
            if (revision < 1) throw new IllegalArgumentException("Positive revision required");
            Objects.requireNonNull(kind, "Event kind");
            Objects.requireNonNull(occurredAt, "Event occurrence time");
            switch (kind) {
                case ACTIVATE, RENEW, CHANGE_PLAN -> {
                    if (plan == null || plan == MembershipPlan.ESSENTIAL || paidThrough == null) {
                        throw new IllegalArgumentException("A paid tier and verified term are required");
                    }
                }
                default -> {
                    if (plan != null || paidThrough != null) throw new IllegalArgumentException("Unexpected plan or term");
                }
            }
        }
    }

    public record State(long accountId, String subscriptionId, MembershipPlan plan,
                        Status status, Instant paidThrough, long revision, Instant lastEventAt) {
        public State {
            validateIdentity(accountId, subscriptionId);
            Objects.requireNonNull(plan, "Plan");
            Objects.requireNonNull(status, "Status");
            if (revision < 0 || (revision == 0) != (lastEventAt == null)
                    || (revision == 0) != (status == Status.INACTIVE)) {
                throw new IllegalArgumentException("Invalid lifecycle revision");
            }
            if (carriesPaidTerm(status)) {
                if (plan == MembershipPlan.ESSENTIAL || paidThrough == null) {
                    throw new IllegalArgumentException("Paid state requires a paid tier and term");
                }
            } else if (plan != MembershipPlan.ESSENTIAL || paidThrough != null) {
                throw new IllegalArgumentException("Inactive state cannot grant a paid tier");
            }
        }

        public static State initial(long accountId, String subscriptionId) {
            return new State(accountId, subscriptionId, MembershipPlan.ESSENTIAL, Status.INACTIVE, null, 0, null);
        }

        /** Current access only, not historical entitlement reconstruction. */
        public MembershipPlan effectivePlan(Instant now) {
            Objects.requireNonNull(now, "Current time");
            if (lastEventAt != null && now.isBefore(lastEventAt)) {
                throw new IllegalArgumentException("Historical access is not represented by current state");
            }
            return carriesPaidTerm(status) && now.isBefore(paidThrough) ? plan : MembershipPlan.ESSENTIAL;
        }
    }

    /**
     * Events must have been authenticated, associated with a trusted account
     * and deduplicated by the caller. Contiguous revisions are a sandbox
     * contract, not a claim that a real provider supplies such a sequence.
     */
    public static State apply(State state, Event event) {
        Objects.requireNonNull(state, "State");
        Objects.requireNonNull(event, "Event");
        require(state.accountId() == event.accountId() && state.subscriptionId().equals(event.subscriptionId()),
                "Event does not belong to this subscription");
        require(state.revision() != Long.MAX_VALUE && event.revision() == state.revision() + 1,
                "Stale or missing lifecycle revision");
        require(state.lastEventAt() == null || !event.occurredAt().isBefore(state.lastEventAt()),
                "Event occurrence time is out of order");

        return switch (event.kind()) {
            case ACTIVATE -> {
                require(state.status() == Status.INACTIVE, "Subscription already initialized");
                require(event.paidThrough().isAfter(event.occurredAt()), "Paid term must extend into the future");
                yield next(state, event, event.plan(), Status.ACTIVE, event.paidThrough());
            }
            case RENEW -> {
                require(state.status() == Status.ACTIVE || state.status() == Status.PAST_DUE, "Cannot renew this state");
                require(event.plan() == state.plan(), "Renewal cannot silently change tier");
                require(event.paidThrough().isAfter(state.paidThrough()) && event.paidThrough().isAfter(event.occurredAt()),
                        "Renewal must actually extend the paid term");
                yield next(state, event, state.plan(), Status.ACTIVE, event.paidThrough());
            }
            case CHANGE_PLAN -> {
                require(state.status() == Status.ACTIVE && state.effectivePlan(event.occurredAt()) != MembershipPlan.ESSENTIAL,
                        "Plan change requires an active paid term");
                require(event.plan() != state.plan(), "Plan must change");
                // Sandbox assumption: a verified plan change preserves the paid term.
                // Pricing/proration rules are intentionally not inferred.
                require(event.paidThrough().equals(state.paidThrough()), "Plan change cannot extend the paid term");
                yield next(state, event, event.plan(), Status.ACTIVE, state.paidThrough());
            }
            case PAYMENT_FAILED -> {
                require(carriesPaidTerm(state.status()), "No paid term to mark failed");
                // No new grace or term extension. Preserve existing cancellation.
                Status status = state.status() == Status.CANCEL_AT_PERIOD_END ? state.status() : Status.PAST_DUE;
                yield next(state, event, state.plan(), status, state.paidThrough());
            }
            case SCHEDULE_CANCEL -> {
                require((state.status() == Status.ACTIVE || state.status() == Status.PAST_DUE)
                                && state.effectivePlan(event.occurredAt()) != MembershipPlan.ESSENTIAL,
                        "Cancellation requires a remaining paid term");
                yield next(state, event, state.plan(), Status.CANCEL_AT_PERIOD_END, state.paidThrough());
            }
            case RESUME -> {
                require(state.status() == Status.CANCEL_AT_PERIOD_END
                                && state.effectivePlan(event.occurredAt()) != MembershipPlan.ESSENTIAL,
                        "Only a still-paid scheduled cancellation can be resumed");
                yield next(state, event, state.plan(), Status.ACTIVE, state.paidThrough());
            }
            case EXPIRE -> {
                require(carriesPaidTerm(state.status()) && !event.occurredAt().isBefore(state.paidThrough()),
                        "Cannot expire before the end of the paid term");
                yield next(state, event, MembershipPlan.ESSENTIAL, Status.EXPIRED, null);
            }
            case REFUND -> {
                // Only a verified full refund of this sandbox subscription is
                // represented; partial/provider-specific refund policies are excluded.
                require(carriesPaidTerm(state.status()), "No paid subscription to revoke");
                yield next(state, event, MembershipPlan.ESSENTIAL, Status.REFUNDED, null);
            }
        };
    }

    private static State next(State old, Event event, MembershipPlan plan, Status status, Instant paidThrough) {
        return new State(old.accountId(), old.subscriptionId(), plan, status, paidThrough, event.revision(), event.occurredAt());
    }

    private static boolean carriesPaidTerm(Status status) {
        return status == Status.ACTIVE || status == Status.PAST_DUE || status == Status.CANCEL_AT_PERIOD_END;
    }

    private static void validateIdentity(long accountId, String subscriptionId) {
        if (accountId < 1) throw new IllegalArgumentException("Positive account identity required");
        validateKey(subscriptionId);
    }
    private static void validateKey(String value) {
        if (value == null || !value.matches("[A-Za-z0-9_-]{1,100}")) throw new IllegalArgumentException("Invalid synthetic identifier");
    }
    private static void require(boolean condition, String message) {
        if (!condition) throw new IllegalStateException(message);
    }
}
