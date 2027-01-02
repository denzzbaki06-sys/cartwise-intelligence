package com.cartwise.intelligence.billing;

import com.cartwise.intelligence.billing.SubscriptionLifecycle.Event;
import com.cartwise.intelligence.billing.SubscriptionLifecycle.State;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.io.ByteArrayOutputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.time.Clock;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.Map;
import java.util.Objects;

/**
 * Test-source-only synthetic payment adapter. Never packaged into the application.
 * No provider requests, real money, database writes or actual membership assignments.
 * In-memory synchronization is only a test model, not durable production idempotency.
 */
final class SandboxPaymentAdapter {
    enum Result { APPLIED, DUPLICATE }
    private final Clock clock;
    private final byte[] testKey;
    private final Map<Long, State> subscriptions = new HashMap<>();
    private final Map<String, Long> owners = new HashMap<>();
    private final Map<String, Event> accepted = new HashMap<>();

    SandboxPaymentAdapter(Clock clock, byte[] testKey) {
        this.clock = Objects.requireNonNull(clock);
        if (testKey == null || testKey.length < 32) throw new IllegalArgumentException("Synthetic key must be at least 32 bytes");
        this.testKey = testKey.clone();
    }

    synchronized void register(long accountId, String subscriptionId) {
        State initial = State.initial(accountId, subscriptionId);
        if (subscriptions.containsKey(accountId) || owners.containsKey(subscriptionId)) {
            throw new IllegalStateException("Existing simulated account or subscription");
        }
        subscriptions.put(accountId, initial);
        owners.put(subscriptionId, accountId);
    }

    /** Test fixture issuer, not an application endpoint. */
    String sign(Event event) {
        return HexFormat.of().formatHex(mac(event));
    }

    synchronized Result accept(Event event, String signature) {
        Objects.requireNonNull(event);
        byte[] provided;
        try {
            if (signature == null || signature.length() != 64) throw new IllegalArgumentException();
            provided = HexFormat.of().parseHex(signature);
        } catch (IllegalArgumentException error) {
            throw new SecurityException("Invalid sandbox signature");
        }
        if (!MessageDigest.isEqual(mac(event), provided)) throw new SecurityException("Invalid sandbox signature");
        if (event.occurredAt().isAfter(clock.instant())) throw new IllegalArgumentException("Future sandbox event");
        if (!Objects.equals(owners.get(event.subscriptionId()), event.accountId())) {
            throw new SecurityException("Sandbox account binding mismatch");
        }
        Event prior = accepted.get(event.eventId());
        if (prior != null) {
            if (!prior.equals(event)) throw new IllegalStateException("Conflicting event identity");
            return Result.DUPLICATE;
        }
        State next = SubscriptionLifecycle.apply(subscriptions.get(event.accountId()), event);
        // State and idempotency record update under one lock. Failed events are not recorded.
        // A real provider requires a durable atomic transaction and recovery design.
        subscriptions.put(event.accountId(), next);
        accepted.put(event.eventId(), event);
        return Result.APPLIED;
    }

    synchronized State state(long accountId) {
        State state = subscriptions.get(accountId);
        if (state == null) throw new IllegalArgumentException("Unknown synthetic account");
        return state;
    }

    private byte[] mac(Event event) {
        try {
            ByteArrayOutputStream bytes = new ByteArrayOutputStream();
            try (DataOutputStream out = new DataOutputStream(bytes)) {
                // Typed, length-prefixed synthetic protocol; not a provider signature scheme.
                out.writeUTF(event.eventId());
                out.writeLong(event.accountId());
                out.writeUTF(event.subscriptionId());
                out.writeLong(event.revision());
                out.writeUTF(event.kind().name());
                out.writeUTF(event.plan() == null ? "" : event.plan().name());
                out.writeUTF(event.paidThrough() == null ? "" : event.paidThrough().toString());
                out.writeUTF(event.occurredAt().toString());
            }
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(testKey, "HmacSHA256"));
            return mac.doFinal(bytes.toByteArray());
        } catch (IOException | GeneralSecurityException error) {
            throw new IllegalStateException("Unable to authenticate synthetic event", error);
        }
    }
}
