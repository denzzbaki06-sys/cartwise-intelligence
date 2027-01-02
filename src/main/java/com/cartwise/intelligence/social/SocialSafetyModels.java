package com.cartwise.intelligence.social;

import com.cartwise.intelligence.social.SocialModels.ProfileSummary;
import com.cartwise.intelligence.social.SocialSafetyPolicy.ReportReason;
import com.cartwise.intelligence.social.SocialSafetyPolicy.ReviewDecision;
import jakarta.validation.constraints.NotNull;

import java.time.Instant;
import java.util.List;

public final class SocialSafetyModels {
    private SocialSafetyModels() {}

    // No evidence upload or free text in this slice. Avoid collecting private wardrobe or contact data.
    public record ReportRequest(@NotNull ReportReason reason) {}
    public record ReviewRequest(@NotNull ReviewDecision decision) {}
    public record ProfilePage(List<ProfileSummary> items, String nextAfter) {}
    // Report queue is admin-only. Never disclose reporter account IDs, emails or names.
    public record ReportCard(long id, String targetHandle, ReportReason reason, Instant createdAt) {}
    public record ReportPage(List<ReportCard> items, Long nextAfter) {}
}
