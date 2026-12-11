"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  ChevronDown,
  FileText,
  FolderGit2,
  GitBranch,
  History,
  Loader2,
  Mic,
  MicOff,
  PanelLeft,
  PenLine,
  Plus,
  Search,
  X,
} from "lucide-react";
import { useVoice } from "@/hooks/useVoice";
import styles from "@/styles/components/desktop/apps.module.css";

/**
 * OpenCode — the desktop app Aryan codes in, recreated inside the Mac.
 * Replies come from /api/chat (server-side key); without a key the route
 * answers from the same facts locally, so the app never shows an empty screen.
 */

interface Message {
  role: "user" | "assistant";
  content: string;
}

interface Session {
  id: string;
  title: string;
  messages: Message[];
}

const SESSIONS: Session[] = [
  { id: "session", title: "Session", messages: [] },
  { id: "a2b", title: "A2B API review", messages: [] },
  { id: "browser", title: "Browser AI notes", messages: [] },
  { id: "portfolio", title: "Portfolio rewrite", messages: [] },
];

const MODELS = ["DeepSeek V4.1 Flash Free"];
const REPO = "aryanbatras-core";
const BRANCH = "main";
const CWD = "/Users/aryan/Documents/dec/aryanbatras/aryanbatras-core";

let nextSession = 1;

export default function OpenCodeApp() {
  const [sessions, setSessions] = useState<Session[]>(SESSIONS);
  const [activeId, setActiveId] = useState("session");
  const [input, setInput] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [drawer, setDrawer] = useState(false);
  const [menu, setMenu] = useState<"history" | "model" | "effort" | null>(null);
  const [agentMode, setAgentMode] = useState<"Build" | "Plan">("Build");
  const [effort, setEffort] = useState<"Max" | "Default">("Max");
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const active = sessions.find((s) => s.id === activeId) ?? sessions[0];
  const busy = busyId === active.id;

  const { listening, interim, canDictate, start, stop } = useVoice((text) =>
    void send(text),
  );

  const patch = (id: string, fn: (s: Session) => Session) =>
    setSessions((all) => all.map((s) => (s.id === id ? fn(s) : s)));

  const send = async (raw?: string) => {
    const text = (raw ?? input).trim();
    if (!text || busyId) return;
    const id = active.id;
    const next: Message[] = [...active.messages, { role: "user", content: text }];
    patch(id, (s) => ({
      ...s,
      title:
        s.messages.length === 0 && s.title === "Session"
          ? text.length > 28
            ? `${text.slice(0, 28)}…`
            : text
          : s.title,
      messages: next,
    }));
    setInput("");
    setBusyId(id);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "opencode", messages: next.slice(-12) }),
      });
      const data = (await res.json()) as { text?: string };
      patch(id, (s) => ({
        ...s,
        messages: [
          ...s.messages,
          {
            role: "assistant",
            content: data.text ?? "The agent is offline. Try again.",
          },
        ],
      }));
    } catch {
      patch(id, (s) => ({
        ...s,
        messages: [
          ...s.messages,
          { role: "assistant", content: "No connection to the agent. Try again." },
        ],
      }));
    } finally {
      setBusyId(null);
    }
  };

  const addSession = () => {
    nextSession += 1;
    const id = `session-${nextSession}`;
    setSessions((all) => [...all, { id, title: "Session", messages: [] }]);
    setActiveId(id);
    setDrawer(false);
    setInput("");
  };

  const closeSession = (id: string) => {
    setSessions((all) => {
      if (all.length === 1) return all;
      const rest = all.filter((s) => s.id !== id);
      if (id === activeId) setActiveId(rest[0].id);
      return rest;
    });
  };

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [active.messages, busy]);

  useEffect(() => {
    inputRef.current?.focus();
  }, [activeId]);

  return (
    <div className={styles.ocApp}>
      <header className={styles.ocTop}>
        <div className={styles.ocTopIcons}>
          <button
            type="button"
            className={styles.ocTopBtn}
            title={drawer ? "Hide sessions" : "Show sessions"}
            onClick={() => setDrawer((v) => !v)}
          >
            <PanelLeft size={14} />
          </button>
          <button
            type="button"
            className={styles.ocTopBtn}
            title="Search"
            onClick={() => inputRef.current?.focus()}
          >
            <Search size={14} />
          </button>
          <button
            type="button"
            className={`${styles.ocTopBtn} ${menu === "history" ? styles.ocTopBtnOn : ""}`}
            title="Session history"
            onClick={() => setMenu((m) => (m === "history" ? null : "history"))}
          >
            <History size={14} />
          </button>
        </div>

        <div className={styles.ocTabs}>
          {sessions.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`${styles.ocTab} ${s.id === activeId ? styles.ocTabActive : ""}`}
              onClick={() => {
                setActiveId(s.id);
                setMenu(null);
              }}
            >
              {s.id === activeId ? <PenLine size={12} /> : <FileText size={12} />}
              <span className={styles.ocTabName}>{s.title}</span>
              {sessions.length > 1 && (
                <span
                  role="button"
                  tabIndex={-1}
                  aria-label={`Close ${s.title}`}
                  className={styles.ocTabClose}
                  onClick={(e) => {
                    e.stopPropagation();
                    closeSession(s.id);
                  }}
                >
                  <X size={11} />
                </span>
              )}
            </button>
          ))}
          <button
            type="button"
            className={styles.ocNewTab}
            title="New session"
            onClick={addSession}
          >
            <Plus size={14} />
          </button>
        </div>

        <span className={styles.ocAvatar} title="Aryan Batra">
          AB
        </span>

        {menu === "history" && (
          <div className={styles.ocMenu}>
            <div className={styles.ocMenuLabel}>Sessions</div>
            {sessions.map((s) => (
              <button
                key={s.id}
                type="button"
                className={styles.ocMenuItem}
                onClick={() => {
                  setActiveId(s.id);
                  setMenu(null);
                }}
              >
                <FileText size={12} />
                <span>{s.title}</span>
                <span className={styles.ocMenuMeta}>{s.messages.length / 2 || 0} turns</span>
              </button>
            ))}
          </div>
        )}
      </header>

      <div className={styles.ocBody}>
        {drawer && (
          <aside className={styles.ocDrawer}>
            <div className={styles.ocMenuLabel}>Sessions</div>
            {sessions.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`${styles.ocDrawerItem} ${s.id === activeId ? styles.ocDrawerItemOn : ""}`}
                onClick={() => {
                  setActiveId(s.id);
                  setDrawer(false);
                }}
              >
                <span className={styles.ocDrawerTitle}>{s.title}</span>
                <span className={styles.ocDrawerMeta}>
                  {s.messages.length ? `${s.messages.length} msgs` : "new"}
                </span>
              </button>
            ))}
            <button type="button" className={styles.ocDrawerNew} onClick={addSession}>
              <Plus size={12} /> New session
            </button>
          </aside>
        )}

        <div className={styles.ocStage}>
          {active.messages.length === 0 ? (
            <div className={styles.ocBlank}>
              <div className={styles.ocWordmark}>opencode</div>
              {listening && (
                <div className={styles.ocLive}>
                  {interim || "Listening…"}
                </div>
              )}
            </div>
          ) : (
            <div ref={scrollRef} className={styles.ocThread}>
              <div className={styles.ocThreadInner}>
                {active.messages.map((m, i) =>
                  m.role === "user" ? (
                    <div key={i} className={styles.ocUserMsg}>
                      {m.content}
                    </div>
                  ) : (
                    <div key={i} className={styles.ocAgentMsg}>
                      <div className={styles.ocAgentName}>opencode</div>
                      <div className={styles.ocAgentBody}>{m.content}</div>
                    </div>
                  ),
                )}
                {busy && (
                  <div className={styles.ocAgentMsg}>
                    <div className={styles.ocAgentName}>opencode</div>
                    <div className={styles.ocThinking}>
                      <Loader2 size={12} className={styles.gameSpin} />
                      working
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          <div className={styles.ocDock}>
            <div className={styles.ocComposer}>
              <textarea
                ref={inputRef}
                className={styles.ocInput}
                value={input}
                rows={1}
                placeholder="Ask anything, / for commands, @ for context..."
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void send();
                  }
                }}
              />
              <div className={styles.ocComposerBar}>
                <button
                  type="button"
                  className={styles.ocChip}
                  title="Agent mode"
                  onClick={() =>
                    setAgentMode((m) => (m === "Build" ? "Plan" : "Build"))
                  }
                >
                  {agentMode}
                  <ChevronDown size={11} />
                </button>
                <button
                  type="button"
                  className={styles.ocChip}
                  title="Model"
                  onClick={() =>
                    setMenu((m) => (m === "model" ? null : "model"))
                  }
                >
                  {MODELS[0]}
                  <span className={styles.ocFree}>Free</span>
                  <ChevronDown size={11} />
                </button>
                <button
                  type="button"
                  className={styles.ocChip}
                  title="Reasoning effort"
                  onClick={() =>
                    setMenu((m) => (m === "effort" ? null : "effort"))
                  }
                >
                  {effort}
                  <ChevronDown size={11} />
                </button>

                {menu === "model" && (
                  <div className={`${styles.ocPopover} ${styles.ocPopoverModel}`}>
                    <button
                      type="button"
                      className={styles.ocPopoverItem}
                      onClick={() => setMenu(null)}
                    >
                      <span>DeepSeek V4.1 Flash Free</span>
                      <span className={styles.ocFree}>Free</span>
                    </button>
                    <div className={styles.ocPopoverNote}>
                      Configured on Aryan&apos;s server key.
                    </div>
                  </div>
                )}
                {menu === "effort" && (
                  <div className={`${styles.ocPopover} ${styles.ocPopoverEffort}`}>
                    {(["Max", "Default"] as const).map((v) => (
                      <button
                        key={v}
                        type="button"
                        className={`${styles.ocPopoverItem} ${effort === v ? styles.ocPopoverItemOn : ""}`}
                        onClick={() => {
                          setEffort(v);
                          setMenu(null);
                        }}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                )}

                {canDictate && (
                  <button
                    type="button"
                    className={`${styles.ocIconBtn} ${listening ? styles.ocIconBtnOn : ""}`}
                    title={listening ? "Stop dictation" : "Dictate"}
                    onClick={() => (listening ? stop() : start())}
                  >
                    {listening ? <MicOff size={14} /> : <Mic size={14} />}
                  </button>
                )}

                <button
                  type="button"
                  className={styles.ocSend}
                  title="Send"
                  disabled={busy || !input.trim()}
                  onClick={() => void send()}
                >
                  {busy ? (
                    <Loader2 size={14} className={styles.gameSpin} />
                  ) : (
                    <ArrowUp size={15} />
                  )}
                </button>
              </div>
            </div>

            <div className={styles.ocRepoRow}>
              <span className={styles.ocRepoItem}>
                <FolderGit2 size={12} /> {REPO}
              </span>
              <span className={styles.ocRepoItem}>
                <GitBranch size={12} /> {BRANCH}
              </span>
              <span className={styles.ocPath}>{CWD}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
