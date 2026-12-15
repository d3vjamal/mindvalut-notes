import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  Archive,
  Bell,
  Check,
  ChevronRight,
  Copy,
  ExternalLink,
  FileDown,
  Loader2,
  MoreVertical,
  Palette,
  Pin,
  RotateCcw,
  SpellCheck,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { useAction, api } from "../lib/api";
import { useAuth } from "../context/AuthContext";

const KEEP_COLORS = [
  { name: "Default", color: "transparent", darkColor: "transparent" },
  { name: "Red", color: "#f28b82", darkColor: "#5c2b29" },
  { name: "Orange", color: "#fbbc04", darkColor: "#614a19" },
  { name: "Yellow", color: "#fff475", darkColor: "#635d19" },
  { name: "Green", color: "#ccff90", darkColor: "#345920" },
  { name: "Teal", color: "#a7ffeb", darkColor: "#16504b" },
  { name: "Blue", color: "#cbf0f8", darkColor: "#2d555e" },
  { name: "Dark Blue", color: "#aecbfa", darkColor: "#1e3a5f" },
  { name: "Purple", color: "#d7aefb", darkColor: "#42275e" },
  { name: "Pink", color: "#fdcfe8", darkColor: "#5b2245" },
  { name: "Brown", color: "#e6c9a8", darkColor: "#442f19" },
  { name: "Gray", color: "#e8eaed", darkColor: "#3c3f43" },
];

export function NoteCard({
  note,
  view,
  onDelete,
  onEdit,
  onPin,
  onUpdate,
  onCopy,
  allLabels = [],
}) {
  const id = note._id ?? note.id;
  const isList = view === "list";
  const { token } = useAuth();
  const [showLabelPicker, setShowLabelPicker] = useState(false);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [showMenuLabels, setShowMenuLabels] = useState(false);
  const [labelInput, setLabelInput] = useState("");
  const [grammarResult, setGrammarResult] = useState(null);
  const [grammarLoading, setGrammarLoading] = useState(false);
  const labelRef = useRef(null);
  const colorRef = useRef(null);
  const menuRef = useRef(null);
  const checkGrammarAction = useAction(api.grammar.check);
// ... rest of the file

  useEffect(() => {
    function handleOutside(e) {
      if (labelRef.current && !labelRef.current.contains(e.target))
        setShowLabelPicker(false);
      if (colorRef.current && !colorRef.current.contains(e.target))
        setShowColorPicker(false);
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setShowMenu(false);
        setShowMenuLabels(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const changeColor = (e, color) => {
    e.stopPropagation();
    onUpdate(id, { color });
    setShowColorPicker(false);
  };

  const toggleReminder = (e) => {
    e.stopPropagation();
    if (note.reminder) {
      // Remove reminder — use undefined (not null) to satisfy schema
      const { reminder, ...rest } = note;
      onUpdate(id, { reminder: undefined });
    } else {
      onUpdate(id, { reminder: Date.now() });
    }
  };

  const toggleArchive = (e) => {
    e.stopPropagation();
    onUpdate(id, { archived: !note.archived });
    setShowMenu(false);
  };

  const toggleTrash = (e) => {
    e.stopPropagation();
    onUpdate(id, { trashed: !note.trashed });
  };

  const toggleLabel = (e, label) => {
    e.stopPropagation();
    const current = note.labels ?? [];
    const next = current.includes(label)
      ? current.filter((l) => l !== label)
      : [...current, label];
    onUpdate(id, { labels: next });
  };

  const addNewLabel = (e) => {
    e.stopPropagation();
    const trimmed = labelInput.trim();
    if (!trimmed) return;
    const current = note.labels ?? [];
    if (!current.includes(trimmed))
      onUpdate(id, { labels: [...current, trimmed] });
    setLabelInput("");
  };

  function exportTxt(e) {
    e.stopPropagation();
    const text = `${note.title ? note.title + "\n\n" : ""}${(note.content ?? "").replace(/<[^>]+>/g, "")}`;
    const blob = new Blob([text], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${note.title || "note"}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    setShowMenu(false);
  }

  function openGoogleDocs(e) {
    e.stopPropagation();
    const text = `${note.title ? note.title + "\n\n" : ""}${(note.content ?? "").replace(/<[^>]+>/g, "")}`;
    navigator.clipboard.writeText(text).catch(() => {});
    window.open("https://docs.google.com/document/create", "_blank");
    setShowMenu(false);
  }

  async function checkGrammar(e) {
    e.stopPropagation();
    const plainText = `${note.title ? note.title + "\n\n" : ""}${(note.content ?? "").replace(/<[^>]+>/g, "")}`.trim();
    if (!plainText) return;
    setGrammarLoading(true);
    try {
      const result = await checkGrammarAction({ text: plainText });
      setGrammarResult(result);
    } catch (err) {
      console.error("Grammar check error:", err);
      setGrammarResult({ error: `Grammar check failed: ${err.message || "Please try again."}` });
    } finally {
      setGrammarLoading(false);
    }
  }

  const noteLabels = note.labels ?? [];
  const isDark = document.documentElement.classList.contains("dark");

  return (
    <div
      onClick={() => onEdit(note)}
      style={{
        backgroundColor: note.color && note.color !== "transparent" 
          ? (isDark ? KEEP_COLORS.find(c => c.color === note.color || c.darkColor === note.color)?.darkColor || note.color : note.color)
          : undefined,
      }}
      className={`group relative flex flex-col rounded-xl bg-background border border-border shadow-sm hover:shadow-md transition-all duration-200 cursor-default active:scale-[0.985] ${
        isList ? "flex-row items-start gap-6 py-4 px-6" : "min-h-[160px] p-6"
      } ${
        note.color && note.color !== "transparent" 
          ? "text-slate-900 dark:text-slate-100" 
          : ""
      }`}
    >
      {/* Pin button */}
      <button
        onClick={(e) => {
          e.stopPropagation();
          onPin(id, !note.pinned);
        }}
        className={`absolute right-4 top-4 rounded-full p-1.5 transition-all hover:bg-black/5 ${
          note.pinned
            ? "text-primary opacity-100"
            : "opacity-0 group-hover:opacity-100 text-foreground/40"
        }`}
        title={note.pinned ? "Unpin" : "Pin"}
      >
        <Pin size={16} fill={note.pinned ? "currentColor" : "none"} />
      </button>

      {/* Content */}
      <div
        className={`flex-1 min-w-0 ${isList ? "flex items-center gap-6" : ""}`}
      >
        {note.source && note.source !== "local" && (
          <span className="mb-2.5 inline-block text-[10px] font-bold uppercase text-muted-foreground/50 tracking-widest">
            {note.source}
          </span>
        )}
        {note.title && (
          <h3
            className={`font-semibold text-foreground ${isList ? "w-1/3 truncate text-base" : "mb-2 text-lg leading-tight tracking-tight"}`}
          >
            {note.title}
          </h3>
        )}
        <div
          className={`text-sm text-foreground/80 leading-relaxed whitespace-pre-wrap ${isList ? "flex-1 truncate" : "line-clamp-10"}`}
          dangerouslySetInnerHTML={{ __html: note.content }}
        />
        
        {/* Metadata Footer */}
        {(note.reminder || noteLabels.length > 0) && (
          <div className="mt-5 flex flex-wrap items-center gap-2">
            {note.reminder && (
              <div className="inline-flex items-center gap-1.5 rounded-md bg-black/5 px-2.5 py-1 text-[11px] font-medium text-muted-foreground/80">
                <Bell size={12} />
                {new Date(note.reminder).toLocaleDateString()}
              </div>
            )}
            {noteLabels.map((label) => (
              <span
                key={label}
                onClick={(e) => e.stopPropagation()}
                className="group/tag inline-flex items-center gap-1.5 rounded-md bg-black/5 px-2.5 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-black/10"
              >
                <Tag size={12} />
                {label}
                <button
                  onClick={(e) => toggleLabel(e, label)}
                  className="ml-0.5 text-muted-foreground/40 hover:text-destructive transition-colors"
                >
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Action toolbar */}
      <div
        className={`flex items-center justify-between opacity-0 transition-opacity duration-200 group-hover:opacity-100 ${
          isList ? "mt-0 ml-auto shrink-0" : "mt-5 -mx-1"
        }`}
      >
        <div className="flex items-center gap-1">
          <ActionBtn
            icon={Bell}
            label="Remind Me"
            onClick={toggleReminder}
            active={!!note.reminder}
          />
          <ActionBtn
            icon={grammarLoading ? Loader2 : SpellCheck}
            label="Check Grammar"
            onClick={checkGrammar}
            spin={grammarLoading}
          />
          
          {/* Color picker */}
          <div className="relative" ref={colorRef}>
            <ActionBtn
              icon={Palette}
              label="Change Color"
              onClick={(e) => {
                e.stopPropagation();
                setShowColorPicker((v) => !v);
              }}
              active={note.color && note.color !== "transparent"}
            />
            {showColorPicker && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute bottom-10 left-0 z-50 flex flex-wrap gap-1.5 w-40 rounded-xl bg-background shadow-2xl p-2"
              >
                {KEEP_COLORS.map((c) => (
                  <button
                    key={c.name}
                    onClick={(e) => changeColor(e, isDark ? c.darkColor : c.color)}
                    title={c.name}
                    className={`h-7 w-7 rounded-full border border-border transition-transform hover:scale-110 active:scale-95 ${
                      (isDark ? note.color === c.darkColor : note.color === c.color) ? "ring-2 ring-primary ring-offset-1" : ""
                    }`}
                    style={{ backgroundColor: isDark ? (c.darkColor === "transparent" ? undefined : c.darkColor) : (c.color === "transparent" ? undefined : c.color) }}
                  >
                    {c.color === "transparent" && <X size={12} className="m-auto text-muted-foreground" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Label picker */}
          <div className="relative" ref={labelRef}>
            <ActionBtn
              icon={Tag}
              label="Add Label"
              onClick={(e) => {
                e.stopPropagation();
                setShowLabelPicker((v) => !v);
              }}
              active={noteLabels.length > 0}
            />
            {showLabelPicker && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute bottom-10 left-0 z-50 w-56 rounded-xl bg-background shadow-2xl p-2 text-sm"
              >
                <p className="px-2 py-1.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60">
                  Labels
                </p>
                <div className="flex gap-1.5 px-2 pb-2">
                  <input
                    autoFocus
                    value={labelInput}
                    onChange={(e) => setLabelInput(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && addNewLabel(e)}
                    placeholder="New label..."
                    className="flex-1 rounded-md bg-muted/30 px-2.5 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-primary focus:bg-background transition-all"
                  />
                  <button
                    onClick={addNewLabel}
                    className="rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90 active:scale-95 transition-all"
                  >
                    Add
                  </button>
                </div>
                <div className="max-h-48 overflow-y-auto">
                  {[...new Set([...allLabels, ...noteLabels])].map((label) => (
                    <button
                      key={label}
                      onClick={(e) => toggleLabel(e, label)}
                      className="flex w-full items-center gap-3 rounded-lg px-3 py-2 hover:bg-secondary/60 text-left transition-colors"
                    >
                      <span
                        className={`h-4 w-4 rounded flex items-center justify-center transition-colors ${noteLabels.includes(label) ? "bg-primary" : "bg-muted/50"}`}
                      >
                        {noteLabels.includes(label) && (
                          <Check size={10} className="text-primary-foreground" />
                        )}
                      </span>
                      <span className="text-xs font-medium">{label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {note.trashed ? (
            <ActionBtn
              icon={RotateCcw}
              label="Restore"
              onClick={toggleTrash}
            />
          ) : (
            <ActionBtn
              icon={Trash2}
              label="Delete"
              onClick={toggleTrash}
            />
          )}

          {/* 3-dot menu */}
          <div className="relative" ref={menuRef}>
            <ActionBtn
              icon={MoreVertical}
              label="More Options"
              onClick={(e) => {
                e.stopPropagation();
                setShowMenu((v) => !v);
                setShowMenuLabels(false);
              }}
            />
            {showMenu && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute bottom-10 right-0 z-50 w-52 rounded-xl bg-background shadow-2xl py-1.5 text-sm"
              >
                <MenuItem
                  icon={Archive}
                  label={note.archived ? "Unarchive" : "Archive"}
                  onClick={toggleArchive}
                  active={note.archived}
                />
                
                <div className="my-1.5" />

                <MenuItem
                  icon={Trash2}
                  label="Delete Note"
                  onClick={(e) => {
                    toggleTrash(e);
                    setShowMenu(false);
                  }}
                  danger
                />

                {/* Change label submenu */}
                <div className="relative">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowMenuLabels((v) => !v);
                    }}
                    className="flex w-full items-center gap-3 px-4 py-2 hover:bg-secondary/60 text-left transition-colors"
                  >
                    <Tag size={15} className="text-muted-foreground" />
                    <span className="flex-1 font-medium">Change Label</span>
                    <ChevronRight size={13} className="text-muted-foreground" />
                  </button>
                  {showMenuLabels && (
                    <div className="absolute bottom-0 right-full mr-2 w-48 rounded-xl bg-background shadow-2xl py-1.5 z-50">
                      {allLabels.length === 0 && (
                        <p className="px-4 py-2 text-xs text-muted-foreground">
                          No labels yet
                        </p>
                      )}
                      {allLabels.map((label) => (
                        <button
                          key={label}
                          onClick={(e) => {
                            toggleLabel(e, label);
                          }}
                          className="flex w-full items-center gap-3 px-4 py-2 hover:bg-secondary/60 text-left transition-colors"
                        >
                          <span
                            className={`h-4 w-4 rounded flex items-center justify-center transition-colors ${noteLabels.includes(label) ? "bg-primary" : "bg-muted/50"}`}
                          >
                            {noteLabels.includes(label) && (
                              <Check
                                size={10}
                                className="text-primary-foreground"
                              />
                            )}
                          </span>
                          <span className="text-xs font-medium">{label}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <MenuItem
                  icon={Copy}
                  label="Make a Copy"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCopy?.(note);
                    setShowMenu(false);
                  }}
                />
                <MenuItem
                  icon={FileDown}
                  label="Export as .txt"
                  onClick={exportTxt}
                />
                <MenuItem
                  icon={ExternalLink}
                  label="Open in Google Docs"
                  onClick={openGoogleDocs}
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Grammar result modal */}
      {grammarResult && createPortal(
        <div
          onClick={(e) => e.stopPropagation()}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="w-full max-w-lg rounded-2xl bg-background shadow-2xl p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-base">Grammar Suggestions</h3>
              <button
                onClick={(e) => { e.stopPropagation(); setGrammarResult(null); }}
                className="rounded-full p-1.5 hover:bg-secondary/60 text-muted-foreground transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            {grammarResult.error ? (
              <p className="text-sm text-destructive">{grammarResult.error}</p>
            ) : !grammarResult.hasErrors ? (
              <p className="text-sm text-muted-foreground">No grammar issues found. Your note looks great!</p>
            ) : (
              <>
                <div className="rounded-xl bg-muted/30 p-4 text-sm leading-relaxed max-h-40 overflow-y-auto">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 mb-2">Corrected Text</p>
                  <p className="whitespace-pre-wrap">{grammarResult.corrected}</p>
                </div>

                {grammarResult.errors?.length > 0 && (
                  <div className="flex flex-col gap-2 max-h-48 overflow-y-auto">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60">Issues Found</p>
                    {grammarResult.errors.map((err, i) => (
                      <div key={i} className="rounded-lg bg-muted/20 px-3 py-2 text-xs">
                        <span className="line-through text-destructive/70 mr-2">{err.original}</span>
                        <span className="text-primary font-medium mr-2">→ {err.suggestion}</span>
                        <span className="text-muted-foreground">{err.reason}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    onClick={(e) => { e.stopPropagation(); setGrammarResult(null); }}
                    className="rounded-lg px-4 py-2 text-sm font-medium hover:bg-secondary/60 transition-colors"
                  >
                    Dismiss
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); onUpdate(id, { content: grammarResult.corrected }); setGrammarResult(null); }}
                    className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 active:scale-95 transition-all"
                  >
                    Apply Corrections
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      , document.body)}
    </div>
  );
}

function ActionBtn({ icon: Icon, label, onClick, active, spin }) {
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        onClick(e);
      }}
      className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-black/10 ${
        active ? "text-primary" : "text-foreground/70"
      }`}
      title={label}
    >
      <Icon size={15} className={spin ? "animate-spin" : ""} />
    </button>
  );
}

function MenuItem({ icon: Icon, label, onClick, danger }) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-center gap-3 px-4 py-2 hover:bg-secondary/60 text-left text-sm ${danger ? "text-destructive" : ""}`}
    >
      <Icon
        size={15}
        className={danger ? "text-destructive" : "text-muted-foreground"}
      />
      {label}
    </button>
  );
}
