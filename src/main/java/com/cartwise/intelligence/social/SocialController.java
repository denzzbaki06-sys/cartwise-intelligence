package com.cartwise.intelligence.social;

import com.cartwise.intelligence.social.SocialModels.*;
import jakarta.validation.Valid;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/**
 * Authenticated, explicitly opt-in non-production API only. The existing
 * membership catalog still marks SOCIAL as unreleased; no production route.
 */
@RestController
@RequestMapping("/api/social")
@Profile("!prod")
@ConditionalOnProperty(prefix = "app.social", name = "enabled", havingValue = "true")
public class SocialController {
    private final SocialService social;

    public SocialController(SocialService social) {
        this.social = social;
    }

    /** A client build flag is insufficient; verify the actual opt-in server first. */
    @GetMapping("/availability")
    public ResponseEntity<Map<String, String>> availability() {
        return privateResponse(Map.of("preview", "SOCIAL_V1"));
    }

    @GetMapping("/me/profile")
    public ResponseEntity<OwnProfile> own(Authentication auth) {
        return privateResponse(social.ownProfile(auth.getName()));
    }

    @PutMapping("/me/profile")
    public ResponseEntity<OwnProfile> save(Authentication auth, @Valid @RequestBody ProfileRequest request) {
        return privateResponse(social.saveProfile(auth.getName(), request));
    }

    @GetMapping("/profiles/{handle}")
    public ResponseEntity<ProfileView> view(Authentication auth, @PathVariable String handle) {
        return privateResponse(social.view(auth.getName(), handle));
    }

    @PostMapping("/profiles/{handle}/follow")
    public ResponseEntity<FollowResult> follow(Authentication auth, @PathVariable String handle) {
        return privateResponse(social.follow(auth.getName(), handle));
    }

    @DeleteMapping("/profiles/{handle}/follow")
    public ResponseEntity<Void> unfollow(Authentication auth, @PathVariable String handle) {
        social.unfollow(auth.getName(), handle);
        return noContent();
    }

    @GetMapping("/me/follow-requests")
    public ResponseEntity<List<ProfileSummary>> requests(Authentication auth) {
        return privateResponse(social.followRequests(auth.getName()));
    }

    @PostMapping("/me/follow-requests/{handle}/accept")
    public ResponseEntity<Void> accept(Authentication auth, @PathVariable String handle) {
        social.accept(auth.getName(), handle);
        return noContent();
    }

    @DeleteMapping("/me/follow-requests/{handle}")
    public ResponseEntity<Void> decline(Authentication auth, @PathVariable String handle) {
        social.decline(auth.getName(), handle);
        return noContent();
    }

    @GetMapping("/me/followers")
    public ResponseEntity<List<ProfileSummary>> followers(Authentication auth) {
        return privateResponse(social.followers(auth.getName()));
    }

    @GetMapping("/me/following")
    public ResponseEntity<List<ProfileSummary>> following(Authentication auth) {
        return privateResponse(social.following(auth.getName()));
    }

    @DeleteMapping("/me/followers/{handle}")
    public ResponseEntity<Void> removeFollower(Authentication auth, @PathVariable String handle) {
        social.removeFollower(auth.getName(), handle);
        return noContent();
    }

    @PostMapping("/profiles/{handle}/block")
    public ResponseEntity<Void> block(Authentication auth, @PathVariable String handle) {
        social.block(auth.getName(), handle);
        return noContent();
    }

    @DeleteMapping("/profiles/{handle}/block")
    public ResponseEntity<Void> unblock(Authentication auth, @PathVariable String handle) {
        social.unblock(auth.getName(), handle);
        return noContent();
    }

    @GetMapping("/me/blocks")
    public ResponseEntity<List<ProfileSummary>> blocks(Authentication auth) {
        return privateResponse(social.blocks(auth.getName()));
    }

    private static <T> ResponseEntity<T> privateResponse(T value) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(value);
    }

    private static ResponseEntity<Void> noContent() {
        return ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build();
    }
}
