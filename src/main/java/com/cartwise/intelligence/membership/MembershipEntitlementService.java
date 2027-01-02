package com.cartwise.intelligence.membership;

import com.cartwise.intelligence.exception.ResourceNotFoundException;
import com.cartwise.intelligence.user.UserRepository;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class MembershipEntitlementService {
    private final UserRepository users;
    private final MembershipAssignmentRepository assignments;

    public MembershipEntitlementService(UserRepository users, MembershipAssignmentRepository assignments) {
        this.users = users;
        this.assignments = assignments;
    }

    @Transactional(readOnly = true)
    public MembershipPolicy.Entitlements getEntitlements(String authenticatedEmail) {
        return MembershipPolicy.snapshot(resolvePlan(authenticatedEmail));
    }

    /**
     * Membership gate for future server operations. This must be called with the
     * authenticated principal and never replaces object ownership, privacy or rate limits.
     */
    @Transactional(readOnly = true)
    public void requireAction(String authenticatedEmail, MembershipAction action) {
        if (MembershipPolicy.decide(resolvePlan(authenticatedEmail), action) != MembershipPolicy.Decision.ALLOWED) {
            throw new AccessDeniedException("This operation is not available");
        }
    }

    private MembershipPlan resolvePlan(String authenticatedEmail) {
        var user = users.findByEmail(authenticatedEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        // No assignment is the free default for existing and new users. DB errors
        // propagate, rather than trusting the client or granting a premium fallback.
        return assignments.findById(user.getId())
                .map(MembershipAssignment::getPlan)
                .orElse(MembershipPlan.ESSENTIAL);
    }
}
