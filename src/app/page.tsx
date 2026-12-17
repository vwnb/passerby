"use client";

import { FormEvent, useEffect, useState } from "react";

type Person = { id: string; displayName: string; descriptors: string; context: string };
type Match = { id: string; displayName: string; descriptors: string; score: number; matchedTerms: string[] };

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

  useEffect(() => {
    setIdentity(suggestIdentity());
    fetch("/api/people").then(async (r) => {
      if (r.ok) {
        const data = await r.json();
        setPeople(data.people);
        setUser({ email: "signed-in" });
      }
    }).catch(() => undefined);
  }, []);

  async function authenticate(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const data = await api(`/api/auth/${mode}`, { method: "POST", body: JSON.stringify({ email, password }) });
      setUser(data.user); await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Authentication failed."); }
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

  async function removePerson(id: string) {
    if (!confirm("Remove this relationship from your directory?")) return;
    try { await api(`/api/people/${id}`, { method: "DELETE" }); await refresh(); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not remove entry."); }
  }

  async function logout() {
    await api("/api/auth/logout", { method: "POST" });
    setUser(null); setPeople([]); setMatches(null);
  }

  return <main className="shell">
    <header className="topbar"><span className="topnote">PRIVATE REACHABILITY DIRECTORY</span>{user && <button className="quiet-button" onClick={logout}>Sign out</button>}</header>
    {!user ? <section className="auth-layout">
      <div className="intro"><h1>Reach someone<br/>through someone.</h1><p className="lede">A private directory of people you have a legitimate communication relationship with. No global identity registry. No open routing table.</p><div className="identity"><span className="eyebrow">YOUR DESCRIPTIVE HANDLE</span><strong>{identity || "…"}</strong><button onClick={() => setIdentity(suggestIdentity())} aria-label="Generate another handle">↻</button></div></div>
      <form className="panel auth-panel" onSubmit={authenticate}><p className="eyebrow">{mode === "register" ? "CREATE A PRIVATE DIRECTORY" : "WELCOME BACK"}</p><h2>{mode === "register" ? "Start with your own circle." : "Open your directory."}</h2><label>Email<input type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)}/></label><label>Password<input type="password" required minLength={mode === "register" ? 12 : 1} autoComplete={mode === "register" ? "new-password" : "current-password"} value={password} onChange={e => setPassword(e.target.value)}/></label><button className="primary" disabled={busy}>{busy ? "Working…" : mode === "register" ? "Create directory" : "Sign in"}</button><p className="switch">{mode === "register" ? "Already have an account?" : "New to Passerby?"} <button type="button" onClick={() => setMode(mode === "register" ? "login" : "register")}>{mode === "register" ? "Sign in" : "Create account"}</button></p><p className="fineprint">Passwords are stored as salted scrypt hashes. Your directory is private to your account.</p></form>
    </section> : <section className="workspace">
      <div className="workspace-head"><div><p className="eyebrow">YOUR PRIVATE DIRECTORY</p><h1>People you can reach.</h1><p className="lede">Only relationships you explicitly assert appear here.</p></div><div className="count"><strong>{people.length.toString().padStart(2,"0")}</strong><span>ENTRIES</span></div></div>
      <div className="columns"><section className="panel"><p className="eyebrow">01 / ADD A RELATIONSHIP</p><h2>“This person is mine.”</h2><p className="subtle">A relationship assertion means you have a legitimate communication relationship. It does not establish identity, consent, or authority.</p><form onSubmit={addPerson} className="stack"><label>Name<input required maxLength={120} value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder="How you know them"/></label><label>Descriptive identity<input required maxLength={1000} value={descriptors} onChange={e => setDescriptors(e.target.value)} placeholder="Role, organisation, expertise, context"/></label><label>Additional context <span className="optional">OPTIONAL</span><textarea maxLength={1000} value={context} onChange={e => setContext(e.target.value)} placeholder="Useful distinctions for matching"/></label><label className="check"><input type="checkbox" checked={asserted} onChange={e => setAsserted(e.target.checked)}/> I have a legitimate communication relationship with this person.</label><button className="primary" disabled={busy || !asserted}>Add to my directory</button></form></section>
      <section className="panel"><p className="eyebrow">02 / FIND A ROUTE</p><h2>Who might help?</h2><p className="subtle">Describe the person you need. Matching only searches your directory; it cannot add people or authorize contact.</p><form onSubmit={findPerson} className="stack"><label>What kind of person are you trying to reach?<textarea required minLength={3} maxLength={2000} value={request} onChange={e => setRequest(e.target.value)} placeholder="Someone working on industrial robot safety, ideally with experience in…"/></label><button className="secondary" disabled={busy}>Find a match <span>↗</span></button></form>{matches && <div className="results"><p className="eyebrow">MATCH RESULTS · LOCAL KEYWORD BASELINE</p>{matches.length ? matches.map(match => <article className="match" key={match.id}><div><strong>{match.displayName}</strong><p>{match.descriptors}</p><small>Matched: {match.matchedTerms.join(", ") || "—"}</small></div><b>{Math.round(match.score * 100)}%</b></article>) : <p className="subtle">No candidate met the relevance threshold.</p>}<p className="fineprint">Suggestions are not proof of relevance, permission, or availability.</p></div>}</section></div>
      <section className="directory"><div className="directory-head"><p className="eyebrow">03 / YOUR ENTRIES</p><span>{people.length} PRIVATE {people.length === 1 ? "RELATIONSHIP" : "RELATIONSHIPS"}</span></div>{people.length ? <div className="people">{people.map(person => <article className="person" key={person.id}><div><h3>{person.displayName}</h3><p>{person.descriptors}</p>{person.context && <small>{person.context}</small>}</div><button className="remove" onClick={() => removePerson(person.id)}>Remove</button></article>)}</div> : <p className="empty">Your directory is empty. Add someone you already know how to reach.</p>}</section>
    </section>}
    {error && <div className="error" role="alert">{error}<button onClick={() => setError("")}>×</button></div>}
    <footer><span>PASSERBY / PRIVATE BY DEFAULT</span><span>CLASSIFICATION ≠ AUTHORIZATION</span></footer>
  </main>;
}
