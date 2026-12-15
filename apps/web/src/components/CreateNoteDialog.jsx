import { useState, useEffect, useRef } from 'react';
import ReactQuill from 'react-quill';
import 'react-quill/dist/quill.snow.css';
import { Button } from './ui';
import { useVoiceDictation, VOICE_LANGS, useGrammarCheck } from '../lib/hooks';
import { useAuth } from '../context/AuthContext';
import { X, Mic, MicOff, Bell, Archive, MoreVertical, Palette, Pin, Download, Undo2, Redo2, Tag, Check, Trash2, Copy, ExternalLink, ChevronRight, Sparkles, AlertCircle, SpellCheck, RotateCcw } from 'lucide-react';

const quillModules = {
  toolbar: [
    ['bold', 'italic', 'underline', 'strike'],
    [{ list: 'ordered' }, { list: 'bullet' }],
    ['clean'],
  ],
};

const quillFormats = ['bold', 'italic', 'underline', 'strike', 'list', 'bullet'];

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

function getTomorrow8am() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(8, 0, 0, 0);
  return d;
}

function getToday8am() {
  const d = new Date();
  d.setHours(8, 0, 0, 0);
  return d;
}

function getNextWeek() {
  const d = new Date();
  d.setDate(d.getDate() + 7);
  d.setHours(8, 0, 0, 0);
  return d;
}

function formatReminderLabel(date) {
  if (!date) return null;
  const d = new Date(date);
  const now = new Date();
  const tomorrow = new Date(); tomorrow.setDate(now.getDate() + 1);
  const isToday = d.toDateString() === now.toDateString();
  const isTomorrow = d.toDateString() === tomorrow.toDateString();
  const timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (isToday) return `Today, ${timeStr}`;
  if (isTomorrow) return `Tomorrow, ${timeStr}`;
  return `${d.toLocaleDateString([], { month: 'short', day: 'numeric' })}, ${timeStr}`;
}

function formatEditedTime(date) {
  if (!date) return null;
  const d = new Date(date);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function CreateNoteDialog({ onClose, onCreate, onUpdate, onCopy, onDelete, note, allLabels = [] }) {
  const { token } = useAuth();
  const editing = Boolean(note);
  const [form, setForm] = useState({
    title: note?.title ?? '',
    content: note?.content ?? '',
    pinned: note?.pinned ?? false,
    color: note?.color ?? 'transparent',
    reminder: note?.reminder ?? null,
    archived: note?.archived ?? false,
    labels: note?.labels ?? [],
  });
  const [loading, setLoading] = useState(false);
  const [showReminderPicker, setShowReminderPicker] = useState(false);
  const [showLabelPicker, setShowLabelPicker] = useState(false);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showLangSelector, setShowLangSelector] = useState(false);
  const [labelInput, setLabelInput] = useState('');
  const [customDate, setCustomDate] = useState('');
  const [customTime, setCustomTime] = useState('08:00');
  const [voiceLang, setVoiceLang] = useState('auto');
  const [showMore, setShowMore] = useState(false);
  const [showMoreLabels, setShowMoreLabels] = useState(false);
  const moreRef = useRef(null);
  const dialogRef = useRef(null);
  const reminderRef = useRef(null);
  const labelRef = useRef(null);
  const colorRef = useRef(null);
  const quillRef = useRef(null);

  // Track last edited time
  const [lastEdited] = useState(() => note?.updatedAt ?? note?.createdAt ?? new Date());

  const set = (k) => (val) => setForm(f => ({ ...f, [k]: val }));

  const { isListening, toggleListening, detectedLang } = useVoiceDictation((transcript) => {
    setForm(f => ({
      ...f,
      content: f.content + (f.content.endsWith('</p>') ? `<p>${transcript}</p>` : transcript),
    }));
  }, voiceLang);

  const { suggestion, checking, check, dismiss, error } = useGrammarCheck();

  const toggleArchive = () => set('archived')(!form.archived);

  const toggleLabel = (label) => {
    const next = form.labels.includes(label)
      ? form.labels.filter(l => l !== label)
      : [...form.labels, label];
    set('labels')(next);
  };

  const addNewLabel = () => {
    const trimmed = labelInput.trim();
    if (!trimmed || form.labels.includes(trimmed)) return;
    set('labels')([...form.labels, trimmed]);
    setLabelInput('');
  };

  // Close reminder picker when clicking outside
  useEffect(() => {
    function handleOutside(e) {
      if (reminderRef.current && !reminderRef.current.contains(e.target)) {
        setShowReminderPicker(false);
      }
      if (labelRef.current && !labelRef.current.contains(e.target)) {
        setShowLabelPicker(false);
      }
      if (colorRef.current && !colorRef.current.contains(e.target)) {
        setShowColorPicker(false);
      }
      if (moreRef.current && !moreRef.current.contains(e.target)) {
        setShowMore(false);
      }
    }
    if (showReminderPicker || showLabelPicker || showMore || showColorPicker) document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [showReminderPicker, showLabelPicker, showMore, showColorPicker]);

  // Use refs to keep track of state for the event listener without triggering re-renders
  const formRef = useRef(form);
  const loadingRef = useRef(loading);
  
  useEffect(() => { formRef.current = form; }, [form]);
  useEffect(() => { loadingRef.current = loading; }, [loading]);

  useEffect(() => {
    async function handleClickOutside(event) {
      if (dialogRef.current && !dialogRef.current.contains(event.target)) {
        // If pickers are open, we might want to close them instead of submitting
        // but for now let's follow the user's intent to save on close.
        if (loadingRef.current) return;
        
        const currentForm = formRef.current;
        if (!currentForm.title && !currentForm.content) { 
          onClose(); 
          return; 
        }

        setLoading(true);
        try {
          console.log('[CreateNoteDialog] Auto-saving on click outside...');
          const reminderVal = currentForm.reminder instanceof Date ? currentForm.reminder.getTime() : currentForm.reminder;
          const submission = {
            ...currentForm,
            reminder: reminderVal ?? undefined,
          };
          // Remove null fields that the schema doesn't accept
          Object.keys(submission).forEach(k => { if (submission[k] === null) delete submission[k]; });

          if (editing) {
            await onUpdate(note._id ?? note.id, submission);
          } else {
            await onCreate(submission);
          }
          onClose();
        } catch (err) {
          console.error('[CreateNoteDialog] Auto-save failed:', err);
          setLoading(false);
        }
      }
    }
    
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [editing, note, onUpdate, onCreate, onClose]);

  function applyReminder(date) {
    set('reminder')(date);
    setShowReminderPicker(false);
  }

  function applyCustomReminder() {
    if (!customDate) return;
    const [h, m] = customTime.split(':').map(Number);
    const d = new Date(customDate);
    d.setHours(h, m, 0, 0);
    applyReminder(d);
  }

  function openGoogleDocs() {
    const text = `${form.title ? form.title + '\n\n' : ''}${form.content.replace(/<[^>]+>/g, '')}`;
    navigator.clipboard.writeText(text).catch(() => {});
    window.open('https://docs.google.com/document/create', '_blank');
  }

  function handleExport() {
    const text = `${form.title ? form.title + '\n\n' : ''}${form.content.replace(/<[^>]+>/g, '')}`;
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${form.title || 'note'}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleUndo() {
    document.execCommand('undo');
  }

  function handleRedo() {
    document.execCommand('redo');
  }

  async function submit() {
    if (loading) return;
    if (!form.title && !form.content) { onClose(); return; }
    setLoading(true);
    try {
      // Ensure reminder is a timestamp (number) for Convex, never null
      const reminderVal = form.reminder instanceof Date ? form.reminder.getTime() : form.reminder;
      const submission = {
        ...form,
        reminder: reminderVal ?? undefined,
      };
      Object.keys(submission).forEach(k => { if (submission[k] === null) delete submission[k]; });

      if (editing) {
        await onUpdate(note._id ?? note.id, submission);
      } else {
        await onCreate(submission);
      }
      onClose();
    } catch (err) {
      console.error('[CreateNoteDialog] Manual save failed:', err);
      setLoading(false);
    }
  }

  const reminderLabel = formatReminderLabel(form.reminder);
  const editedLabel = formatEditedTime(lastEdited);
  const isDark = document.documentElement.classList.contains("dark");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/60 p-4 backdrop-blur-[2px]">
      <div
        ref={dialogRef}
        style={{ 
          backgroundColor: form.color && form.color !== 'transparent' 
            ? (isDark ? KEEP_COLORS.find(c => c.color === form.color || c.darkColor === form.color)?.darkColor || form.color : form.color)
            : undefined 
        }}
        className={`w-full max-w-xl rounded-lg bg-background shadow-2xl overflow-hidden ${form.color && form.color !== 'transparent' ? 'text-slate-900 dark:text-slate-100' : ''}`}
      >
        <div className="relative p-4">
          <button
            onClick={() => set('pinned')(!form.pinned)}
            className={`absolute right-4 top-4 rounded-full p-2 transition-colors hover:bg-black/5 ${form.pinned ? 'text-primary' : 'text-muted-foreground'}`}
          >
            <Pin size={20} fill={form.pinned ? 'currentColor' : 'none'} />
          </button>

          <input
            className={`w-full border-0 bg-transparent px-0 text-xl font-bold placeholder:text-muted-foreground/60 focus:outline-none focus:ring-0 ${form.color && form.color !== 'transparent' ? 'placeholder:text-slate-500' : ''}`}
            placeholder="Title"
            value={form.title}
            onChange={(e) => set('title')(e.target.value)}
            autoFocus
          />

          <div className="mt-4 rich-text-editor min-h-[300px]">
            <ReactQuill
              ref={quillRef}
              theme="snow"
              value={form.content}
              onChange={(val) => { set('content')(val); check(val); }}
              modules={quillModules}
              formats={quillFormats}
              placeholder="Note"
              className="h-full border-none"
            />
          </div>

          {/* Grammar suggestion panel */}
          {(checking || suggestion || error) && (
            <div className="mt-3 rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm">
              {checking && (
                <div className="flex items-center gap-2 text-muted-foreground text-xs">
                  <Sparkles size={13} className="animate-pulse text-primary" />
                  Checking grammar…
                </div>
              )}
              {error && !checking && (
                <div className="flex items-center justify-between gap-2 text-xs text-destructive">
                  <span className="flex items-center gap-1.5"><AlertCircle size={13} />{error}</span>
                  <button onClick={dismiss}><X size={13} /></button>
                </div>
              )}
              {suggestion && !checking && (
                <>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-medium text-xs text-primary">
                      <AlertCircle size={13} />
                      {suggestion.errors.length} grammar {suggestion.errors.length === 1 ? 'issue' : 'issues'} found
                    </div>
                    <button onClick={dismiss} className="text-muted-foreground hover:text-foreground shrink-0">
                      <X size={13} />
                    </button>
                  </div>
                  <ul className="mt-2 space-y-1.5">
                    {suggestion.errors.map((e, i) => (
                      <li key={i} className="text-xs">
                        <span className="line-through text-destructive/70">{e.original}</span>
                        {' → '}
                        <span className="font-medium text-foreground">{e.suggestion}</span>
                        {e.reason && <span className="ml-1 text-muted-foreground">({e.reason})</span>}
                      </li>
                    ))}
                  </ul>
                  <button
                    onClick={() => { set('content')(suggestion.corrected); dismiss(); }}
                    className="mt-2.5 rounded-md bg-primary px-3 py-1 text-xs font-medium text-primary-foreground hover:opacity-90"
                  >
                    Apply corrections
                  </button>
                </>
              )}
            </div>
          )}

          {reminderLabel && (
            <div className="mt-4 inline-flex items-center gap-1 rounded-full bg-black/5 px-3 py-1 text-xs font-medium">
              <Bell size={12} />
              {reminderLabel}
              <button onClick={() => set('reminder')(null)} className="ml-1 hover:text-destructive">
                <X size={10} />
              </button>
            </div>
          )}

          {/* Label chips */}
          {form.labels.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {form.labels.map(label => (
                <span key={label} className="inline-flex items-center gap-1 rounded-full bg-black/5 px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                  {label}
                  <button onClick={() => toggleLabel(label)} className="hover:text-destructive"><X size={10} /></button>
                </span>
              ))}
            </div>
          )}

          {/* Footer */}
          <div className="mt-6 flex items-center justify-between">
            <div className="flex gap-1 items-center">
              {/* Bell / Reminder with popover */}
              <div className="relative" ref={reminderRef}>
                <ActionButton
                  icon={Bell}
                  label="Remind me"
                  onClick={() => setShowReminderPicker(v => !v)}
                  active={!!form.reminder}
                />
                {showReminderPicker && (
                  <div className="absolute bottom-full left-0 mb-2 z-50 w-56 rounded-xl bg-background shadow-xl p-2 text-sm">
                    <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Pick a time</p>
                    <button
                      onClick={() => applyReminder(getTomorrow8am())}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 hover:bg-secondary/60 font-medium"
                    >
                      <Bell size={14} className="text-primary" />
                      <span>Tomorrow</span>
                      <span className="ml-auto text-xs text-muted-foreground">8:00 AM</span>
                    </button>
                    <button
                      onClick={() => applyReminder(getToday8am())}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 hover:bg-secondary/60"
                    >
                      <Bell size={14} className="text-muted-foreground" />
                      <span>Today</span>
                      <span className="ml-auto text-xs text-muted-foreground">8:00 AM</span>
                    </button>
                    <button
                      onClick={() => applyReminder(getNextWeek())}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 hover:bg-secondary/60"
                    >
                      <Bell size={14} className="text-muted-foreground" />
                      <span>Next week</span>
                      <span className="ml-auto text-xs text-muted-foreground">Mon, 8:00 AM</span>
                    </button>
                    <div className="my-1 border-t border-transparent" />
                    <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Custom</p>
                    <div className="flex gap-1 px-2 pb-1">
                      <input
                        type="date"
                        value={customDate}
                        onChange={e => setCustomDate(e.target.value)}
                        className="flex-1 rounded-md bg-muted/30 px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                      />
                      <input
                        type="time"
                        value={customTime}
                        onChange={e => setCustomTime(e.target.value)}
                        className="w-20 rounded-md bg-muted/30 px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                      />
                    </div>
                    <button
                      onClick={applyCustomReminder}
                      disabled={!customDate}
                      className="mx-2 mb-1 w-[calc(100%-1rem)] rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground disabled:opacity-40 hover:opacity-90"
                    >
                      Set reminder
                    </button>
                  </div>
                )}
              </div>

              {/* Color picker */}
              <div className="relative" ref={colorRef}>
                <ActionButton
                  icon={Palette}
                  label="Change color"
                  onClick={() => setShowColorPicker(v => !v)}
                  active={form.color && form.color !== 'transparent'}
                />
                {showColorPicker && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute bottom-full left-0 mb-2 z-50 flex flex-wrap gap-1.5 w-40 rounded-xl bg-background shadow-2xl p-2"
                  >
                    {KEEP_COLORS.map((c) => (
                      <button
                        key={c.name}
                        onClick={() => { set('color')(isDark ? c.darkColor : c.color); setShowColorPicker(false); }}
                        title={c.name}
                        className={`h-7 w-7 rounded-full border border-border transition-transform hover:scale-110 active:scale-95 ${
                          (isDark ? form.color === c.darkColor : form.color === c.color) ? "ring-2 ring-primary ring-offset-1" : ""
                        }`}
                        style={{ backgroundColor: isDark ? (c.darkColor === "transparent" ? undefined : c.darkColor) : (c.color === "transparent" ? undefined : c.color) }}
                      >
                        {c.color === "transparent" && <X size={12} className="m-auto text-muted-foreground" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <ActionButton icon={Archive} label="Archive" onClick={toggleArchive} active={form.archived} />
              <ActionButton
                icon={SpellCheck}
                label="Check grammar"
                onClick={() => {
                  const plainText = (form.title ? form.title + '\n\n' : '') + form.content.replace(/<[^>]+>/g, '');
                  if (plainText.trim()) check(plainText);
                }}
                active={!!suggestion}
              />
              {/* Label picker */}
              <div className="relative" ref={labelRef}>
                <ActionButton
                  icon={Tag}
                  label="Add label"
                  onClick={() => setShowLabelPicker(v => !v)}
                  active={form.labels.length > 0}
                />
                {showLabelPicker && (
                  <div className="absolute bottom-full left-0 mb-2 z-50 w-52 rounded-xl bg-background shadow-xl p-2 text-sm">
                    <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Labels</p>
                    <div className="flex gap-1 px-2 pb-1">
                      <input
                        autoFocus
                        value={labelInput}
                        onChange={e => setLabelInput(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && addNewLabel()}
                        placeholder="New label..."
                        className="flex-1 rounded-md bg-muted/30 px-2.5 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                      />
                      <button onClick={addNewLabel} className="rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90">Add</button>
                    </div>
                    {[...new Set([...allLabels, ...form.labels])].map(label => (
                      <button
                        key={label}
                        onClick={() => toggleLabel(label)}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-1.5 hover:bg-secondary/60 text-left"
                      >
                        <span className={`h-3.5 w-3.5 rounded-sm flex items-center justify-center ${form.labels.includes(label) ? 'bg-primary' : 'bg-muted/50'}`}>
                          {form.labels.includes(label) && <Check size={9} className="text-primary-foreground" />}
                        </span>
                        <span className="text-xs">{label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <ActionButton
                icon={isListening ? MicOff : Mic}
                label={isListening ? 'Stop recording' : 'Voice note'}
                onClick={() => {
                  setShowLangSelector(v => !v);
                  if (!showLangSelector) toggleListening();
                }}
                listening={isListening}
              />
              {/* Language selector — show only when clicked */}
              {showLangSelector && (
                <div className="flex items-center gap-0.5 ml-0.5">
                  {VOICE_LANGS.map(l => (
                    <button
                      key={l.code}
                      onClick={() => setVoiceLang(l.code)}
                      className={`rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors ${
                        voiceLang === l.code
                          ? 'bg-primary text-primary-foreground'
                          : 'text-muted-foreground hover:bg-secondary'
                      }`}
                    >
                      {l.label}
                    </button>
                  ))}
                </div>
              )}
              {isListening && detectedLang && (
                <span className="text-[11px] text-muted-foreground ml-1">
                  ({VOICE_LANGS.find(l => l.code === detectedLang)?.label})
                </span>
              )}

              {/* Spacer */}
              <div className="mx-1 h-5 w-px" />

              {/* Export */}
              <ActionButton icon={Download} label="Export note" onClick={handleExport} />

              {/* Undo / Redo */}
              <ActionButton icon={Undo2} label="Undo" onClick={handleUndo} />
              <ActionButton icon={Redo2} label="Redo" onClick={handleRedo} />

              {/* More menu */}
              <div className="relative" ref={moreRef}>
                <ActionButton
                  icon={MoreVertical}
                  label="More"
                  onClick={(e) => { e.stopPropagation(); setShowMore(v => !v); setShowMoreLabels(false); }}
                />
                {showMore && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute bottom-full right-0 mb-2 z-50 w-52 rounded-xl bg-background shadow-xl py-1.5 text-sm"
                  >
                    <button
                      onClick={() => { toggleArchive(); setShowMore(false); }}
                      className="flex w-full items-center gap-3 px-4 py-2 hover:bg-secondary/60 text-left"
                    >
                      <Archive size={15} className="text-muted-foreground" />
                      {form.archived ? 'Unarchive' : 'Archive'}
                    </button>

                    <div className="my-1.5" />

                    <button
                      onClick={() => { onDelete?.(note?._id ?? note?.id); setShowMore(false); onClose(); }}
                      className="flex w-full items-center gap-3 px-4 py-2 hover:bg-secondary/60 text-left text-destructive"
                    >
                      <Trash2 size={15} className="text-destructive" />
                      Delete Note
                    </button>

                    {/* Change Label submenu */}
                    <div className="relative">
                      <button
                        onClick={(e) => { e.stopPropagation(); setShowMoreLabels(v => !v); }}
                        className="flex w-full items-center gap-3 px-4 py-2 hover:bg-secondary/60 text-left"
                      >
                        <Tag size={15} className="text-muted-foreground" />
                        <span className="flex-1">Change Label</span>
                        <ChevronRight size={13} className="text-muted-foreground" />
                      </button>
                      {showMoreLabels && (
                        <div className="absolute bottom-0 right-full mr-2 w-48 rounded-xl bg-background shadow-xl py-1.5 z-50">
                          {allLabels.length === 0 && (
                            <p className="px-4 py-2 text-xs text-muted-foreground">No labels yet</p>
                          )}
                          {allLabels.map(label => (
                            <button
                              key={label}
                              onClick={(e) => { e.stopPropagation(); toggleLabel(label); }}
                              className="flex w-full items-center gap-3 px-4 py-2 hover:bg-secondary/60 text-left"
                            >
                              <span className={`h-4 w-4 rounded flex items-center justify-center ${form.labels.includes(label) ? 'bg-primary' : 'bg-muted/50'}`}>
                                {form.labels.includes(label) && <Check size={10} className="text-primary-foreground" />}
                              </span>
                              <span className="text-xs font-medium">{label}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <button
                      onClick={() => { onCopy?.({ ...form, _id: note?._id ?? note?.id }); setShowMore(false); onClose(); }}
                      className="flex w-full items-center gap-3 px-4 py-2 hover:bg-secondary/60 text-left"
                    >
                      <Copy size={15} className="text-muted-foreground" />
                      Make a Copy
                    </button>
                    <button
                      onClick={() => { handleExport(); setShowMore(false); }}
                      className="flex w-full items-center gap-3 px-4 py-2 hover:bg-secondary/60 text-left"
                    >
                      <Download size={15} className="text-muted-foreground" />
                      Export as .txt
                    </button>
                    <button
                      onClick={() => { openGoogleDocs(); setShowMore(false); }}
                      className="flex w-full items-center gap-3 px-4 py-2 hover:bg-secondary/60 text-left"
                    >
                      <ExternalLink size={15} className="text-muted-foreground" />
                      Open in Google Docs
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-col items-end gap-1 self-start">
              {editedLabel && (
                <span className="text-xs text-muted-foreground">Edited {editedLabel}</span>
              )}
              <Button variant="ghost" onClick={submit} disabled={loading} className="hover:bg-black/5 h-9">
                {loading ? 'Saving...' : 'Close'}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ActionButton({ icon: Icon, label, onClick, active, listening }) {
  return (
    <button
      onClick={onClick}
      className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors hover:bg-black/5 ${
        listening
          ? 'text-destructive bg-destructive/10'
          : active
          ? 'text-primary'
          : 'text-foreground hover:text-foreground'
      }`}
      title={label}
    >
      <Icon size={18} className={listening ? 'mic-listening' : ''} />
    </button>
  );
}
