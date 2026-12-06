"use client";

import { useState } from "react";
import { collection, doc, setDoc, addDoc, updateDoc, deleteDoc, serverTimestamp } from "firebase/firestore";
import { db, isFirebaseConfigured } from "@/lib/firebase";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Pencil, Archive, ArchiveRestore, Trash2, Search, Loader2 } from "lucide-react";
import { showToast } from "@/lib/showToast";

const EMPTY_FORM = {
  title: "",
  description: "",
  genre: "",
  releaseYear: new Date().getFullYear(),
  duration: "",
  rating: "",
  language: "Hindi",
  posterUrl: "",
  bannerUrl: "",
  trailerUrl: "",
  storageProvider: "direct",
  videoKey: "",
  subtitleUrl: "",
  singlePrice: 9,
  comboPrice: 15,
  isFeatured: false,
  status: "active",
};

export default function AdminMoviesTab({ movies }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const resetForm = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
  };

  const handleEdit = (movie) => {
    setEditingId(movie.id);
    setForm({
      ...EMPTY_FORM,
      ...movie,
      genre: Array.isArray(movie.genre) ? movie.genre.join(", ") : movie.genre || "",
      releaseYear: movie.releaseYear || new Date().getFullYear(),
      singlePrice: movie.singlePrice ?? 9,
      comboPrice: movie.comboPrice ?? 15,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isFirebaseConfigured || !db) {
      showToast({
        title: "Database not configured",
        description: "Movie management is unavailable right now.",
        variant: "destructive",
      });
      return;
    }
    setBusy(true);
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        genre: form.genre.split(",").map((g) => g.trim()).filter(Boolean),
        releaseYear: Number(form.releaseYear) || new Date().getFullYear(),
        duration: form.duration.trim(),
        rating: form.rating.trim(),
        language: form.language.trim(),
        posterUrl: form.posterUrl.trim(),
        bannerUrl: form.bannerUrl.trim(),
        trailerUrl: form.trailerUrl.trim(),
        storageProvider: form.storageProvider,
        videoKey: form.videoKey.trim(),
        subtitleUrl: form.subtitleUrl.trim(),
        singlePrice: Number(form.singlePrice) || 9,
        comboPrice: Number(form.comboPrice) || 15,
        isFeatured: form.isFeatured,
        status: form.status,
      };

      if (!payload.title || !payload.videoKey) {
        showToast({ title: "Title and Video Key are required", variant: "destructive" });
        setBusy(false);
        return;
      }

      if (editingId) {
        await updateDoc(doc(db, "movies", editingId), payload);
        showToast({ title: "Movie updated" });
      } else {
        await addDoc(collection(db, "movies"), {
          ...payload,
          slug: payload.title.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
          createdAt: serverTimestamp(),
        });
        showToast({ title: "Movie added" });
      }
      resetForm();
    } catch (err) {
      showToast({ title: "Save failed", description: err.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const toggleStatus = async (movie) => {
    if (!db) return;
    const next = movie.status === "active" ? "archived" : "active";
    await updateDoc(doc(db, "movies", movie.id), { status: next });
    showToast({ title: next === "active" ? "Activated" : "Archived" });
  };

  const handleDelete = async (movie) => {
    if (!db) return;
    if (!window.confirm(`Delete "${movie.title}"? This cannot be undone.`)) return;
    await deleteDoc(doc(db, "movies", movie.id));
    showToast({ title: "Movie deleted" });
    if (editingId === movie.id) resetForm();
  };

  const filtered = movies.filter((m) =>
    m.title?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
      {/* Form */}
      <form onSubmit={handleSubmit} className="lg:col-span-2 space-y-3 rounded-2xl border border-white/10 bg-[#12121c] p-5">
        <h3 className="font-bold text-white flex items-center gap-2">
          {editingId ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {editingId ? "Edit Movie" : "Add New Movie"}
        </h3>

        <Field label="Title *">
          <Input required value={form.title} onChange={(e) => set("title", e.target.value)} className={inputCls} />
        </Field>
        <Field label="Description">
          <Textarea rows={3} value={form.description} onChange={(e) => set("description", e.target.value)} className={inputCls} />
        </Field>
        <Field label="Genre (comma separated)">
          <Input value={form.genre} onChange={(e) => set("genre", e.target.value)} placeholder="Action, Thriller" className={inputCls} />
        </Field>
        <div className="grid grid-cols-3 gap-2">
          <Field label="Year"><Input type="number" value={form.releaseYear} onChange={(e) => set("releaseYear", e.target.value)} className={inputCls} /></Field>
          <Field label="Duration"><Input value={form.duration} onChange={(e) => set("duration", e.target.value)} placeholder="2h 14m" className={inputCls} /></Field>
          <Field label="Rating"><Input value={form.rating} onChange={(e) => set("rating", e.target.value)} placeholder="8.4" className={inputCls} /></Field>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Language"><Input value={form.language} onChange={(e) => set("language", e.target.value)} className={inputCls} /></Field>
          <Field label="Storage Provider">
            <Select value={form.storageProvider} onValueChange={(v) => set("storageProvider", v)}>
              <SelectTrigger className={inputCls}><SelectValue /></SelectTrigger>
              <SelectContent className="bg-[#141420] border-white/10 text-white">
                <SelectItem value="r2">R2 (Cloudflare)</SelectItem>
                <SelectItem value="b2">B2 (Backblaze)</SelectItem>
                <SelectItem value="direct">Direct URL</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </div>
        <Field label="Poster URL"><Input value={form.posterUrl} onChange={(e) => set("posterUrl", e.target.value)} className={inputCls} /></Field>
        <Field label="Banner URL"><Input value={form.bannerUrl} onChange={(e) => set("bannerUrl", e.target.value)} className={inputCls} /></Field>
        <Field label="Trailer URL (YouTube)"><Input value={form.trailerUrl} onChange={(e) => set("trailerUrl", e.target.value)} className={inputCls} /></Field>
        <Field label={form.storageProvider === "direct" ? "Video URL (.m3u8 / .mp4)" : "Video Key / Path in bucket *"}>
          <Input required value={form.videoKey} onChange={(e) => set("videoKey", e.target.value)} className={inputCls} />
        </Field>
        <Field label="Subtitle VTT URL"><Input value={form.subtitleUrl} onChange={(e) => set("subtitleUrl", e.target.value)} className={inputCls} /></Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Single Price (₹)"><Input type="number" value={form.singlePrice} onChange={(e) => set("singlePrice", e.target.value)} className={inputCls} /></Field>
          <Field label="Combo Price (₹)"><Input type="number" value={form.comboPrice} onChange={(e) => set("comboPrice", e.target.value)} className={inputCls} /></Field>
        </div>

        <div className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2.5">
          <Label className="text-xs text-zinc-300">Featured (hero banner)</Label>
          <Switch checked={form.isFeatured} onCheckedChange={(v) => set("isFeatured", v)} />
        </div>
        <div className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2.5">
          <Label className="text-xs text-zinc-300">Status</Label>
          <Select value={form.status} onValueChange={(v) => set("status", v)}>
            <SelectTrigger className="w-28 h-8 bg-white/5 border-white/10 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent className="bg-[#141420] border-white/10 text-white">
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="archived">Archived</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex gap-2 pt-2">
          <Button type="submit" disabled={busy} className="flex-1 bg-[#E50914] hover:bg-[#c40810] text-white rounded-lg">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : editingId ? "Save Changes" : "Add Movie"}
          </Button>
          {editingId && (
            <Button type="button" onClick={resetForm} variant="outline" className="border-white/20 text-white rounded-lg">
              Cancel
            </Button>
          )}
        </div>
      </form>

      {/* List */}
      <div className="lg:col-span-3 space-y-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search movies..." className="pl-9 bg-white/5 border-white/10 text-white rounded-xl" />
        </div>

        {filtered.map((m) => (
          <div key={m.id} className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#12121c] p-3">
            <img src={m.posterUrl} alt="" className="h-16 w-11 rounded object-cover bg-zinc-800 shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-semibold text-white truncate">{m.title}</h4>
                {m.isFeatured && <span className="rounded bg-[#F59E0B]/20 text-[#F59E0B] text-[10px] px-1.5">Featured</span>}
                <span className={`rounded text-[10px] px-1.5 ${m.status === "active" ? "bg-emerald-500/20 text-emerald-400" : "bg-zinc-500/20 text-zinc-400"}`}>
                  {m.status}
                </span>
              </div>
              <p className="text-xs text-zinc-500 mt-0.5">
                ₹{m.singlePrice} / ₹{m.comboPrice} • {m.language} • {m.releaseYear}
              </p>
            </div>
            <div className="flex gap-1 shrink-0">
              <button onClick={() => handleEdit(m)} className="p-2 text-zinc-400 hover:text-white" title="Edit"><Pencil className="h-4 w-4" /></button>
              <button onClick={() => toggleStatus(m)} className="p-2 text-zinc-400 hover:text-white" title="Archive/Activate">
                {m.status === "active" ? <Archive className="h-4 w-4" /> : <ArchiveRestore className="h-4 w-4" />}
              </button>
              <button onClick={() => handleDelete(m)} className="p-2 text-zinc-400 hover:text-red-400" title="Delete"><Trash2 className="h-4 w-4" /></button>
            </div>
          </div>
        ))}
        {filtered.length === 0 && <p className="text-sm text-zinc-500 text-center py-10">No movies found.</p>}
      </div>
    </div>
  );
}

const inputCls = "bg-white/5 border-white/10 text-white text-sm placeholder:text-zinc-600";

function Field({ label, children }) {
  return (
    <div className="space-y-1">
      <Label className="text-[11px] text-zinc-400">{label}</Label>
      {children}
    </div>
  );
}
