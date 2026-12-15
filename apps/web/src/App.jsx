import { messages, runAction } from "./lib/uiErrors";
import { useRef, useState, useEffect } from "react";
import ReactQuill from "react-quill";
import "react-quill/dist/quill.snow.css";
import {
  Archive,
  Bell,
  Edit2,
  Grid,
  Layers,
  List,
  LogOut,
  Menu,
  Mic,
  MicOff,
  Moon,
  MoreVertical,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Share2,
  Sparkles,
  Sun,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { useQuery, useMutation, useAction, api } from "./lib/api";
import { Button } from "./components/ui";
import { NoteCard } from "./components/NoteCard";
import { CreateNoteDialog } from "./components/CreateNoteDialog";
import { LogoWithText } from "./components/Logo";
import SettingsPage from "./pages/SettingsPage";
import RecommendationPage from "./pages/RecommendationPage";
import { useAuth } from "./context/AuthContext";
import { useVoiceDictation, VOICE_LANGS } from "./lib/hooks";

const NAV_ITEMS = [
  { id: "all", label: "Notes", icon: Layers },
  { id: "reminders", label: "Reminders", icon: Bell },
  { id: "recommendations", label: "For You", icon: Sparkles },
  { id: "archive", label: "Archive", icon: Archive },
  { id: "trash", label: "Trash", icon: Trash2 },
  { id: "settings", label: "Settings", icon: Settings },
];

export default function App({ openSettings, connectionError }) {
  const { email, logout } = useAuth();
  const [query, setQuery] = useState("");
  const [showEditor, setShowEditor] = useState(false);
  const [editingNote, setEditingNote] = useState(null);
  const [dark, setDark] = useState(
    () => window.matchMedia("(prefers-color-scheme: dark)").matches,
  );
  const [source, setSource] = useState("all");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [view, setView] = useState("grid");
  const [page, setPage] = useState(openSettings ? "settings" : "dashboard");
  const [isCreatingInline, setIsCreatingInline] = useState(false);
  const [activeLabel, setActiveLabel] = useState(null);
  const [managedLabels, setManagedLabels] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("managedLabels") ?? "[]");
    } catch {
      return [];
    }
  });
  const [editingLabel, setEditingLabel] = useState(null);
  const [newLabelInput, setNewLabelInput] = useState("");
  const [showLabelManager, setShowLabelManager] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const debounce = useRef(null);
  const searchInputRef = useRef(null);

  // ── Convex reactive queries ──────────────────────────────────────────────
  const rawNotes =
    useQuery(
      query.trim() ? api.notes.search : api.notes.list,
      query.trim()
        ? { q: query, source: source !== "all" ? source : undefined }
        : {
            source: source !== "all" ? source : undefined,
            label: activeLabel ?? undefined,
          },
    ) ?? [];

  const createNote = useMutation(api.notes.create);
  const updateNote = useMutation(api.notes.update);
  const [actionError, setActionError] = useState("");
  const syncNotion = useAction(api.sync.syncNotion);

  const loading = rawNotes === undefined;
  const notes = rawNotes ?? [];

  async function handleGetNotionNotes() {
    if (isSyncing) return;
    setActionError("");
    setIsSyncing(true);
    try {
      await syncNotion();
    } catch {
      setActionError(messages.sync);
    } finally {
      setIsSyncing(false);
    }
  }



  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  function handleQueryChange(e) {
    const q = e.target.value;
    setQuery(q);
  }

  function handleSourceChange(s) {
    if (s === "search") {
      searchInputRef.current?.focus();
      return;
    }
    if (s === "settings") {
      setPage("settings");
      return;
    }
    if (s === "recommendations") {
      setPage("recommendations");
      return;
    }
    setPage("dashboard");
    setSource(s);
    setActiveLabel(null);
    setQuery("");
  }

  function clearSearch() {
    setQuery("");
    searchInputRef.current?.focus();
  }

  function openEdit(note) {
    setEditingNote(note);
    setShowEditor(true);
  }

  async function handleCreate(note) {
    await createNote(note);
    setIsCreatingInline(false);
  }

  async function handleUpdate(id, data) {
    await updateNote({ id, ...data });
  }

  async function handleDelete(id) {
    await updateNote({ id, trashed: true });
  }

  async function handleCopy(note) {
    const { title, content, color, labels } = note;
    await createNote({
      title: title ? `${title} (copy)` : "",
      content,
      color,
      labels,
    });
  }

  const updateCard = (id, data) => runAction(() => handleUpdate(id, data), setActionError, messages.update);
  const copyCard = note => runAction(() => handleCopy(note), setActionError, messages.copy);
  const signOut = () => runAction(logout, setActionError, messages.logout);

  function saveLabels(labels) {
    try {
      localStorage.setItem("managedLabels", JSON.stringify(labels));
    } catch {
      setActionError(messages.labels);
    }
    setManagedLabels(labels);
  }

  function createLabel() {
    const name = newLabelInput.trim();
    if (!name || managedLabels.includes(name)) return;
    saveLabels([...managedLabels, name]);
    setNewLabelInput("");
  }

  async function renameLabel(oldName, newName) {
    newName = newName.trim();
    if (!newName || newName === oldName) {
      setEditingLabel(null);
      return;
    }
    saveLabels(managedLabels.map((l) => (l === oldName ? newName : l)));
    const affected = notes.filter((n) => (n.labels ?? []).includes(oldName));
    await Promise.all(
      affected.map((n) =>
        updateNote({
          id: n._id,
          labels: (n.labels ?? []).map((l) => (l === oldName ? newName : l)),
        }),
      ),
    );
    if (activeLabel === oldName) setActiveLabel(newName);
    setEditingLabel(null);
  }

  async function deleteLabel(name) {
    saveLabels(managedLabels.filter((l) => l !== name));
    const affected = notes.filter((n) => (n.labels ?? []).includes(name));
    await Promise.all(
      affected.map((n) =>
        updateNote({
          id: n._id,
          labels: (n.labels ?? []).filter((l) => l !== name),
        }),
      ),
    );
    if (activeLabel === name) setActiveLabel(null);
  }

  const pinnedNotes = notes.filter((n) => n.pinned);
  const otherNotes = notes.filter((n) => !n.pinned);
  const allLabels = [
    ...new Set([...managedLabels, ...notes.flatMap((n) => n.labels ?? [])]),
  ].sort();

  const sidebar = (
    <aside
      className={`flex h-full flex-col bg-background transition-all duration-200 ${sidebarOpen ? "w-72" : "w-20"}`}
    >
      <nav className="mt-2 space-y-1 px-2">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => handleSourceChange(id)}
            className={`flex h-11 w-full items-center gap-4 rounded-r-lg px-6 text-sm font-medium transition-colors ${
              source === id && !activeLabel
                ? "bg-secondary text-foreground"
                : "text-foreground hover:bg-secondary/50"
            }`}
          >
            <Icon size={18} className="shrink-0" />
            <span className={`truncate ${!sidebarOpen && "hidden"}`}>
              {label}
            </span>
          </button>
        ))}

        {sidebarOpen && (
          <div className="pt-2">
            <div className="flex items-center justify-between px-6 pb-1">
              <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
                Labels
              </p>
              <button
                onClick={() => setShowLabelManager((v) => !v)}
                className="rounded-full p-1 hover:bg-secondary text-muted-foreground hover:text-foreground"
                title="Manage labels"
              >
                <Edit2 size={13} />
              </button>
            </div>

            {showLabelManager && (
              <div className="flex gap-1 px-4 pb-2">
                <input
                  value={newLabelInput}
                  onChange={(e) => setNewLabelInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && createLabel()}
                  placeholder="New label..."
                  className="flex-1 rounded-md border border-border bg-transparent px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                />
                <button
                  onClick={createLabel}
                  className="rounded-md bg-primary px-2 py-1 text-xs font-medium text-primary-foreground hover:opacity-90"
                >
                  <Plus size={13} />
                </button>
              </div>
            )}

            {allLabels.map((label) => (
              <div key={label} className="group/label flex items-center">
                {editingLabel?.old === label ? (
                  <div className="flex flex-1 items-center gap-1 px-4 py-1">
                    <input
                      autoFocus
                      value={editingLabel.value}
                      onChange={(e) =>
                        setEditingLabel((v) => ({
                          ...v,
                          value: e.target.value,
                        }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Enter")
                          runAction(() => renameLabel(label, editingLabel.value), setActionError, messages.labels);
                        if (e.key === "Escape") setEditingLabel(null);
                      }}
                      onBlur={() => runAction(() => renameLabel(label, editingLabel.value), setActionError, messages.labels)}
                      className="flex-1 rounded border border-primary bg-transparent px-2 py-0.5 text-sm focus:outline-none"
                    />
                  </div>
                ) : (
                  <button
                    onClick={() => {
                      const next = activeLabel === label ? null : label;
                      setActiveLabel(next);
                      setPage("dashboard");
                    }}
                    className={`flex h-11 flex-1 items-center gap-4 rounded-r-lg px-6 text-sm font-medium transition-colors ${
                      activeLabel === label
                        ? "bg-secondary text-foreground"
                        : "text-foreground hover:bg-secondary/50"
                    }`}
                  >
                    <Tag size={18} className="shrink-0" />
                    <span className="flex-1 truncate text-left">{label}</span>
                  </button>
                )}
                {showLabelManager && editingLabel?.old !== label && (
                  <div className="flex shrink-0 items-center gap-0.5 pr-3 opacity-0 group-hover/label:opacity-100 transition-opacity">
                    <button
                      onClick={() =>
                        setEditingLabel({ old: label, value: label })
                      }
                      className="rounded-full p-1 hover:bg-secondary text-muted-foreground hover:text-foreground"
                      title="Rename"
                    >
                      <Pencil size={12} />
                    </button>
                    <button
                      onClick={() => runAction(() => deleteLabel(label), setActionError, messages.labels)}
                      className="rounded-full p-1 hover:bg-secondary text-muted-foreground hover:text-destructive"
                      title="Delete label"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </nav>

      <div className="mt-auto p-4">
        {sidebarOpen ? (
          <div className="rounded-xl bg-secondary/30 p-4">
            <p className="text-xs text-muted-foreground">Signed in as</p>
            <p className="mt-1 truncate text-sm font-medium">{email}</p>
            <Button
              variant="ghost"
              size="sm"
              onClick={signOut}
              className="mt-3 w-full justify-start px-2"
            >
              <LogOut size={15} /> Sign out
            </Button>
          </div>
        ) : (
          <button
            onClick={signOut}
            className="flex h-12 w-full items-center justify-center rounded-full text-foreground hover:bg-secondary/50"
          >
            <LogOut size={20} />
          </button>
        )}
      </div>
    </aside>
  );

  return (
    <div className="flex h-screen flex-col bg-background text-foreground">
      <header className="flex h-16 shrink-0 items-center border-b border-border bg-background px-4">
        <div className="flex w-64 items-center gap-1">
          <Button
            size="icon"
            variant="ghost"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="rounded-full"
          >
            <Menu size={22} />
          </Button>
          <div className="ml-2">
            <LogoWithText size={28} />
          </div>
        </div>

        <div className="flex flex-1 justify-center px-4">
          <div className="relative w-full max-w-3xl">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4">
              <Search size={20} className="text-muted-foreground" />
            </div>
            <input
              ref={searchInputRef}
              type="text"
              className="h-12 w-full rounded-lg border-none bg-secondary/50 pl-12 pr-12 text-base focus:bg-background focus:ring-1 focus:ring-primary/20 transition-all"
              placeholder="Search"
              value={query}
              onChange={handleQueryChange}
            />
            {query && (
              <button
                onClick={clearSearch}
                className="absolute inset-y-0 right-0 flex items-center pr-4 text-muted-foreground hover:text-foreground"
              >
                <X size={20} />
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 pl-4">
          <div className="flex items-center rounded-lg bg-secondary/30 p-1">
            <button
              onClick={() => setView("grid")}
              className={`flex h-9 w-9 items-center justify-center rounded-md transition-colors ${view === "grid" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}
              title="Grid view"
            >
              <Grid size={18} />
            </button>
            <button
              onClick={() => setView("list")}
              className={`flex h-9 w-9 items-center justify-center rounded-md transition-colors ${view === "list" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}
              title="List view"
            >
              <List size={18} />
            </button>
          </div>
          <Button
            size="icon"
            variant="ghost"
            onClick={handleGetNotionNotes}
            disabled={isSyncing}
            className="rounded-full"
            title="Sync with Notion"
          >
            <RefreshCw size={20} className={isSyncing ? "animate-spin" : ""} />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            onClick={() => setDark(!dark)}
            className="rounded-full"
            title="Toggle theme"
          >
            {dark ? <Sun size={20} /> : <Moon size={20} />}
          </Button>
          <div className="ml-2 h-8 w-8 overflow-hidden rounded-full bg-primary/20 flex items-center justify-center text-xs font-bold text-primary">
            {email?.[0]?.toUpperCase()}
          </div>
        </div>
      </header>
      {actionError && (
        <div role="alert" className="flex items-center justify-center gap-3 bg-destructive/10 p-3 text-sm text-destructive">
          {actionError}
          <button aria-label="Dismiss error" onClick={() => setActionError("")}><X size={16} /></button>
        </div>
      )}

      <div className="flex flex-1 overflow-hidden">
        {sidebar}

        <main className="flex-1 overflow-y-auto px-4 py-8 scrollbar-hide">
          {page === "settings" ? (
            <SettingsPage connectionError={connectionError} onBack={() => setPage("dashboard")} />
          ) : page === "recommendations" ? (
            <RecommendationPage />
          ) : (
            <>
              <div className="mx-auto max-w-3xl">
                {!isCreatingInline ? (
                  <div
                    onClick={() => setIsCreatingInline(true)}
                    className="mb-12 flex h-12 w-full cursor-text items-center rounded-lg bg-background px-4 shadow-md hover:shadow-lg transition-shadow"
                  >
                    <span className="text-sm font-medium text-muted-foreground">
                      Take a note...
                    </span>
                    <div className="ml-auto flex gap-2">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="rounded-full"
                      >
                        <Pencil size={18} />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="rounded-full"
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsCreatingInline(true);
                        }}
                      >
                        <Mic size={18} />
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="mb-12 rounded-lg bg-background shadow-lg overflow-hidden ring-1 ring-black/5">
                    <CreateNoteInline
                      onCancel={() => setIsCreatingInline(false)}
                      onCreate={handleCreate}
                    />
                  </div>
                )}
              </div>

              {loading ? (
                <div
                  className={`mx-auto max-w-7xl ${view === "grid" ? "columns-1 gap-4 sm:columns-2 lg:columns-3 xl:columns-4" : "space-y-4"}`}
                >
                  {[...Array(8)].map((_, i) => (
                    <div
                      key={i}
                      className="mb-4 h-40 break-inside-avoid rounded-xl bg-secondary/50 animate-pulse"
                    />
                  ))}
                </div>
              ) : notes.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-24 text-muted-foreground/40">
                  <Archive
                    size={140}
                    strokeWidth={1}
                    className="mb-8 opacity-20"
                  />
                  <p className="text-xl font-medium tracking-tight">
                    Your vault is empty
                  </p>
                  <p className="mt-2 text-sm">
                    Start capturing notes to fill your vault.
                  </p>
                </div>
              ) : activeLabel ? (
                <div className="mx-auto max-w-7xl">
                  <div className="mb-4 flex items-center gap-2 px-1">
                    <Tag size={16} className="text-primary" />
                    <span className="text-sm font-semibold text-primary">
                      {activeLabel}
                    </span>
                    <button
                      onClick={() => setActiveLabel(null)}
                      className="ml-1 rounded-full p-0.5 hover:bg-secondary text-muted-foreground hover:text-foreground"
                    >
                      <X size={14} />
                    </button>
                  </div>
                  <div
                    className={`${view === "grid" ? "columns-1 gap-4 sm:columns-2 lg:columns-3 xl:columns-4" : "max-w-3xl space-y-4"}`}
                  >
                    {notes.map((note) => (
                      <div key={note._id} className="mb-4 break-inside-avoid">
                        <NoteCard
                          note={note}
                          view={view}
                          onDelete={handleDelete}
                          onEdit={openEdit}
                          onPin={(id, p) => updateCard(id, { pinned: p })}
                          onUpdate={updateCard}
                          onCopy={copyCard}
                          allLabels={allLabels}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="mx-auto max-w-7xl">
                  {pinnedNotes.length > 0 && (
                    <div className="mb-12">
                      <p className="mb-3 px-4 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
                        Pinned
                      </p>
                      <div
                        className={`${view === "grid" ? "columns-1 gap-4 sm:columns-2 lg:columns-3 xl:columns-4" : "max-w-3xl space-y-4"}`}
                      >
                        {pinnedNotes.map((note) => (
                          <div
                            key={note._id}
                            className="mb-4 break-inside-avoid"
                          >
                            <NoteCard
                              note={note}
                              view={view}
                              onDelete={handleDelete}
                              onEdit={openEdit}
                              onPin={(id, p) => updateCard(id, { pinned: p })}
                              onUpdate={updateCard}
                              onCopy={copyCard}
                              allLabels={allLabels}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {pinnedNotes.length > 0 && otherNotes.length > 0 && (
                    <p className="mb-3 mt-12 px-4 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
                      Others
                    </p>
                  )}

                  <div
                    className={`${view === "grid" ? "columns-1 gap-4 sm:columns-2 lg:columns-3 xl:columns-4" : "max-w-3xl space-y-4"}`}
                  >
                    {otherNotes.map((note) => (
                      <div key={note._id} className="mb-4 break-inside-avoid">
                        <NoteCard
                          note={note}
                          view={view}
                          onDelete={handleDelete}
                          onEdit={openEdit}
                          onPin={(id, p) => updateCard(id, { pinned: p })}
                          onUpdate={updateCard}
                          onCopy={copyCard}
                          allLabels={allLabels}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {showEditor && (
        <CreateNoteDialog
          note={editingNote}
          onClose={() => setShowEditor(false)}
          onCreate={handleCreate}
          onUpdate={handleUpdate}
          onCopy={handleCopy}
          onDelete={handleDelete}
          allLabels={allLabels}
        />
      )}
    </div>
  );
}

function CreateNoteInline({ onCancel, onCreate }) {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [voiceLang, setVoiceLang] = useState("auto");
  const [showLangSelector, setShowLangSelector] = useState(false);
  const containerRef = useRef(null);
  const [saveError, setSaveError] = useState("");
  const saving = useRef(false);

  async function submit() {
    if (saving.current) return;
    if (!title && !content) return onCancel();
    saving.current = true;
    await runAction(() => onCreate({ title, content }), setSaveError, messages.save);
    saving.current = false;
  }

  const { isListening, toggleListening, detectedLang } = useVoiceDictation(
    (transcript) => {
      setContent(
        (prev) =>
          prev +
          (prev && !prev.endsWith("</p>") ? " " : "<p>") +
          transcript +
          "</p>",
      );
    },
    voiceLang,
  );

  useEffect(() => {
    function handleClickOutside(event) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target)
      ) {
        if (!saveError) submit();
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [title, content, onCreate, onCancel, saveError]);

  return (
    <div ref={containerRef} className="p-4">
      {saveError && <p role="alert" className="mb-2 text-sm text-destructive">{saveError}</p>}
      <input
        autoFocus
        className="w-full border-none bg-transparent px-0 text-lg font-bold placeholder:text-muted-foreground focus:ring-0"
        placeholder="Title"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <div className="mt-2 min-h-[100px]">
        <ReactQuill
          theme="snow"
          value={content}
          onChange={setContent}
          modules={{
            toolbar: [
              ["bold", "italic", "underline", "strike"],
              [{ list: "ordered" }, { list: "bullet" }],
              ["clean"],
            ],
          }}
          formats={["bold", "italic", "underline", "strike", "list", "bullet"]}
          placeholder="Take a note..."
        />
      </div>
      <div className="mt-2 flex items-center justify-between">
        <div className="flex items-center gap-1 flex-wrap">
          <Button size="icon" variant="ghost" className="rounded-full">
            <Bell size={16} />
          </Button>
          <Button size="icon" variant="ghost" className="rounded-full">
            <Archive size={16} />
          </Button>
          <Button size="icon" variant="ghost" className="rounded-full">
            <MoreVertical size={16} />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className={`rounded-full ${isListening ? "text-destructive bg-destructive/10" : "text-foreground"}`}
            onClick={() => {
              setShowLangSelector((v) => !v);
              if (!showLangSelector) toggleListening();
            }}
          >
            {isListening ? (
              <MicOff size={16} className="mic-listening" />
            ) : (
              <Mic size={16} />
            )}
          </Button>
          {showLangSelector && (
            <div className="flex items-center gap-0.5">
              {VOICE_LANGS.map((l) => (
                <button
                  key={l.code}
                  onClick={() => setVoiceLang(l.code)}
                  className={`rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors ${voiceLang === l.code ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary"}`}
                >
                  {l.label}
                </button>
              ))}
            </div>
          )}
          {isListening && detectedLang && (
            <span className="text-[11px] text-muted-foreground">
              ({VOICE_LANGS.find((l) => l.code === detectedLang)?.label})
            </span>
          )}
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={submit}
        >
          {saveError ? "Retry save" : "Close"}
        </Button>
      </div>
    </div>
  );
}
