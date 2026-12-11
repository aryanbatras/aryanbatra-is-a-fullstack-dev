"use client";

import { useEffect, useRef, useState } from "react";
import {
  Activity,
  AudioLines,
  ChevronRight,
  Clipboard,
  History,
  Keyboard,
  Loader2,
  Mic,
  MicOff,
  Monitor,
  PenLine,
  Settings2,
  Sparkles,
  Square,
  Trash2,
} from "lucide-react";
import { useVoice } from "@/hooks/useVoice";
import styles from "@/styles/components/desktop/apps.module.css";

/**
 * Hex — voice mode. A dictation app modelled on Aryan's real setup:
 * tap the mic (or ⌥ Space), talk, and the transcript lands in History.
 * Dictation uses the browser speech engine; Magic cleanup uses /api/chat.
 */

type Section =
  | "dictate"
  | "general"
  | "output"
  | "history"
  | "meetings"
  | "annotate"
  | "labs";

interface Entry {
  id: string;
  text: string;
  at: string;
  cleaned?: boolean;
}

interface Settings {
  shortcutMode: "Tap" | "Hold";
  model: string;
  autoOff: boolean;
  launchAtLogin: boolean;
  cleanup: boolean;
  copyOnStop: boolean;
  language: "en-IN" | "en-US";
}

const SECTIONS: Array<{ id: Section; label: string; icon: typeof Mic }> = [
  { id: "dictate", label: "Dictate", icon: Mic },
  { id: "general", label: "General", icon: Settings2 },
  { id: "output", label: "Output", icon: AudioLines },
  { id: "history", label: "History", icon: History },
  { id: "meetings", label: "Meetings", icon: Monitor },
  { id: "annotate", label: "Annotate", icon: PenLine },
  { id: "labs", label: "Labs", icon: Activity },
];

const MODELS = [
  "Parakeet Unified English",
  "Whisper Large v3 Turbo",
  "Hex Dictation Small",
];

const TITLES: Record<Section, string> = {
  dictate: "Dictate",
  general: "General",
  output: "Output",
  history: "History",
  meetings: "Meetings",
  annotate: "Annotate",
  labs: "Labs",
};

const DEFAULTS: Settings = {
  shortcutMode: "Tap",
  model: MODELS[0],
  autoOff: true,
  launchAtLogin: true,
  cleanup: true,
  copyOnStop: false,
  language: "en-IN",
};

/** localStorage state that stays SSR-safe: load after mount, save on change. */
function useStored<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) setValue(JSON.parse(raw) as T);
    } catch {
      /* corrupt or blocked storage: keep defaults */
    }
    setReady(true);
  }, [key]);
  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* storage full: the session still works */
    }
  }, [key, ready, value]);
  return [value, setValue] as const;
}

function Switch({
  on,
  onChange,
  label,
}: {
  on: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      className={`${styles.hxSwitch} ${on ? styles.hxSwitchOn : ""}`}
      onClick={() => onChange(!on)}
    >
      <span className={styles.hxSwitchKnob} />
    </button>
  );
}

function Row({
  icon,
  title,
  sub,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  sub?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={styles.hxRow}>
      <span className={styles.hxRowIcon}>{icon}</span>
      <span className={styles.hxRowText}>
        <span className={styles.hxRowTitle}>{title}</span>
        {sub && <span className={styles.hxRowSub}>{sub}</span>}
      </span>
      <span className={styles.hxRowControl}>{children}</span>
    </div>
  );
}

function ValueButton({
  value,
  onClick,
  label,
}: {
  value: string;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      className={styles.hxValue}
      title={label}
      onClick={onClick}
    >
      {value}
      <ChevronRight size={14} />
    </button>
  );
}

export default function HexApp() {
  const [section, setSection] = useState<Section>("dictate");
  const [settings, setSettings] = useStored<Settings>("mac.hex.settings", DEFAULTS);
  const [history, setHistory] = useStored<Entry[]>("mac.hex.history", []);
  const [note, setNote] = useStored<string>("mac.hex.note", "");
  const [cleaning, setCleaning] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const { listening, interim, canDictate, start, stop } = useVoice(
    (text) => void accept(text),
    { lang: settings.language, continuous: !settings.autoOff },
  );

  const toggle = () => (listening ? stop() : start());

  const magic = async (id: string, raw: string) => {
    setCleaning(id);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "hex",
          messages: [{ role: "user", content: raw }],
        }),
      });
      const data = (await res.json()) as { text?: string };
      const cleaned = data.text?.trim();
      if (cleaned) {
        setHistory((h) =>
          h.map((e) => (e.id === id ? { ...e, text: cleaned, cleaned: true } : e)),
        );
      }
    } catch {
      /* keep the raw transcript */
    } finally {
      setCleaning(null);
    }
  };

  const accept = (text: string) => {
    const entry: Entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      text,
      at: new Date().toISOString(),
    };
    setHistory((h) => [entry, ...h].slice(0, 50));
    if (settings.copyOnStop) {
      void navigator.clipboard?.writeText(text).catch(() => undefined);
    }
    if (settings.cleanup) void magic(entry.id, text);
    setSection("history");
  };

  // ⌥ Space starts or holds dictation; Esc cancels. Scoped to this window.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "Escape" && listening) {
        stop();
        return;
      }
      if (e.altKey && e.code === "Space") {
        e.preventDefault();
        if (e.repeat) return;
        if (settings.shortcutMode === "Tap") {
          if (listening) stop();
          else start();
        } else if (!listening) {
          start();
        }
      }
    };
    const up = (e: KeyboardEvent) => {
      if (settings.shortcutMode === "Hold" && e.altKey && e.code === "Space") {
        e.preventDefault();
        stop();
      }
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [listening, settings.shortcutMode, start, stop]);

  const set = <K extends keyof Settings>(key: K, value: Settings[K]) =>
    setSettings((s) => ({ ...s, [key]: value }));

  const cycle = <T,>(list: T[], current: T): T =>
    list[(list.indexOf(current) + 1) % list.length];

  return (
    <div className={styles.hxApp}>
      <aside className={styles.hxSide}>
        <nav className={styles.hxNav}>
          {SECTIONS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className={`${styles.hxNavItem} ${section === id ? styles.hxNavItemOn : ""}`}
              onClick={() => setSection(id)}
            >
              <Icon size={15} />
              {label}
            </button>
          ))}
        </nav>

        <div className={styles.hxSideFoot}>
          <button
            type="button"
            className={styles.hxWhatsNew}
            onClick={() => setSection("labs")}
          >
            <Sparkles size={14} /> What&apos;s new
          </button>
          <div className={styles.hxVersion}>Version 1.0</div>
          <span className={styles.hxUpToDate}>
            <span className={styles.hxGreenDot} /> Up to date
          </span>
        </div>
      </aside>

      <main className={styles.hxMain}>
        <header className={styles.hxHead}>
          <h1 className={styles.hxTitle}>{TITLES[section]}</h1>
          <button
            type="button"
            className={`${styles.hxRecord} ${listening ? styles.hxRecordOn : ""}`}
            onClick={toggle}
            disabled={!canDictate}
            title={
              canDictate
                ? listening
                  ? "Stop dictation"
                  : "Start dictation"
                : "Dictation is not available in this browser"
            }
          >
            {listening ? <Square size={11} /> : <Mic size={13} />}
            {listening ? "Stop" : "Record"}
          </button>
        </header>

        {listening && (
          <div className={styles.hxListening}>
            <span className={styles.hxBars} aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
              <span />
            </span>
            <span className={styles.hxListeningText}>
              {interim || "Listening…"}
            </span>
            <span className={styles.hxListeningHint}>
              {settings.shortcutMode === "Hold" ? "release ⌥ Space" : "Esc to cancel"}
            </span>
          </div>
        )}

        <div className={styles.hxScroll}>
          {section === "dictate" && (
            <div className={styles.hxDictate}>
              <button
                type="button"
                className={`${styles.hxMic} ${listening ? styles.hxMicOn : ""}`}
                onClick={toggle}
                disabled={!canDictate}
                aria-label={listening ? "Stop dictation" : "Start dictation"}
              >
                {listening ? <Square size={24} /> : <Mic size={30} />}
              </button>
              <div className={styles.hxMicLabel}>
                {listening ? "Listening" : "Tap to dictate"}
              </div>
              <div className={styles.hxMicHint}>
                {canDictate
                  ? "⌥ Space works anywhere in this window."
                  : "This browser has no speech recognition. Open the Mac in Chrome or Edge."}
              </div>

              {history.length > 0 && (
                <div className={styles.hxRecent}>
                  <div className={styles.hxGroupLabel}>Recent</div>
                  {history.slice(0, 3).map((e) => (
                    <button
                      key={e.id}
                      type="button"
                      className={styles.hxRecentItem}
                      onClick={() => {
                        setNote(e.text);
                        setSection("annotate");
                      }}
                    >
                      <span className={styles.hxRecentText}>{e.text}</span>
                      <span className={styles.hxRecentTime}>
                        {new Date(e.at).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {section === "general" && (
            <div className={styles.hxGroup}>
              <Row icon={<Keyboard size={17} />} title="Shortcut">
                <kbd className={styles.hxKbd}>⌥</kbd>
                <kbd className={styles.hxKbd}>Space</kbd>
              </Row>
              <Row
                icon={<AudioLines size={17} />}
                title="Shortcut mode"
                sub={
                  settings.shortcutMode === "Tap"
                    ? "Tap to start, tap again to stop"
                    : "Hold the shortcut while you talk"
                }
              >
                <ValueButton
                  label="Change shortcut mode"
                  value={settings.shortcutMode}
                  onClick={() =>
                    set(
                      "shortcutMode",
                      settings.shortcutMode === "Tap" ? "Hold" : "Tap",
                    )
                  }
                />
              </Row>
              <Row
                icon={<Square size={17} />}
                title="Cancel"
                sub="Discards the recording"
              >
                <kbd className={styles.hxKbd}>Esc</kbd>
              </Row>
              <Row icon={<AudioLines size={17} />} title="Speech model">
                <ValueButton
                  label="Change speech model"
                  value={settings.model}
                  onClick={() => set("model", cycle(MODELS, settings.model))}
                />
              </Row>
              <Row icon={<PenLine size={17} />} title="Vocabulary">
                <span className={styles.hxMutedValue}>None</span>
              </Row>
              <Row icon={<Mic size={17} />} title="Microphone">
                <span className={styles.hxMutedValue}>System default</span>
              </Row>
              <Row
                icon={<MicOff size={17} />}
                title="Turn off the mic when not dictating"
                sub="The mic opens only while you dictate; the first moment can be clipped"
              >
                <Switch
                  label="Turn off the mic when not dictating"
                  on={settings.autoOff}
                  onChange={(v) => set("autoOff", v)}
                />
              </Row>
              <Row icon={<Monitor size={17} />} title="Launch at login">
                <Switch
                  label="Launch at login"
                  on={settings.launchAtLogin}
                  onChange={(v) => set("launchAtLogin", v)}
                />
              </Row>
              <button
                type="button"
                className={styles.hxAdvanced}
                onClick={() => setSection("labs")}
              >
                Advanced <ChevronRight size={13} />
              </button>
            </div>
          )}

          {section === "output" && (
            <div className={styles.hxGroup}>
              <Row
                icon={<Sparkles size={17} />}
                title="Clean up with Magic"
                sub="Removes filler words and fixes punctuation when you stop"
              >
                <Switch
                  label="Clean up with Magic"
                  on={settings.cleanup}
                  onChange={(v) => set("cleanup", v)}
                />
              </Row>
              <Row
                icon={<Clipboard size={17} />}
                title="Copy when done"
                sub="Puts the transcript on the clipboard"
              >
                <Switch
                  label="Copy when done"
                  on={settings.copyOnStop}
                  onChange={(v) => set("copyOnStop", v)}
                />
              </Row>
              <Row
                icon={<AudioLines size={17} />}
                title="Language"
                sub="Which language the mic listens for"
              >
                <ValueButton
                  label="Change dictation language"
                  value={settings.language === "en-IN" ? "English (India)" : "English (US)"}
                  onClick={() =>
                    set("language", settings.language === "en-IN" ? "en-US" : "en-IN")
                  }
                />
              </Row>
              <Row
                icon={<Mic size={17} />}
                title="Microphone"
                sub="Used by the browser speech engine"
              >
                <span className={styles.hxMutedValue}>System default</span>
              </Row>
            </div>
          )}

          {section === "history" && (
            <div className={styles.hxGroup}>
              {history.length === 0 ? (
                <div className={styles.hxEmpty}>
                  <History size={22} />
                  <div className={styles.hxEmptyTitle}>No dictations yet</div>
                  <div className={styles.hxEmptyText}>
                    Press Record or hold ⌥ Space, then talk. Transcripts stay on
                    this Mac.
                  </div>
                  <button
                    type="button"
                    className={styles.hxButton}
                    onClick={() => {
                      setSection("dictate");
                      if (canDictate) start();
                    }}
                  >
                    <Mic size={13} /> Start dictating
                  </button>
                </div>
              ) : (
                history.map((e) => (
                  <div key={e.id} className={styles.hxHistoryRow}>
                    <div className={styles.hxHistoryText}>{e.text}</div>
                    <div className={styles.hxHistoryMeta}>
                      <span>
                        {new Date(e.at).toLocaleString([], {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                      {cleaning === e.id ? (
                        <span className={styles.hxCleanBadge}>
                          <Loader2 size={10} className={styles.gameSpin} /> Magic
                        </span>
                      ) : (
                        e.cleaned && <span className={styles.hxCleanBadge}>Magic</span>
                      )}
                      <button
                        type="button"
                        className={styles.hxRowBtn}
                        title="Open in Annotate"
                        onClick={() => {
                          setNote(e.text);
                          setSection("annotate");
                        }}
                      >
                        <PenLine size={12} />
                      </button>
                      <button
                        type="button"
                        className={styles.hxRowBtn}
                        title="Copy transcript"
                        onClick={() =>
                          void navigator.clipboard?.writeText(e.text).catch(() => undefined)
                        }
                      >
                        <Clipboard size={12} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {section === "meetings" && (
            <div className={styles.hxEmpty}>
              <Monitor size={22} />
              <div className={styles.hxEmptyTitle}>No meetings recorded</div>
              <div className={styles.hxEmptyText}>
                Meetings need system audio. This browser build records the
                microphone only, so nothing is captured behind your back.
              </div>
            </div>
          )}

          {section === "annotate" && (
            <div className={styles.hxAnnotate}>
              <div className={styles.hxGroupLabel}>Note</div>
              <textarea
                className={styles.hxNote}
                value={note}
                placeholder="Open a transcript from History, or write a note here."
                onChange={(e) => setNote(e.target.value)}
              />
              <div className={styles.hxNoteFoot}>Saved on this Mac.</div>
            </div>
          )}

          {section === "labs" && (
            <div className={styles.hxGroup}>
              <div className={styles.hxLabNote}>
                Dictation runs on the browser&apos;s speech engine. Model names
                are illustrative, not a local install.
              </div>
              <Row
                icon={<AudioLines size={17} />}
                title="Speech model"
                sub="Shown in Settings"
              >
                <ValueButton
                  label="Change speech model"
                  value={settings.model}
                  onClick={() => set("model", cycle(MODELS, settings.model))}
                />
              </Row>
              <Row
                icon={<Trash2 size={17} />}
                title="Clear dictation history"
                sub={`${history.length} transcript${history.length === 1 ? "" : "s"} on this Mac`}
              >
                <button
                  type="button"
                  className={`${styles.hxButton} ${confirmClear ? styles.hxButtonDanger : ""}`}
                  onClick={() => {
                    if (!confirmClear) {
                      setConfirmClear(true);
                      return;
                    }
                    setHistory([]);
                    setNote("");
                    setConfirmClear(false);
                  }}
                  onBlur={() => setConfirmClear(false)}
                >
                  {confirmClear ? "Confirm clear" : "Clear"}
                </button>
              </Row>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
