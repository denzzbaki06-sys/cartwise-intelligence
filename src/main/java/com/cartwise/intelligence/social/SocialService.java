package com.cartwise.intelligence.social;

import com.cartwise.intelligence.exception.ResourceNotFoundException;
import com.cartwise.intelligence.social.SocialModels.*;
import com.cartwise.intelligence.social.SocialPrivacy.FollowStatus;
import com.cartwise.intelligence.social.SocialRepository.ProfileRow;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

/** Non-production SOCIAL foundation. No wardrobe, email, billing or staff permissions are used. */
@Service
@Profile("!prod")
@ConditionalOnProperty(prefix = "app.social", name = "enabled", havingValue = "true")
public class SocialService {
    private final SocialRepository repo;

    public SocialService(SocialRepository repo) {
        this.repo = repo;
    }

    @Transactional
    public OwnProfile saveProfile(String email, ProfileRequest request) {
        long owner = repo.accountId(email);
        repo.lockAccount(owner);
        String handle = normalize(request.handle());
        // Stable handle identity avoids reusing a visible target during this first slice.
        // Display name, biography and privacy remain editable.
        if (repo.byUser(owner).filter(existing -> !existing.handle().equals(handle)).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Handle changes are not available yet");
        }
        String name = clean(request.displayName(), 80, false);
        String bio = clean(request.bio() == null ? "" : request.bio(), 300, true);
        if (request.visibility() == null || request.discoverable() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Explicit privacy settings required");
        }
        var row = new ProfileRow(owner, handle, name, bio, request.visibility(), request.discoverable());
        try {
            repo.upsert(row);
        } catch (DuplicateKeyException error) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Handle unavailable");
        }
        return own(row);
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public OwnProfile ownProfile(String email) {
        return own(profile(repo.accountId(email)));
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public ProfileView view(String email, String handle) {
        long viewer = repo.accountId(email);
        profile(viewer);
        var target = repo.byHandle(normalize(handle)).orElseThrow(SocialService::notFound);
        boolean self = viewer == target.userId();
        boolean blocked = !self && repo.blocked(viewer, target.userId());
        boolean related = !self && repo.related(viewer, target.userId());
        FollowStatus outgoing = self ? null : repo.follow(viewer, target.userId());
        if (!SocialPrivacy.canFind(self, blocked, target.discoverable(), related)) throw notFound();
        boolean details = SocialPrivacy.canReadDetails(self, blocked, target.discoverable(), related, target.visibility(), outgoing);
        return new ProfileView(target.handle(), target.displayName(), target.visibility(),
                details ? target.bio() : null, details ? repo.followers(target.userId()) : null,
                details ? repo.following(target.userId()) : null, SocialPrivacy.relationship(self, outgoing));
    }

    @Transactional
    public FollowResult follow(String email, String handle) {
        var pair = lockedPair(email, handle);
        requireVisible(pair);
        FollowStatus existing = repo.follow(pair.viewer(), pair.target.userId());
        if (existing == null) {
            existing = SocialPrivacy.initialFollow(pair.target.visibility());
            repo.addFollow(pair.viewer(), pair.target.userId(), existing);
        }
        return new FollowResult(SocialPrivacy.relationship(false, existing));
    }

    @Transactional
    public void unfollow(String email, String handle) {
        var pair = lockedPair(email, handle);
        requireVisible(pair);
        repo.removeFollow(pair.viewer(), pair.target.userId());
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public List<ProfileSummary> followRequests(String email) {
        long owner = repo.accountId(email);
        profile(owner);
        return repo.requests(owner);
    }

    @Transactional
    public void accept(String email, String requesterHandle) {
        var pair = lockedPair(email, requesterHandle);
        if (repo.blocked(pair.viewer(), pair.target.userId())) throw notFound();
        FollowStatus existing = repo.follow(pair.target.userId(), pair.viewer());
        if (existing == null) throw notFound();
        if (existing == FollowStatus.PENDING) repo.acceptFollow(pair.target.userId(), pair.viewer());
    }

    @Transactional
    public void decline(String email, String requesterHandle) {
        var pair = lockedPair(email, requesterHandle);
        if (repo.blocked(pair.viewer(), pair.target.userId())
                || repo.follow(pair.target.userId(), pair.viewer()) != FollowStatus.PENDING) throw notFound();
        repo.removeFollow(pair.target.userId(), pair.viewer());
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public List<ProfileSummary> followers(String email) {
        long owner = repo.accountId(email);
        profile(owner);
        return repo.acceptedFollowers(owner);
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public List<ProfileSummary> following(String email) {
        long owner = repo.accountId(email);
        profile(owner);
        return repo.acceptedFollowing(owner);
    }

    @Transactional
    public void removeFollower(String email, String handle) {
        var pair = lockedPair(email, handle);
        if (repo.blocked(pair.viewer(), pair.target.userId())
                || repo.follow(pair.target.userId(), pair.viewer()) != FollowStatus.ACCEPTED) throw notFound();
        repo.removeFollow(pair.target.userId(), pair.viewer());
    }

    @Transactional
    public void block(String email, String handle) {
        var pair = lockedPair(email, handle);
        if (repo.ownBlock(pair.viewer(), pair.target.userId())) return;
        requireVisible(pair);
        repo.addBlock(pair.viewer(), pair.target.userId());
    }

    @Transactional
    public void unblock(String email, String handle) {
        var pair = lockedPair(email, handle);
        if (!repo.ownBlock(pair.viewer(), pair.target.userId())) throw notFound();
        repo.removeBlock(pair.viewer(), pair.target.userId());
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public List<ProfileSummary> blocks(String email) {
        long owner = repo.accountId(email);
        profile(owner);
        return repo.blocks(owner);
    }

    private record Pair(long viewer, ProfileRow target) {}

    private Pair lockedPair(String email, String handle) {
        long viewer = repo.accountId(email);
        String key = normalize(handle);
        var observed = repo.byHandle(key).orElseThrow(SocialService::notFound);
        if (viewer == observed.userId()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cannot act on your own profile");
        repo.lockPair(viewer, observed.userId());
        profile(viewer);
        // Handles can change. Recheck the exact subject after acquiring both
        // ordered account locks; never act on a newly reused handle.
        var target = repo.byHandle(key).filter(row -> row.userId() == observed.userId()).orElseThrow(SocialService::notFound);
        return new Pair(viewer, target);
    }

    private void requireVisible(Pair pair) {
        var target = pair.target;
        if (!SocialPrivacy.canFind(false, repo.blocked(pair.viewer(), target.userId()),
                target.discoverable(), repo.related(pair.viewer(), target.userId()))) throw notFound();
    }

    private ProfileRow profile(long owner) {
        return repo.byUser(owner).orElseThrow(SocialService::notFound);
    }

    private OwnProfile own(ProfileRow row) {
        return new OwnProfile(row.handle(), row.displayName(), row.bio(), row.visibility(), row.discoverable(),
                repo.followers(row.userId()), repo.following(row.userId()));
    }

    private static ResourceNotFoundException notFound() {
        return new ResourceNotFoundException("Social profile or relationship not found");
    }

    private static String normalize(String handle) {
        try { return SocialPrivacy.normalizeHandle(handle); }
        catch (IllegalArgumentException error) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid handle");
        }
    }

    private static String clean(String value, int max, boolean blankAllowed) {
        if (value == null || value.length() > max || value.codePoints().anyMatch(Character::isISOControl)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid profile text");
        }
        String result = value.strip();
        if (!blankAllowed && result.isBlank()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Display name required");
        return result;
    }
}
