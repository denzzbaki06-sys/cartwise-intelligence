package com.cartwise.intelligence.social;

import com.cartwise.intelligence.exception.ResourceNotFoundException;
import com.cartwise.intelligence.social.SocialModels.*;
import com.cartwise.intelligence.social.SocialPrivacy.FollowStatus;
import com.cartwise.intelligence.social.SocialRepository.ProfileRow;
import com.cartwise.intelligence.social.SocialSafetyModels.*;
import com.cartwise.intelligence.social.SocialSafetyPolicy.*;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

/** Non-production SOCIAL foundation. No wardrobe or billing access; moderation uses the existing ADMIN role. */
@Service
@Profile("!prod")
@ConditionalOnProperty(prefix = "app.social", name = "enabled", havingValue = "true")
public class SocialService {
    private final SocialRepository repo;

    private final SocialSafetyRepository safety;

    public SocialService(SocialRepository repo, SocialSafetyRepository safety) {
        this.repo = repo;
        this.safety = safety;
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
        // After upsert so a newly opted-in profile exists for the FK.
        // Any rejected budget rolls back the whole profile change.
        consume(owner, Action.PROFILE_EDIT);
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
            consume(pair.viewer(), Action.FOLLOW);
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

    @Transactional
    public void mute(String email, String handle) {
        var pair = lockedPair(email, handle);
        if (safety.ownMute(pair.viewer(), pair.target.userId())) return;
        requireVisible(pair);
        consume(pair.viewer(), Action.MUTE);
        safety.addMute(pair.viewer(), pair.target.userId());
    }

    @Transactional
    public void unmute(String email, String handle) {
        var pair = lockedPair(email, handle);
        if (!safety.ownMute(pair.viewer(), pair.target.userId())) throw notFound();
        // A private preference can be removed despite a later block/privacy change.
        safety.removeMute(pair.viewer(), pair.target.userId());
    }

    @Transactional
    public void report(String email, String handle, ReportRequest request) {
        var pair = lockedPair(email, handle);
        long actor = pair.viewer(), target = pair.target.userId();
        if (!SocialSafetyPolicy.mayReport(repo.ownBlock(actor, target), repo.blocked(actor, target),
                pair.target.discoverable(), repo.related(actor, target))) throw notFound();
        if (request.reason() == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Report reason required");
        // Identical or different subsequent reason cannot multiply an open case.
        if (safety.openReport(actor, target)) return;
        consume(actor, Action.REPORT);
        safety.addReport(actor, target, request.reason());
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public ProfilePage listPage(String email, ListKind kind, String after, Integer requested) {
        long owner = repo.accountId(email);
        profile(owner);
        int size = pageSize(requested);
        String cursor;
        try { cursor = SocialSafetyPolicy.cursor(after); }
        catch (IllegalArgumentException e) { throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid cursor"); }
        var fetched = switch (kind) {
            case FOLLOWERS -> repo.acceptedFollowers(owner, cursor, size + 1);
            case FOLLOWING -> repo.acceptedFollowing(owner, cursor, size + 1);
            case REQUESTS -> repo.requests(owner, cursor, size + 1);
            case BLOCKS -> repo.blocks(owner, cursor, size + 1);
            case MUTES -> safety.mutes(owner, cursor, size + 1);
        };
        var items = SocialSafetyPolicy.pageItems(fetched, size);
        return new ProfilePage(items, SocialSafetyPolicy.hasMore(fetched, size) ? items.getLast().handle() : null);
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public ReportPage reportQueue(String email, Long after, Integer requested) {
        long actor = repo.accountId(email);
        requireAdmin(actor);
        if (after != null && after < 0) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid cursor");
        int size = pageSize(requested);
        var fetched = safety.openReports(after == null ? 0 : after, size + 1);
        var items = SocialSafetyPolicy.pageItems(fetched, size);
        return new ReportPage(items, SocialSafetyPolicy.hasMore(fetched, size) ? items.getLast().id() : null);
    }

    @Transactional
    public void reviewReport(String email, long reportId, ReviewRequest request) {
        long actor = repo.accountId(email);
        repo.lockAccount(actor);
        requireAdmin(actor);
        if (reportId <= 0 || request.decision() == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid review");
        if (!safety.review(reportId, actor, request.decision())) throw notFound();
    }

    private void requireAdmin(long actor) {
        if (!safety.isAdmin(actor)) throw new AccessDeniedException("Administrator access required");
    }

    private void consume(long actor, Action action) {
        if (!safety.consume(actor, action)) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Social action limit reached; retry next UTC hour");
        }
    }

    private static int pageSize(Integer requested) {
        try { return SocialSafetyPolicy.pageSize(requested); }
        catch (IllegalArgumentException e) { throw new ResponseStatusException(HttpStatus.BAD_REQUEST, e.getMessage()); }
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
