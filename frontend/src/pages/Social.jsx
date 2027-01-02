import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Check, LockKeyhole, RefreshCw, Search, ShieldCheck, Users, UserRound } from "lucide-react";
import { getSessionGeneration } from "../api/axios";
import { makeSocialClient } from "../hooks/useSocialPreview";
import { appendPage, blankProfile, normalizeHandle, profileInput, reportReasons, socialError, socialLists } from "../api/social";
import "./Social.css";

const initialList = (kind = "followers") => ({ kind, phase: "idle", items: [], nextAfter: null });
const initials = name => String(name || "").trim().slice(0, 1).toUpperCase() || "C";
const relationLabel = { SELF: "Your profile", NONE: "Not connected", PENDING: "Request pending", FOLLOWING: "Following" };

export default function Social({ generation }) {
    const client = useMemo(() => makeSocialClient(generation), [generation]);
    const active = useRef(null);
    const reportSelect = useRef(null);
    const [phase, setPhase] = useState("loading");
    const [busy, setBusy] = useState(true);
    const [notice, setNotice] = useState(null);
    const [own, setOwn] = useState(null);
    const [draft, setDraft] = useState(blankProfile);
    const [search, setSearch] = useState("");
    const [lookup, setLookup] = useState({ phase: "idle" });
    const [list, setList] = useState(initialList);
    const [confirmBlock, setConfirmBlock] = useState(null);
    const [report, setReport] = useState(null);
    const reportHandle = report?.handle;

    useEffect(() => {
        if (reportHandle) reportSelect.current?.focus();
    }, [reportHandle]);

    // Single in-flight UI operation + abortable session-scoped responses.
    // A changed identity never commits old-account state or dispatches a retry.
    const run = useCallback(async (work, onError) => {
        if (active.current || getSessionGeneration() !== generation) return;
        const controller = new AbortController();
        active.current = controller;
        const signal = controller.signal;
        const commit = fn => {
            if (active.current === controller && !signal.aborted && getSessionGeneration() === generation) fn();
        };
        commit(() => { setBusy(true); setNotice(null); });
        try { await work(signal, commit); }
        catch (error) {
            commit(() => {
                onError?.(error);
                setNotice({ error: true, text: socialError(error) });
            });
        } finally {
            commit(() => setBusy(false));
            if (active.current === controller) active.current = null;
        }
    }, [generation]);

    const readList = useCallback(async (kind, after, signal, commit) => {
        commit(() => setList(previous => after
            ? { ...previous, phase: "loading" }
            : { ...initialList(kind), phase: "loading" }));
        try {
            const page = await client.list(kind, after, signal);
            commit(() => setList(previous => ({ kind, phase: "ready",
                items: after ? appendPage(previous.items, page.items) : page.items,
                nextAfter: page.nextAfter })));
        } catch (error) {
            commit(() => setList(previous => ({ ...previous, phase: "error" })));
            throw error;
        }
    }, [client]);

    const loadInitial = useCallback(() => run(async (signal, commit) => {
        commit(() => { setPhase("loading"); setOwn(null); setLookup({ phase: "idle" }); setList(initialList()); setReport(null); setConfirmBlock(null); });
        const profile = await client.own(signal);
        commit(() => {
            setOwn(profile);
            setDraft(profile ? profileInput(profile) : blankProfile());
            setPhase("ready");
        });
        if (profile) {
            try { await readList("followers", null, signal, commit); }
            catch (error) { commit(() => setNotice({ error: true, text: socialError(error) })); }
        }
    }, () => setPhase("error")), [client, readList, run]);

    useEffect(() => {
        void loadInitial();
        return () => { active.current?.abort(); active.current = null; };
    }, [loadInitial]);

    function updateDraft(key, value) { setDraft(previous => ({ ...previous, [key]: value })); }
    function save(event) {
        event.preventDefault();
        const body = profileInput(draft);
        if (!body) {
            setNotice({ error: true, text: "Enter a valid handle, display name and privacy choice." });
            return;
        }
        void run(async (signal, commit) => {
            const profile = await client.save(body, signal);
            commit(() => {
                setOwn(profile); setDraft(profileInput(profile));
                setLookup({ phase: "idle" }); setConfirmBlock(null); setReport(null);
                setNotice({ error: false, text: own ? "Profile changes saved." : "Your social profile is created." });
            });
            await readList(list.kind, null, signal, commit);
        });
    }
    function find(event) {
        event.preventDefault();
        const key = normalizeHandle(search.trim());
        if (!key) { setNotice({ error: true, text: "Use an exact handle of 3–24 letters, numbers or underscores." }); return; }
        void run(async (signal, commit) => {
            commit(() => { setLookup({ phase: "loading" }); setConfirmBlock(null); setReport(null); });
            const target = await client.view(key, signal);
            commit(() => setLookup({ phase: "ready", target }));
        }, error => setLookup({ phase: error?.response?.status === 404 ? "missing" : "error" }));
    }

    async function refreshTarget(handle, signal, commit) {
        if (!handle) return;
        commit(() => setLookup({ phase: "loading" }));
        try {
            const target = await client.view(handle, signal);
            commit(() => setLookup({ phase: "ready", target }));
        } catch (error) {
            commit(() => setLookup({ phase: error?.response?.status === 404 ? "missing" : "error" }));
            if (error?.response?.status !== 404) throw error;
        }
    }
    function change(action, message) {
        const handle = lookup.target?.handle;
        void run(async (signal, commit) => {
            await action(signal);
            // Mutation confirmed; discard any old target/list before reading again.
            commit(() => {
                setConfirmBlock(null);
                setReport(null);
                setNotice({ error: false, text: message });
                setList({ ...initialList(list.kind), phase: "loading" });
                if (handle) setLookup({ phase: "loading" });
            });
            try {
                const profile = await client.own(signal);
                if (!profile) throw new Error("Profile unavailable");
                commit(() => setOwn(profile));
                await readList(list.kind, null, signal, commit);
                await refreshTarget(handle, signal, commit);
            } catch {
                commit(() => {
                    setNotice({ error: true, text: message + " Refresh to verify the latest details." });
                    setList(previous => previous.phase === "loading" ? { ...previous, phase: "error" } : previous);
                    setLookup(previous => previous.phase === "loading" ? { phase: "error" } : previous);
                });
            }
        });
    }
    function listAction(action, handle) {
        const methods = {
            accept: [s => client.decideRequest(handle, true, s), "Follow request accepted."],
            decline: [s => client.decideRequest(handle, false, s), "Follow request declined."],
            remove: [s => client.removeFollower(handle, s), "Follower removed."],
            unfollow: [s => client.unfollow(handle, s), "Unfollowed."],
            unblock: [s => client.unblock(handle, s), "Unblocked. Previous follows are not restored."],
            unmute: [s => client.unmute(handle, s), "Mute removed."],
        };
        if (methods[action]) change(...methods[action]);
    }
    function chooseList(kind, after = null) {
        void run((signal, commit) => readList(kind, after, signal, commit));
    }
    function submitReport(event) {
        event.preventDefault();
        if (!report?.reason) return;
        const { handle, reason } = report;
        void run(async (signal, commit) => {
            await client.report(handle, reason, signal);
            commit(() => {
                setReport(null);
                setNotice({ error: false, text: "Report received for manual review." });
            });
        });
    }

    return <section className="cw-social">
        <header className="cw-social-heading">
            <div><h1>Social</h1><p>Discover style through real connections.</p></div>
            <button type="button" className="cw-social-button" disabled={busy} onClick={loadInitial}>
                <RefreshCw size={16} aria-hidden="true" /> Refresh
            </button>
        </header>
        <div className="cw-social-hero">
            <div className="cw-social-hero-content">
                <div className="cw-social-preview"><ShieldCheck size={16} aria-hidden="true" /> Private preview</div>
                <h2>{phase === "ready" && own ? own.displayName : "Your style. Your circle."}</h2>
                {phase === "ready" && own ? <>
                    <p className="cw-social-handle">@{own.handle}</p>
                    <div className="cw-social-hero-stats">
                        <div><strong>{own.followers}</strong><span>Followers</span></div>
                        <div><strong>{own.following}</strong><span>Following</span></div>
                        <div><LockKeyhole size={17} aria-hidden="true" /><span>{own.visibility === "PRIVATE" ? "Private" : "Public"} profile</span></div>
                    </div>
                </> : <p>Create an optional social identity, separate from your private wardrobe.</p>}
            </div>
            <div className="cw-social-orbit" aria-hidden="true">
                <div className="cw-social-orbit-ring" />
                <div className="cw-social-monogram">{own ? initials(own.displayName) : <Users size={40} strokeWidth={1.1} />}</div>
            </div>
        </div>
        {notice && <div className={`cw-social-notice${notice.error ? " cw-social-error" : ""}`} role={notice.error ? "alert" : "status"}>
            {!notice.error && <Check size={17} aria-hidden="true" />}{notice.text}
        </div>}
        {phase === "loading" && <div className="cw-social-panel" role="status">Verifying your profile…</div>}
        {phase === "error" && <div className="cw-social-panel" role="alert"><p>Your profile could not be verified.</p><button type="button" className="cw-social-button" disabled={busy} onClick={loadInitial}>Try again</button></div>}
        {phase === "ready" && <div className="cw-social-layout">
            <article className="cw-social-panel cw-social-editor">
                <h2>{own ? "Your profile" : "Create your profile"}</h2>
                <p>{own ? "Manage your social identity and privacy. Your account details and wardrobe stay separate." : "Nothing is published until you choose to create a profile. Account details and wardrobe stay separate."}</p>
                <form onSubmit={save} className="cw-social-form">
                    <label>Handle<input value={draft.handle} onChange={e => updateDraft("handle", e.target.value)} maxLength={24}
                        minLength={3} required pattern="[A-Za-z0-9_]{3,24}" autoComplete="off" disabled={busy || !!own} /></label>
                    <small>3–24 letters, numbers or underscores. Your handle is fixed after creation.</small>
                    <label>Display name<input value={draft.displayName} onChange={e => updateDraft("displayName", e.target.value)} maxLength={80} required disabled={busy} /></label>
                    <label>Bio<input value={draft.bio} onChange={e => updateDraft("bio", e.target.value)} maxLength={300} disabled={busy} /></label>
                    <fieldset disabled={busy}>
                        <legend>Profile visibility</legend>
                        <label className="cw-social-option"><input type="radio" name="visibility" checked={draft.visibility === "PRIVATE"} onChange={() => updateDraft("visibility", "PRIVATE")} />
                            <span><strong>Private</strong><small>Only approved followers can view profile details.</small></span></label>
                        <label className="cw-social-option"><input type="radio" name="visibility" checked={draft.visibility === "PUBLIC"} onChange={() => updateDraft("visibility", "PUBLIC")} />
                            <span><strong>Public</strong><small>Visible details for eligible signed-in members.</small></span></label>
                    </fieldset>
                    <label className="cw-social-option cw-social-discover"><input type="checkbox" checked={draft.discoverable} disabled={busy} onChange={e => updateDraft("discoverable", e.target.checked)} />
                        <span><strong>Find me by exact handle</strong><small>Allow other opted-in members to find your profile. Off by default.</small></span></label>
                    <button className="cw-social-button cw-social-primary" disabled={busy || !profileInput(draft)} type="submit">
                        {own ? "Save profile" : "Create profile"}<ArrowRight size={17} aria-hidden="true" />
                    </button>
                </form>
            </article>
            {own && <div className="cw-social-connections">
                <article className="cw-social-panel">
                    <h2>Find a member</h2>
                    <form className="cw-social-search" onSubmit={find}>
                        <label className="cw-social-visually-hidden" htmlFor="cw-social-handle">Exact handle</label>
                        <input id="cw-social-handle" value={search} onChange={e => setSearch(e.target.value)} placeholder="Exact handle" maxLength={24} autoComplete="off" disabled={busy} />
                        <button className="cw-social-button cw-social-primary" type="submit" disabled={busy || !normalizeHandle(search.trim())}><Search size={17} aria-hidden="true" /> Find</button>
                    </form>
                    {lookup.phase === "idle" && <p>Enter an exact handle to find a discoverable profile or existing connection.</p>}
                    {lookup.phase === "loading" && <p role="status">Looking up the profile…</p>}
                    {lookup.phase === "missing" && <p role="status">This profile is not available.</p>}
                    {lookup.phase === "error" && <p role="alert">The profile could not be verified. Try again.</p>}
                    {lookup.phase === "ready" && <TargetCard target={lookup.target} busy={busy}
                        confirmBlock={confirmBlock === lookup.target.handle}
                        onConfirmBlock={value => setConfirmBlock(value ? lookup.target.handle : null)}
                        onFollow={() => change(s => client.follow(lookup.target.handle, s), "Follow action confirmed.")}
                        onUnfollow={() => change(s => client.unfollow(lookup.target.handle, s), "Follow or request removed.")}
                        onBlock={() => change(s => client.block(lookup.target.handle, s), "Profile blocked. Existing follows removed.")}
                        onMute={() => change(s => client.mute(lookup.target.handle, s), "Mute preference saved.")}
                        onReport={() => setReport({ handle: lookup.target.handle, reason: "" })} />}
                    {report && <form className="cw-social-report" onSubmit={submitReport}>
                        <h3>Report @{report.handle}</h3>
                        <p>Send a category for administrator review. No automatic suspension or notification.</p>
                        <label>Reason<select ref={reportSelect} value={report.reason} onChange={e => setReport(previous => ({ ...previous, reason: e.target.value }))} disabled={busy} required>
                            <option value="">Choose reason</option>{reportReasons.map(reason => <option key={reason.value} value={reason.value}>{reason.label}</option>)}
                        </select></label>
                        <div className="cw-social-actions"><button type="submit" className="cw-social-button cw-social-primary" disabled={busy || !report.reason}>Submit report</button>
                            <button type="button" className="cw-social-button" disabled={busy} onClick={() => setReport(null)}>Cancel</button></div>
                    </form>}
                </article>
                <article className="cw-social-panel">
                    <h2>Connections & privacy</h2>
                    <div className="cw-social-tabs" aria-label="Connection lists">
                        {socialLists.map(item => <button key={item.key} type="button" aria-pressed={list.kind === item.key}
                            disabled={busy} onClick={() => chooseList(item.key)}>{item.label}</button>)}
                    </div>
                    {list.phase === "loading" && <p role="status">Loading {list.kind}…</p>}
                    {list.phase === "idle" && <button type="button" className="cw-social-button" disabled={busy} onClick={() => chooseList(list.kind)}>Load list</button>}
                    {list.phase === "error" && <div role="alert"><p>Could not verify this list.</p><button type="button" className="cw-social-button" disabled={busy} onClick={() => chooseList(list.kind)}>Retry</button></div>}
                    {list.phase === "ready" && !list.items.length && <p>No {list.kind === "requests" ? "pending requests" : list.kind === "mutes" ? "muted profiles" : list.kind === "blocks" ? "blocked profiles" : list.kind === "following" ? "followed profiles" : "followers"} yet.</p>}
                    <ul className="cw-social-list">
                        {list.items.map(row => <li key={row.handle}>
                            <div className="cw-social-avatar" aria-hidden="true">{initials(list.kind === "blocks" ? row.handle : row.displayName || row.handle)}</div>
                            <div className="cw-social-list-person"><strong>{list.kind === "blocks" ? "Blocked profile" : row.displayName || "Profile unavailable"}</strong><small>@{row.handle}</small></div>
                            <div className="cw-social-list-actions">
                                {list.kind === "requests" && <><button type="button" disabled={busy} onClick={() => listAction("accept", row.handle)}>Accept</button><button type="button" disabled={busy} onClick={() => listAction("decline", row.handle)}>Decline</button></>}
                                {list.kind === "followers" && <button type="button" disabled={busy} onClick={() => listAction("remove", row.handle)}>Remove</button>}
                                {list.kind === "following" && <button type="button" disabled={busy} onClick={() => listAction("unfollow", row.handle)}>Unfollow</button>}
                                {list.kind === "blocks" && <><button type="button" disabled={busy} onClick={() => setReport({ handle: row.handle, reason: "" })}>Report</button><button type="button" disabled={busy} onClick={() => listAction("unblock", row.handle)}>Unblock</button></>}
                                {list.kind === "mutes" && <button type="button" disabled={busy} onClick={() => listAction("unmute", row.handle)}>Unmute</button>}
                            </div>
                        </li>)}
                    </ul>
                    {list.phase === "ready" && list.nextAfter && <button type="button" className="cw-social-button" disabled={busy} onClick={() => chooseList(list.kind, list.nextAfter)}>Load more <ArrowRight size={16} aria-hidden="true" /></button>}
                </article>
            </div>}
        </div>}
    </section>;
}

function TargetCard({ target, busy, confirmBlock, onConfirmBlock, onFollow, onUnfollow, onBlock, onMute, onReport }) {
    const self = target.relationship === "SELF";
    return <div className="cw-social-target">
        <div className="cw-social-target-top">
            <div className="cw-social-avatar cw-social-large-avatar" aria-hidden="true">{initials(target.displayName)}</div>
            <div><h3>{target.displayName}</h3><p>@{target.handle}</p></div>
        </div>
        <div className="cw-social-target-state"><UserRound size={15} aria-hidden="true" /> {relationLabel[target.relationship]} <span>{target.visibility === "PRIVATE" ? "Private" : "Public"}</span></div>
        {target.bio !== null ? <>
            {target.bio && <p className="cw-social-bio">{target.bio}</p>}
            <p><strong>{target.followers}</strong> followers · <strong>{target.following}</strong> following</p>
        </> : <p>Private details are visible only to approved followers.</p>}
        {!self && <>
            <div className="cw-social-actions">
                {target.relationship === "NONE"
                    ? <button type="button" className="cw-social-button cw-social-primary" disabled={busy} onClick={onFollow}>{target.visibility === "PRIVATE" ? "Request follow" : "Follow"}</button>
                    : <button type="button" className="cw-social-button" disabled={busy} onClick={onUnfollow}>{target.relationship === "PENDING" ? "Cancel request" : "Unfollow"}</button>}
                <button type="button" className="cw-social-button" disabled={busy} onClick={onMute}>Mute</button>
                <button type="button" className="cw-social-button" disabled={busy} onClick={onReport}>Report</button>
                <button type="button" className="cw-social-button" disabled={busy} onClick={() => onConfirmBlock(true)}>Block</button>
            </div>
            {confirmBlock && <div className="cw-social-report"><p>Block this profile and remove follows in both directions? Unblocking will not restore them.</p>
                <div className="cw-social-actions"><button type="button" className="cw-social-button cw-social-danger" disabled={busy} onClick={onBlock}>Confirm block</button>
                    <button type="button" className="cw-social-button" disabled={busy} onClick={() => onConfirmBlock(false)}>Cancel</button></div>
            </div>}
        </>}
    </div>;
}
