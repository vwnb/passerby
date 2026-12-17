"use client";

import { FormEvent, useEffect, useRef, useState } from "react";

type Person = { id: string; displayName: string; descriptors: string; context: string; mutuallyRecognized: boolean; recognizedName?: string | null; recognizedAt?: string | null };
type Match = { id: string; displayName: string; descriptors: string; score: number; matchedTerms: string[]; source: "address-book" | "discovery"; handle?: string };
type CallingCard = { handle: string; displayName: string; descriptors: string; context: string; discoverable: boolean };
type ConnectionRequest = { id: string; entryId: string | null; status: string; createdAt: string; senderHandle?: string; senderName?: string; senderDescriptors?: string; senderContext?: string; recipientHandle?: string; recipientName?: string };

const identityPhrases = [
  "remember-me-again",
  "somewhere-still-nearby",
  "together-as-usual",
  "come-find-me",
  "stay-a-little",
  "meet-me-later",
  "you-know-where",
  "save-me-a-seat",
  "tell-me-again",
  "dont-be-a-stranger",
  "see-you-soon",
  "come-over-sometime",
  "just-between-us",
  "thought-of-you",
  "one-more-minute",
  "leave-the-light-on",
  "keep-me-posted",
  "maybe-next-time",
  "same-place-again",
  "shall-we-again",
  "if-youre-around",
  "whenever-you-like",
  "wish-you-were-here",
  "you-and-me",
  "until-next-time",
  "back-before-long",
  "meet-me-halfway",
  "call-me-sometime",
  "where-were-we",
  "as-if-no-time",
  "pick-up-wherever",
  "just-around-here",
  "not-so-far",
  "you-remember-that",
  "like-old-times",
  "stay-for-tea",
  "one-of-these-days",
  "i-know-a-place",
  "when-youre-free",
  "dont-forget-me",
];

function suggestIdentity() {
  return identityPhrases[Math.floor(Math.random() * identityPhrases.length)];
}

export default function Home() {
  const [user, setUser] = useState<{ email: string } | null>(null);
  const [people, setPeople] = useState<Person[]>([]);
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [identity, setIdentity] = useState("");
  const [callingCard, setCallingCard] = useState<CallingCard | null>(null);
  const [cardName, setCardName] = useState("");
  const [cardDescriptors, setCardDescriptors] = useState("");
  const [cardContext, setCardContext] = useState("");
  const [cardDiscoverable, setCardDiscoverable] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [descriptors, setDescriptors] = useState("");
  const [context, setContext] = useState("");
  const [request, setRequest] = useState("");
  const [asserted, setAsserted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<"login" | "register">("register");
  const [incomingRequests, setIncomingRequests] = useState<ConnectionRequest[]>([]);
  const [outgoingRequests, setOutgoingRequests] = useState<ConnectionRequest[]>([]);
  const [hasNewCorrespondence, setHasNewCorrespondence] = useState(false);
  const requestSnapshot = useRef<string | null>(null);
  const [requestPersonId, setRequestPersonId] = useState("");
  const [recipientHandle, setRecipientHandle] = useState("");

  async function api(url: string, options?: RequestInit) {
    const response = await fetch(url, { ...options, headers: { "Content-Type": "application/json", ...options?.headers } });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Request failed.");
    return data;
  }

  async function loadConnectionRequests() {
    try {
      const data = await api("/api/connections/requests");
      requestSnapshot.current = JSON.stringify({ incoming: data.incoming.map((item: ConnectionRequest) => [item.id, item.status]), outgoing: data.outgoing.map((item: ConnectionRequest) => [item.id, item.status]) });
      setIncomingRequests(data.incoming);
      setOutgoingRequests(data.outgoing);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load connection requests.");
    }
  }

  async function refresh() {
    try {
      const [data] = await Promise.all([api("/api/people"), loadConnectionRequests()]);
      setPeople(data.people);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load directory.");
    }
  }

  function clearCallingCardDraft() {
    setCallingCard(null);
    setCardDiscoverable(false);
    setIdentity(suggestIdentity());
    setCardName("");
    setCardDescriptors("");
    setCardContext("");
  }

  async function loadCallingCard() {
    clearCallingCardDraft();
    try {
      const data = await api("/api/card");
      setCallingCard(data.card);
      if (data.card) {
        setIdentity(data.card.handle);
        setCardName(data.card.displayName);
        setCardDescriptors(data.card.descriptors);
        setCardContext(data.card.context || "");
        setCardDiscoverable(Boolean(data.card.discoverable));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load calling card.");
    }
  }

  useEffect(() => {
    setIdentity(suggestIdentity());
    fetch("/api/people").then(async (r) => {
      if (r.ok) {
        const data = await r.json();
        setPeople(data.people);
        setUser({ email: "signed-in" });
        await loadCallingCard();
        await loadConnectionRequests();
      }
    }).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!user) return;
    let active = true;
    let inFlight = false;

    async function pollConnectionRequests() {
      if (!active || document.visibilityState !== "visible" || inFlight) return;
      inFlight = true;
      try {
        const data = await api("/api/connections/requests");
        if (!active) return;
        const previous = requestSnapshot.current;
        const next = JSON.stringify({
          incoming: data.incoming.map((item: ConnectionRequest) => [item.id, item.status]),
          outgoing: data.outgoing.map((item: ConnectionRequest) => [item.id, item.status]),
        });

        if (previous !== null && previous !== next) {
          const knownPending = new Set(
            (JSON.parse(previous).incoming as [string, string][])
              .filter(([, status]) => status === "pending")
              .map(([id]) => id),
          );
          if (data.incoming.some((item: ConnectionRequest) => item.status === "pending" && !knownPending.has(item.id))) {
            setHasNewCorrespondence(true);
          }
        }

        if (previous !== next) {
          requestSnapshot.current = next;
          setIncomingRequests(data.incoming);
          setOutgoingRequests(data.outgoing);
        }
      } catch {
        // A transient polling failure should not interrupt the correspondence UI.
      } finally {
        inFlight = false;
      }
    }

    void pollConnectionRequests();
    const interval = window.setInterval(pollConnectionRequests, 3000);
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") void pollConnectionRequests();
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      active = false;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [user]);

  async function authenticate(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const data = await api(`/api/auth/${mode}`, { method: "POST", body: JSON.stringify({ email, password }) });
      setUser(data.user); await refresh(); await loadCallingCard();
    } catch (e) { setError(e instanceof Error ? e.message : "Authentication failed."); }
    finally { setBusy(false); }
  }

  async function saveCallingCard(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const data = await api("/api/card", { method: "PUT", body: JSON.stringify({ handle: identity, displayName: cardName, descriptors: cardDescriptors, context: cardContext, discoverable: cardDiscoverable }) });
      setCallingCard(data.card);
      setIdentity(data.card.handle);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save calling card."); }
    finally { setBusy(false); }
  }

  async function addPerson(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      await api("/api/people", { method: "POST", body: JSON.stringify({ displayName, descriptors, context, relationshipConfirmed: asserted }) });
      setDisplayName(""); setDescriptors(""); setContext(""); setAsserted(false); await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not add person."); }
    finally { setBusy(false); }
  }

  async function findPerson(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setMatches(null);
    try { const data = await api("/api/route", { method: "POST", body: JSON.stringify({ request }) }); setMatches(data.matches); }
    catch (e) { setError(e instanceof Error ? e.message : "Matching failed."); }
    finally { setBusy(false); }
  }

  async function sendDiscoveredRequest(handle: string) {
    setBusy(true); setError("");
    try {
      await api("/api/connections/requests", { method: "POST", body: JSON.stringify({ recipientHandle: handle }) });
      await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not request an introduction."); }
    finally { setBusy(false); }
  }

  async function sendConnectionRequest(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      await api("/api/connections/requests", { method: "POST", body: JSON.stringify({ entryId: requestPersonId, recipientHandle }) });
      setRecipientHandle("");
      await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not send connection request."); }
    finally { setBusy(false); }
  }

  async function respondToRequest(id: string, action: "accept" | "decline") {
    setBusy(true); setError("");
    try {
      await api(`/api/connections/requests/${id}`, { method: "POST", body: JSON.stringify({ action }) });
      await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not respond to connection request."); }
    finally { setBusy(false); }
  }

  async function removePerson(id: string) {
    if (!confirm("Remove this relationship from your directory?")) return;
    try { await api(`/api/people/${id}`, { method: "DELETE" }); await refresh(); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not remove entry."); }
  }

  async function logout() {
    await api("/api/auth/logout", { method: "POST" });
    setUser(null);
    setPeople([]);
    setMatches(null);
    clearCallingCardDraft();
    setIncomingRequests([]);
    setOutgoingRequests([]);
    requestSnapshot.current = null;
    setHasNewCorrespondence(false);
    setRequestPersonId("");
    setRecipientHandle("");
    setRequest("");
  }

  return <main className="shell">
    <header className="topbar"><span className="topnote">A PRIVATE CORRESPONDENCE SOCIETY</span>{user && <button className="quiet-button" onClick={logout}>Sign out</button>}</header>
    {!user ? <section className="auth-layout">
      <div className="intro"><h1>Some connections<br/>deserve to be kept.</h1><p className="lede">A private address book for people already within your circle of correspondence. No public roll of names. No open directory.</p><div className="identity"><span className="eyebrow">YOUR CALLING CARD</span><strong>{identity || "…"}</strong><button onClick={() => setIdentity(suggestIdentity())} aria-label="Generate another handle">↻</button></div></div>
      <form className="panel auth-panel" onSubmit={authenticate}><p className="eyebrow">{mode === "register" ? "OPEN YOUR CORRESPONDENCE BOOK" : "A PLEASURE TO HAVE YOU BACK"}</p><h2>{mode === "register" ? "Begin with your own circle." : "Return to your correspondence."}</h2><label>Email<input type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)}/></label><label>Password<input type="password" required minLength={mode === "register" ? 12 : 1} autoComplete={mode === "register" ? "new-password" : "current-password"} value={password} onChange={e => setPassword(e.target.value)}/></label><button className="primary" disabled={busy}>{busy ? "Working…" : mode === "register" ? "Begin correspondence" : "Sign in"}</button><p className="switch">{mode === "register" ? "Already have an account?" : "New to Passerby?"} <button type="button" onClick={() => setMode(mode === "register" ? "login" : "register")}>{mode === "register" ? "Sign in" : "Create account"}</button></p><p className="fineprint">Passwords are stored as salted scrypt hashes. Your address book is private to your account.</p></form>
    </section> : <section className="workspace">
      <div className="workspace-head"><div><p className="eyebrow">YOUR CORRESPONDENCE BOOK</p><h1>People within your reach.</h1><p className="lede">Only people you have a genuine communication relationship with belong in this book.</p></div><div className="count"><strong>{people.length.toString().padStart(2,"0")}</strong><span>NAMES</span></div></div>
      <section className="panel calling-card-panel">
        <p className="eyebrow">YOUR OWN IDENTITY</p><h2>Your calling card.</h2>
        <p className="subtle">This belongs to your account, not your address book. Keep it current and share its details only with people you choose. It does not publish you in a directory.</p>
        <form onSubmit={saveCallingCard} className="stack">
          <label>Your phrase<input required maxLength={80} pattern="[a-z0-9]+(-[a-z0-9]+)*" value={identity} onChange={e => setIdentity(e.target.value)} /><span className="optional">A memorable handle. You can change it at any time.</span></label>
          <label>Your name<input required maxLength={120} value={cardName} onChange={e => setCardName(e.target.value)} placeholder="How people know you" /></label>
          <label>How you may be found<input required maxLength={1000} value={cardDescriptors} onChange={e => setCardDescriptors(e.target.value)} placeholder="Work, organisation, interests, or useful details" /></label>
          <label>A note <span className="optional">OPTIONAL</span><textarea maxLength={1000} value={cardContext} onChange={e => setCardContext(e.target.value)} placeholder="Additional context you choose to share" /></label>
          <label className="check"><input type="checkbox" checked={cardDiscoverable} onChange={e => setCardDiscoverable(e.target.checked)} /> Let people find this calling card when they look for an introduction. This shares the name and details above with signed-in Passerby members. It does not add anyone to my address book.</label>
          <button className="primary" disabled={busy}>Save my calling card</button>
        </form>
        {callingCard && <p className="fineprint">Saved to this account. It is not automatically added to anyone else's book.</p>}
      </section>
      <div className="columns"><section className="panel"><p className="eyebrow">01 / MAKE AN ENTRY</p><h2>Someone worth keeping in touch with.</h2><p className="subtle">An entry records that you already have a legitimate line of communication with this person. It does not verify identity, grant consent, or confer authority.</p><form onSubmit={addPerson} className="stack"><label>Name as you know them<input required maxLength={120} value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder="A familiar name or introduction"/></label><label>How they may be found<input required maxLength={1000} value={descriptors} onChange={e => setDescriptors(e.target.value)} placeholder="Work, organisation, interests, or other useful details"/></label><label>A note for your own reference <span className="optional">OPTIONAL</span><textarea maxLength={1000} value={context} onChange={e => setContext(e.target.value)} placeholder="Anything that may help distinguish them"/></label><label className="check"><input type="checkbox" checked={asserted} onChange={e => setAsserted(e.target.checked)}/> I have a legitimate communication relationship with this person.</label><button className="primary" disabled={busy || !asserted}>Enter in the address book</button></form></section>
      <section className="panel"><p className="eyebrow">02 / FIND AN INTRODUCTION</p><h2>Who are you hoping to reach?</h2><p className="subtle">Look through your own address book and discover people who have chosen to make their calling cards findable. Finding someone does not add them to your book or establish a relationship.</p><form onSubmit={findPerson} className="stack"><label>Who are you hoping to find?<textarea required minLength={3} maxLength={2000} value={request} onChange={e => setRequest(e.target.value)} placeholder="Someone working on industrial robot safety, ideally with experience in…"/></label><button className="secondary" disabled={busy}>Look through the book <span>↗</span></button></form>{matches && <div className="results"><p className="eyebrow">POSSIBLE INTRODUCTIONS · LOCAL KEYWORD MATCHING</p>{matches.length ? matches.map(match => <article className="match" key={`${match.source}-${match.id}`}><div><strong>{match.displayName}</strong><p>{match.descriptors}</p><small>{match.source === "discovery" ? "Discoverable calling card" : "Already in your address book"} · Matched: {match.matchedTerms.join(", ") || "—"}</small>{match.source === "discovery" && match.handle && <button type="button" className="primary discovery-action" disabled={busy} onClick={() => sendDiscoveredRequest(match.handle!)}>Request an introduction</button>}</div><b>{Math.round(match.score * 100)}%</b></article>) : <p className="subtle">No matching address-book entries or discoverable calling cards were found.</p>}<p className="fineprint">A likely connection is not proof of identity, permission, or availability. A request only creates address-book entries if the recipient accepts.</p></div>}</section></div>
      <section className="panel recognition-panel">
        <p className="eyebrow">03 / MAKE A CONNECTION</p><h2>Put two address books in touch.</h2>
        <p className="subtle">Choose someone already in your book and enter the exact calling-card phrase they shared with you. No public directory or search is involved. The recipient must accept before either address book is updated.</p>
        <form onSubmit={sendConnectionRequest} className="stack">
          <label>Someone in your address book<select required value={requestPersonId} onChange={e => setRequestPersonId(e.target.value)}><option value="">Choose an entry</option>{people.filter(person => !person.mutuallyRecognized).map(person => <option key={person.id} value={person.id}>{person.displayName}</option>)}</select></label>
          <label>Their calling-card phrase<input required maxLength={80} pattern="[a-z0-9]+(-[a-z0-9]+)*" value={recipientHandle} onChange={e => setRecipientHandle(e.target.value)} placeholder="The exact phrase they shared" /></label>
          <button className="primary" disabled={busy || !requestPersonId || !recipientHandle.trim()}>Send connection request</button>
        </form>
        {hasNewCorrespondence && <p className="fineprint" role="status">New correspondence has arrived. <button type="button" className="quiet-button" onClick={() => setHasNewCorrespondence(false)}>Dismiss</button></p>}
        {incomingRequests.length > 0 && <div className="results"><p className="eyebrow">REQUESTS RECEIVED</p>{incomingRequests.map(item => <article className="match" key={item.id}><div><strong>{item.senderName}</strong><p>{item.senderDescriptors}</p><small>{item.senderHandle}</small>{item.senderContext && <p>{item.senderContext}</p>}<div className="request-actions"><button className="primary" disabled={busy} onClick={() => respondToRequest(item.id, "accept")}>Accept · recognize each other</button><button className="remove" disabled={busy} onClick={() => respondToRequest(item.id, "decline")}>Decline</button></div></div></article>)}</div>}
        {outgoingRequests.length > 0 && <div className="results"><p className="eyebrow">REQUESTS SENT</p>{outgoingRequests.map(item => <p className="fineprint" key={item.id}>{item.recipientName} · {item.status}</p>)}</div>}
      </section>
      <section className="directory"><div className="directory-head"><p className="eyebrow">04 / THE ADDRESS BOOK</p><span>{people.length} IN YOUR BOOK {people.length === 1 ? "RELATIONSHIP" : "RELATIONSHIPS"}</span></div>{people.length ? <div className="people">{people.map(person => <article className="person" key={person.id}><div><h3>{person.displayName}</h3>{person.mutuallyRecognized && person.recognizedName && <p className="fineprint">Their calling-card name: {person.recognizedName}</p>}<p>{person.descriptors}</p>{person.context && <small>{person.context}</small>}{person.mutuallyRecognized ? <p className="fineprint">Mutually recognized</p> : <p className="fineprint">{outgoingRequests.some(item => item.entryId === person.id && item.status === "pending") ? "Connection request sent" : "Not yet mutually recognized"}</p>}</div><button className="remove" onClick={() => removePerson(person.id)}>Remove</button></article>)}</div> : <p className="empty">The book is empty. Begin with someone you already know how to reach.</p>}</section>
    </section>}
    {error && <div className="error" role="alert">{error}<button onClick={() => setError("")}>×</button></div>}
    <footer><span>PASSERBY / BY PRIVATE INTRODUCTION</span><span>CLASSIFICATION ≠ AUTHORIZATION</span></footer>
  </main>;
}
