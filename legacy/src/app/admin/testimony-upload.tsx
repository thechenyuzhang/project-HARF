"use client";

import { useState, type FormEvent } from "react";
import { client, errorMessage } from "@/lib/amplify";
import { LANGUAGES, LIMITS } from "@/lib/harf";
import { Notice, inputClass, primaryButton } from "./ui";

export function TestimonyUpload({ onReview }: { onReview: (id: string) => void }) {
  const [text, setText] = useState("");
  const [research, setResearch] = useState(false);
  const [publish, setPublish] = useState(false);
  const [named, setNamed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<{ testimonyId: string; participantCode: string } | null>(null);

  function replaceText(value: string) {
    setText(value);
    setResearch(false);
    setPublish(false);
    setNamed(false);
    setError("");
  }

  async function loadFile(file: File) {
    setBusy(true);
    try {
      if (!/\.txt$/i.test(file.name) || file.size > 4 * LIMITS.testimonyMax) throw new Error();
      const value = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
      if (!value.trim() || value.includes("\0")) throw new Error();
      replaceText(value);
    } catch {
      setError("Choose a nonempty UTF-8 .txt file up to 80 KB, or paste the text below.");
    } finally {
      setBusy(false);
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !research) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const { data, errors } = await client.mutations.importTestimony({
        text: text.trim(), title: String(form.get("title")).trim() || undefined,
        language: String(form.get("language")) || undefined,
        consentResearch: research, consentPublish: publish, consentNamedCredit: named,
        creditName: named ? String(form.get("creditName")).trim() : undefined,
      }, { authMode: "userPool" });
      if (!data || errors?.length) throw new Error(errorMessage(errors, "Could not confirm the upload."));
      setReceipt(data);
      replaceText("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed. Check Testimonies before trying again.");
    } finally {
      setBusy(false);
    }
  }

  if (receipt) return (
    <div className="max-w-2xl space-y-5">
      <Notice kind="ok">Saved privately. You can manage publication in Testimonies.</Notice>
      <p>Keep this participant code for the contributor. It is shown only once.</p>
      <code className="block text-lg">{receipt.participantCode}</code>
      <button className={primaryButton} onClick={() => onReview(receipt.testimonyId)}>Open testimony</button>
      <button className="ml-4 text-sm underline" onClick={() => setReceipt(null)}>Upload another</button>
    </div>
  );

  const length = text.trim().length;
  return (
    <form className="max-w-2xl space-y-5" onSubmit={save}>
      <h2 className="font-serif text-2xl">Upload a testimony</h2>
      <p className="text-sm text-muted">Add one contribution collected outside HARF. Check the original carefully. Once saved, it cannot be edited.</p>
      <fieldset disabled={busy} className="space-y-5 text-sm">
        <label className="block">Import text from a UTF-8 .txt file (optional)
          <input type="file" accept=".txt,text/plain" className="mt-2 block max-w-full" onChange={e => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file && (!text || window.confirm("Replace the current text with this file?"))) void loadFile(file);
          }} />
        </label>
        <label className="block">Original testimony
          <textarea required rows={9} className={inputClass} placeholder="Paste or type the testimony here" value={text} onChange={e => replaceText(e.target.value)} />
          <span className="text-xs text-muted">{length.toLocaleString()} characters (20 to 20,000)</span>
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label>Title (optional)<input className={inputClass} name="title" maxLength={LIMITS.shortField} /></label>
          <label>Language<select name="language" className={inputClass}>
            <option value="">Unspecified</option>
            {LANGUAGES.map(l => <option key={l.code} value={l.code}>{l.label}</option>)}
          </select></label>
        </div>
        <fieldset className="space-y-3 border-t border-rule pt-4">
          <legend className="font-medium">Contributor permissions</legend>
          <label className="block"><input required type="checkbox" checked={research} onChange={e => setResearch(e.target.checked)} /> The contributor agreed to storage and research use (required).</label>
          <label className="block"><input type="checkbox" checked={publish} onChange={e => { setPublish(e.target.checked); setNamed(false); }} /> The contributor authorized publication of the full text.</label>
          {publish && <label className="block"><input type="checkbox" checked={named} onChange={e => setNamed(e.target.checked)} /> The contributor agreed in writing to be named.</label>}
          {named && <label className="block">Public byline<input required name="creditName" maxLength={LIMITS.shortField} className={inputClass} /></label>}
        </fieldset>
        <button type="submit" disabled={!research || length < LIMITS.testimonyMin || length > LIMITS.testimonyMax} className={primaryButton}>
          {busy ? "Working…" : "Save privately"}
        </button>
      </fieldset>
      {error && <Notice kind="error">{error}</Notice>}
    </form>
  );
}
