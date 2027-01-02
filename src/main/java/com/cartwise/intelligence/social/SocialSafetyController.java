package com.cartwise.intelligence.social;

import com.cartwise.intelligence.social.SocialSafetyModels.*;
import com.cartwise.intelligence.social.SocialSafetyPolicy.ListKind;
import jakarta.validation.Valid;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@Profile("!prod")
@ConditionalOnProperty(prefix = "app.social", name = "enabled", havingValue = "true")
public class SocialSafetyController {
    private final SocialService social;

    public SocialSafetyController(SocialService social) { this.social = social; }

    @PostMapping("/api/social/profiles/{handle}/mute")
    public ResponseEntity<Void> mute(Authentication auth, @PathVariable String handle) {
        social.mute(auth.getName(), handle);
        return noContent();
    }

    @DeleteMapping("/api/social/profiles/{handle}/mute")
    public ResponseEntity<Void> unmute(Authentication auth, @PathVariable String handle) {
        social.unmute(auth.getName(), handle);
        return noContent();
    }

    @PostMapping("/api/social/profiles/{handle}/report")
    public ResponseEntity<Void> report(Authentication auth, @PathVariable String handle, @Valid @RequestBody ReportRequest request) {
        social.report(auth.getName(), handle, request);
        return noContent();
    }

    @GetMapping("/api/social/me/followers/page")
    public ResponseEntity<ProfilePage> followers(Authentication auth, @RequestParam(required = false) String after,
                                                   @RequestParam(required = false) Integer limit) {
        return page(auth, ListKind.FOLLOWERS, after, limit);
    }

    @GetMapping("/api/social/me/following/page")
    public ResponseEntity<ProfilePage> following(Authentication auth, @RequestParam(required = false) String after,
                                                   @RequestParam(required = false) Integer limit) {
        return page(auth, ListKind.FOLLOWING, after, limit);
    }

    @GetMapping("/api/social/me/follow-requests/page")
    public ResponseEntity<ProfilePage> requests(Authentication auth, @RequestParam(required = false) String after,
                                                  @RequestParam(required = false) Integer limit) {
        return page(auth, ListKind.REQUESTS, after, limit);
    }

    @GetMapping("/api/social/me/blocks/page")
    public ResponseEntity<ProfilePage> blocks(Authentication auth, @RequestParam(required = false) String after,
                                                @RequestParam(required = false) Integer limit) {
        return page(auth, ListKind.BLOCKS, after, limit);
    }

    @GetMapping("/api/social/me/mutes")
    public ResponseEntity<ProfilePage> mutes(Authentication auth, @RequestParam(required = false) String after,
                                               @RequestParam(required = false) Integer limit) {
        return page(auth, ListKind.MUTES, after, limit);
    }

    // Existing SecurityConfig requires ROLE_ADMIN at /api/admin/**;
    // SocialService ALSO checks the current database role.
    @GetMapping("/api/admin/social/reports")
    public ResponseEntity<ReportPage> queue(Authentication auth, @RequestParam(required = false) Long after,
                                              @RequestParam(required = false) Integer limit) {
        return privateResponse(social.reportQueue(auth.getName(), after, limit));
    }

    @PostMapping("/api/admin/social/reports/{id}/review")
    public ResponseEntity<Void> review(Authentication auth, @PathVariable long id, @Valid @RequestBody ReviewRequest request) {
        social.reviewReport(auth.getName(), id, request);
        return noContent();
    }

    private ResponseEntity<ProfilePage> page(Authentication auth, ListKind kind, String after, Integer limit) {
        return privateResponse(social.listPage(auth.getName(), kind, after, limit));
    }

    private static <T> ResponseEntity<T> privateResponse(T body) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(body);
    }

    private static ResponseEntity<Void> noContent() {
        return ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build();
    }
}
