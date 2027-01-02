package com.cartwise.intelligence.membership;

import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/me")
public class MembershipController {
    private final MembershipEntitlementService entitlements;

    public MembershipController(MembershipEntitlementService entitlements) {
        this.entitlements = entitlements;
    }

    @GetMapping("/entitlements")
    public ResponseEntity<MembershipPolicy.Entitlements> getEntitlements(Authentication authentication) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(entitlements.getEntitlements(authentication.getName()));
    }
}
