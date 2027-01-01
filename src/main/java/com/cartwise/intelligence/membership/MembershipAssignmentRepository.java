package com.cartwise.intelligence.membership;

import org.springframework.data.repository.Repository;

import java.util.Optional;

/** Deliberately read-only until a verified assignment lifecycle is implemented. */
public interface MembershipAssignmentRepository extends Repository<MembershipAssignment, Long> {
    Optional<MembershipAssignment> findById(Long userId);
}
