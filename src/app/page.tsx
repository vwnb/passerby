"use client";

import { FormEvent, useEffect, useState } from "react";

type Person = { id: string; displayName: string; descriptors: string; context: string; mutuallyRecognized: boolean; recognizedAt?: string | null };
type Match = { id: string; displayName: string; descriptors: string; score: number; matchedTerms: string[] };
type CallingCard = { handle: string; displayName: string; descriptors: string; context: string };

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
  const [activeInvite, setActiveInvite] = useState<{ personId: string; code: string; expiresAt: string } | null>(null);
  const [claimCode, setClaimCode] = useState("");
  const [claimMessage, setClaimMessage] = useState("");

  async function api(url: string, options?: RequestInit) {
    const response = await fetch(url, { ...options, headers: { "Content-Type": "application/json", ...options?.headers } });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Request failed.");
    return data;
  }

  async function refresh() {
    try {
      const data = await api("/api/people");
      setPeople(data.people);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load directory.");
    }
  }

  function clearCallingCardDraft() {
    setCallingCard(null);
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
      }
    }).catch(() => undefined);
  }, []);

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
      const data = await api("/api/card", { method: "PUT", body: JSON.stringify({ handle: identity, displayName: cardName, descriptors: cardDescriptors, context: cardContext }) });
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

  async function invitePerson(id: string) {
    setBusy(true); setError(""); setActiveInvite(null);
    try {
      const data = await api(`/api/people/${id}/invite`, { method: "POST" });
      setActiveInvite({ personId: id, code: data.code, expiresAt: data.expiresAt });
    } catch (e) { setError(e instanceof Error ? e.message : "Could not create invitation."); }
    finally { setBusy(false); }
  }

  async function claimInvitation(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setClaimMessage("");
    try {
      const data = await api("/api/claims", { method: "POST", body: JSON.stringify({ code: claimCode }) });
      setClaimCode("");
      setClaimMessage(data.message);
      await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not claim invitation."); }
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
    setActiveInvite(null);
    setClaimCode("");
    setClaimMessage("");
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
          <button className="primary" disabled={busy}>Save my calling card</button>
        </form>
        {callingCard && <p className="fineprint">Saved to this account. It is not automatically added to anyone else's book.</p>}
      </section>
      <div className="columns"><section className="panel"><p className="eyebrow">01 / MAKE AN ENTRY</p><h2>Someone worth keeping in touch with.</h2><p className="subtle">An entry records that you already have a legitimate line of communication with this person. It does not verify identity, grant consent, or confer authority.</p><form onSubmit={addPerson} className="stack"><label>Name as you know them<input required maxLength={120} value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder="A familiar name or introduction"/></label><label>How they may be found<input required maxLength={1000} value={descriptors} onChange={e => setDescriptors(e.target.value)} placeholder="Work, organisation, interests, or other useful details"/></label><label>A note for your own reference <span className="optional">OPTIONAL</span><textarea maxLength={1000} value={context} onChange={e => setContext(e.target.value)} placeholder="Anything that may help distinguish them"/></label><label className="check"><input type="checkbox" checked={asserted} onChange={e => setAsserted(e.target.checked)}/> I have a legitimate communication relationship with this person.</label><button className="primary" disabled={busy || !asserted}>Enter in the address book</button></form></section>
      <section className="panel"><p className="eyebrow">02 / FIND AN INTRODUCTION</p><h2>Who are you hoping to reach?</h2><p className="subtle">Tell us who you have in mind. This searches only your own address book using local keyword matching. It does not search for your own calling card or discover people outside your book.</p><form onSubmit={findPerson} className="stack"><label>Who are you hoping to find?<textarea required minLength={3} maxLength={2000} value={request} onChange={e => setRequest(e.target.value)} placeholder="Someone working on industrial robot safety, ideally with experience in…"/></label><button className="secondary" disabled={busy}>Look through the book <span>↗</span></button></form>{matches && <div className="results"><p className="eyebrow">POSSIBLE CONNECTIONS · LOCAL KEYWORD MATCHING</p>{matches.length ? matches.map(match => <article className="match" key={match.id}><div><strong>{match.displayName}</strong><p>{match.descriptors}</p><small>Matched: {match.matchedTerms.join(", ") || "—"}</small></div><b>{Math.round(match.score * 100)}%</b></article>) : <p className="subtle">No entry in your address book matched that description. Passerby does not search a global directory.</p>}<p className="fineprint">A likely connection is not proof of identity, permission, or availability.</p></div>}</section></div>
      <section className="panel recognition-panel">
        <p className="eyebrow">03 / RECOGNIZE YOURSELF</p><h2>Someone has a place for you.</h2>
        <p className="subtle">If someone has made an entry for you, ask them to share its one-time invitation code. Entering it confirms that the entry represents your account. If both address books contain an entry for the other person, repeat the exchange in reverse to recognize both entries. No public lookup is involved.</p>
        <form onSubmit={claimInvitation} className="stack">
          <label>Invitation code<input required minLength={20} maxLength={100} value={claimCode} onChange={e => setClaimCode(e.target.value)} placeholder="Paste the private code you received" /></label>
          <button className="primary" disabled={busy || claimCode.trim().length < 20}>This person is me</button>
        </form>
        {claimMessage && <p className="fineprint">{claimMessage}</p>}
      </section>
      <section className="directory"><div className="directory-head"><p className="eyebrow">04 / THE ADDRESS BOOK</p><span>{people.length} IN YOUR BOOK {people.length === 1 ? "RELATIONSHIP" : "RELATIONSHIPS"}</span></div>{people.length ? <div className="people">{people.map(person => <article className="person" key={person.id}><div><h3>{person.displayName}</h3><p>{person.descriptors}</p>{person.context && <small>{person.context}</small>}{person.mutuallyRecognized ? <p className="fineprint">Mutually recognized</p> : <button className="remove" disabled={busy} onClick={() => invitePerson(person.id)}>Prepare private invitation</button>}{activeInvite?.personId === person.id && <div className="invite-code"><p className="fineprint">Share this code with {person.displayName}. It can be used once and expires {new Date(activeInvite.expiresAt).toLocaleString()}.</p><code>{activeInvite.code}</code><button className="remove" onClick={() => navigator.clipboard.writeText(activeInvite.code)}>Copy invitation code</button></div>}</div><button className="remove" onClick={() => removePerson(person.id)}>Remove</button></article>)}</div> : <p className="empty">The book is empty. Begin with someone you already know how to reach.</p>}</section>
    </section>}
    {error && <div className="error" role="alert">{error}<button onClick={() => setError("")}>×</button></div>}
    <footer><span>PASSERBY / BY PRIVATE INTRODUCTION</span><span>CLASSIFICATION ≠ AUTHORIZATION</span></footer>
  </main>;
}
