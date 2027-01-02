package com.cartwise.intelligence.social;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import com.cartwise.intelligence.social.SocialPrivacy.Visibility;
import com.cartwise.intelligence.social.SocialPrivacy.Relationship;

public final class SocialModels {
    private SocialModels() {}

    /** Full replacement with explicit privacy choices. No user ID, role or email fields. */
    public record ProfileRequest(
            @NotBlank @Pattern(regexp = "[A-Za-z0-9_]{3,24}") String handle,
            @NotBlank @Size(max = 80) String displayName,
            @Size(max = 300) String bio,
            @NotNull Visibility visibility,
            @NotNull Boolean discoverable
    ) {}

    public record OwnProfile(String handle, String displayName, String bio,
                             Visibility visibility, boolean discoverable, long followers, long following) {}

    /** A private or hidden card never returns account identifiers or contact information. */
    public record ProfileView(String handle, String displayName, Visibility visibility,
                              String bio, Long followers, Long following, Relationship relationship) {}

    public record ProfileSummary(String handle, String displayName) {}
    public record FollowResult(Relationship relationship) {}
}
