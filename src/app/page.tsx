"use client";

import {
  Brain,
  Mic,
  QrCode,
  Save,
  Search,
  Sparkles,
  Square,
  User,
  X
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DetailPanel, type DetailView } from "@/components/detail-panel";
import { DraftCard } from "@/components/draft-card";
import { EventManager } from "@/components/event-manager";
import { VapiRecallPanel } from "@/components/vapi-recall-panel";
import {
  appendVoiceLog,
  buildStats,
  buildVapiMemoryContext,
  buildVapiRetrievalMessage,
  buildVapiSpokenRetrieval,
  errorMessage,
  fetchJson
} from "@/lib/client-utils";
import { compactEventTitle } from "@/lib/display";
import type { EventRecord } from "@/lib/event";
import { getMemoryInsight, getMemoryProfile } from "@/lib/insights";
import type { MemoryCard, SearchMatch } from "@/lib/memory";
import { ensureMicrophonePermission, getVapiErrorMessage } from "@/lib/vapi-utils";

type Config = {
  vapiPublicKey: string;
  vapiAssistantId: string;
};

type SpeechRecognitionLike = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type BarcodeDetectorCtor = new (options?: { formats?: string[] }) => {
  detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
};

type VapiClient = {
  stop: () => Promise<void> | void;
  send: (message: {
    type: "add-message";
    message: { role: "system" | "user" | "assistant"; content: string };
    triggerResponseEnabled?: boolean;
  }) => void;
  say?: (message: string, endCallAfterSpoken?: boolean, interruptionsEnabled?: boolean, interruptAssistantEnabled?: boolean) => void;
};

declare global {
  interface Window {
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    SpeechRecognition?: new () => SpeechRecognitionLike;
    BarcodeDetector?: BarcodeDetectorCtor;
  }
}

const memoryNotePlaceholder =
  "Example: I just met Maya Chen from Northstar Labs. She is building workflow agents for developer teams. We talked about voice-first CRM, and she said she may introduce two founder friends. Follow up next week with the beta link.";

export default function Home() {
  const [config, setConfig] = useState<Config>({ vapiPublicKey: "", vapiAssistantId: "" });
  const [eventName, setEventName] = useState("Multimodal AI Hackathon");
  const [eventUrl, setEventUrl] = useState("https://luma.com/gicxj4ys?tk=FKt9pU");
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [selectedEventId, setSelectedEventId] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [rawNote, setRawNote] = useState("");
  const [draft, setDraft] = useState<MemoryCard | null>(null);
  const [memories, setMemories] = useState<MemoryCard[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [query, setQuery] = useState("Who did I meet today that could help AutoByteus?");
  const [answer, setAnswer] = useState("");
  const [matches, setMatches] = useState<SearchMatch[]>([]);
  const [detailView, setDetailView] = useState<DetailView>("people");
  const [followUp, setFollowUp] = useState("");
  const [busy, setBusy] = useState<string>("");
  const [notice, setNotice] = useState("");
  const [listening, setListening] = useState(false);
  const [vapiLive, setVapiLive] = useState(false);
  const [vapiTranscript, setVapiTranscript] = useState("");
  const [manualAskOpen, setManualAskOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const vapiRef = useRef<VapiClient | null>(null);

  const selectedMemory = useMemo(
    () => memories.find((memory) => memory.id === selectedId) ?? draft ?? null,
    [draft, memories, selectedId]
  );
  const stats = useMemo(() => buildStats(memories), [memories]);
  const selectedEvent = useMemo(() => events.find((event) => event.id === selectedEventId) ?? null, [events, selectedEventId]);
  const matchedIds = useMemo(() => matches.map(({ memory }) => memory.id).filter(Boolean) as string[], [matches]);
  const matchedIdSet = useMemo(() => new Set(matchedIds), [matchedIds]);
  const displayedMemories = useMemo(() => {
    if (!matchedIds.length) return memories;
    const byId = new Map(memories.map((memory) => [memory.id, memory]));
    const matchedMemories = matchedIds.map((id) => byId.get(id)).filter(Boolean) as MemoryCard[];
    const rest = memories.filter((memory) => !memory.id || !matchedIdSet.has(memory.id));
    return [...matchedMemories, ...rest];
  }, [matchedIdSet, matchedIds, memories]);

  const loadEvents = useCallback(async () => {
    const data = await fetchJson<{ events: EventRecord[] }>("/api/events");
    setEvents(data.events);
    if (!selectedEventId && data.events[0]?.id) {
      setSelectedEventId(data.events[0].id);
      setEventName(data.events[0].title);
    }
  }, [selectedEventId]);

  useEffect(() => {
    let ignore = false;
    void (async () => {
      try {
        const [appConfig, data, eventData] = await Promise.all([
          fetchJson<Config>("/api/config"),
          fetchJson<{ memories: MemoryCard[] }>("/api/memories"),
          fetchJson<{ events: EventRecord[] }>("/api/events")
        ]);
        if (ignore) return;
        setConfig(appConfig);
        setMemories(data.memories);
        setEvents(eventData.events);
        if (eventData.events[0]?.id) {
          setSelectedEventId(eventData.events[0].id);
          setEventName(eventData.events[0].title);
        }
      } catch (error) {
        if (!ignore) setNotice(errorMessage(error));
      }
    })();
    return () => {
      ignore = true;
    };
  }, []);

  const handleEventSelect = (eventId: string) => {
    setSelectedEventId(eventId);
    const event = events.find((item) => item.id === eventId);
    if (event) setEventName(event.title);
  };

  const handleEventNameChange = (value: string) => {
    setEventName(value);
    setSelectedEventId("");
  };

  const handleImportEvent = async () => {
    setBusy("event");
    setNotice("");
    try {
      const data = await fetchJson<{ event: EventRecord; source: string; warning?: string }>("/api/events/extract", {
        method: "POST",
        body: JSON.stringify({ url: eventUrl })
      });
      setEvents((current) => [data.event, ...current.filter((event) => event.id !== data.event.id)]);
      setSelectedEventId(data.event.id || "");
      setEventName(data.event.title);
      setEventUrl(data.event.url || eventUrl);
      setNotice(data.warning ? `Event saved with fallback: ${data.warning}` : `Event imported with ${data.source}.`);
    } catch (error) {
      setNotice(errorMessage(error));
    } finally {
      setBusy("");
    }
  };

  const handleClearAddForm = () => {
    recognitionRef.current?.stop();
    streamRef.current?.getTracks().forEach((track) => track.stop());
    recognitionRef.current = null;
    streamRef.current = null;
    setEventUrl("");
    setSelectedEventId("");
    setEventName("");
    setLinkedinUrl("");
    setRawNote("");
    setDraft(null);
    setListening(false);
    setScannerOpen(false);
    setNotice("");
  };

  const handleExtract = async () => {
    setBusy("extract");
    setNotice("");
    try {
      const data = await fetchJson<{ memory: MemoryCard; source: string; warning?: string }>("/api/ai/extract", {
        method: "POST",
        body: JSON.stringify({ rawNote, eventName, eventId: selectedEventId, linkedinUrl })
      });
      setDraft({ ...data.memory, event: selectedEvent ?? data.memory.event });
      setSelectedId("");
      setNotice(data.warning ? `Fallback extraction used: ${data.warning}` : `Extracted with ${data.source}.`);
    } catch (error) {
      setNotice(errorMessage(error));
    } finally {
      setBusy("");
    }
  };

  const handleSave = async () => {
    const memory = draft;
    if (!memory) return;
    setBusy("save");
    try {
      const payload = { ...memory, event_id: selectedEventId || memory.event_id, event_name: eventName || memory.event_name };
      const data = await fetchJson<{ memory: MemoryCard }>("/api/memories", {
        method: "POST",
        body: JSON.stringify(payload)
      });
      setMemories((current) => [data.memory, ...current.filter((item) => item.id !== data.memory.id)]);
      if (vapiLive && vapiRef.current) {
        const nextMemories = [data.memory, ...memories.filter((item) => item.id !== data.memory.id)];
        vapiRef.current.send({ type: "add-message", message: { role: "system", content: buildVapiMemoryContext(nextMemories, eventName) } });
      }
      setSelectedId(data.memory.id || "");
      setDraft(null);
      setRawNote("");
      setLinkedinUrl("");
      setNotice("Saved to InsForge.");
    } catch (error) {
      setNotice(errorMessage(error));
    } finally {
      setBusy("");
    }
  };

  const handleSearch = async (nextQuery = query, options: { speakToVapi?: boolean } = {}) => {
    const activeQuery = nextQuery.trim();
    if (!activeQuery) return;
    setQuery(activeQuery);
    setBusy("search");
    try {
      const data = await fetchJson<{ answer: string; matches: SearchMatch[]; warning?: string }>("/api/ai/search", {
        method: "POST",
        body: JSON.stringify({ query: activeQuery, memories })
      });
      setAnswer(data.answer);
      setMatches(data.matches);
      const firstMatch = data.matches.find(({ memory }) => memory.id)?.memory;
      if (firstMatch?.id) setSelectedId(firstMatch.id);
      setDetailView(data.matches.length ? "matches" : "people");
      if (data.warning) setNotice(`Fallback search used: ${data.warning}`);
      if (options.speakToVapi && vapiRef.current) {
        const retrievalMessage = buildVapiRetrievalMessage(activeQuery, data.answer, data.matches);
        const spokenAnswer = buildVapiSpokenRetrieval(data.answer, data.matches);
        vapiRef.current.send({
          type: "add-message",
          message: { role: "system", content: retrievalMessage }
        });
        vapiRef.current.send({
          type: "add-message",
          message: { role: "assistant", content: spokenAnswer }
        });
        vapiRef.current.say?.(spokenAnswer, false, true, true);
        setVapiTranscript((current) => appendVoiceLog(current, "RecallMe", spokenAnswer));
      }
    } catch (error) {
      setNotice(errorMessage(error));
    } finally {
      setBusy("");
    }
  };

  const handleFollowUp = async (memory = selectedMemory) => {
    if (!memory) return;
    setBusy("follow");
    try {
      const data = await fetchJson<{ message: string; source: string; warning?: string }>("/api/ai/follow-up", {
        method: "POST",
        body: JSON.stringify({ memory })
      });
      setFollowUp(data.message);
      if (memory.id) setSelectedId(memory.id);
      setDetailView("person");
      if (data.warning) setNotice(`Fallback follow-up used: ${data.warning}`);
    } catch (error) {
      setNotice(errorMessage(error));
    } finally {
      setBusy("");
    }
  };

  const handleDelete = async (memory: MemoryCard) => {
    if (!memory.id) return;
    setBusy(`delete-${memory.id}`);
    try {
      await fetchJson<{ ok: boolean }>("/api/memories", {
        method: "DELETE",
        body: JSON.stringify({ id: memory.id })
      });
      setMemories((current) => current.filter((item) => item.id !== memory.id));
      if (selectedId === memory.id) setSelectedId("");
    } catch (error) {
      setNotice(errorMessage(error));
    } finally {
      setBusy("");
    }
  };

  const startSpeech = () => {
    const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Ctor) {
      setNotice("Browser speech recognition is unavailable. Type the note or use Vapi.");
      return;
    }
    const recognition = new Ctor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((result) => result[0]?.transcript ?? "")
        .join(" ")
        .trim();
      if (transcript) setRawNote(transcript);
    };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
  };

  const stopSpeech = () => {
    recognitionRef.current?.stop();
    setListening(false);
  };

  const startVapi = async () => {
    if (!config.vapiPublicKey || !config.vapiAssistantId) {
      setNotice("Vapi assistant id is not configured yet. Voice recall will use typed search for now.");
      return;
    }
    if (busy === "vapi") return;
    setBusy("vapi");
    try {
      await ensureMicrophonePermission();
      if (vapiRef.current) {
        await vapiRef.current.stop();
        vapiRef.current = null;
      }
      const { default: Vapi } = await import("@vapi-ai/web");
      const vapi = new Vapi(config.vapiPublicKey);
      const memoryContext = buildVapiMemoryContext(memories, eventName);
      vapiRef.current = vapi as unknown as VapiClient;
      const handleVapiFailure = (error: unknown) => {
        const message = getVapiErrorMessage(error);
        setVapiLive(false);
        setNotice(message);
        setVapiTranscript((current) => appendVoiceLog(current, "RecallMe", message));
      };
      vapi.on("call-start", () => {
        setVapiLive(true);
        vapi.send({ type: "add-message", message: { role: "system", content: memoryContext } });
        setVapiTranscript((current) => appendVoiceLog(current, "RecallMe", "Memory context synced."));
      });
      vapi.on("call-end", () => {
        setVapiLive(false);
        vapiRef.current = null;
        setVapiTranscript((current) => appendVoiceLog(current, "RecallMe", "Call ended."));
      });
      vapi.on("error", handleVapiFailure);
      vapi.on("camera-error", handleVapiFailure);
      vapi.on("call-start-failed", handleVapiFailure);
      vapi.on("message", (message: unknown) => {
        const maybeTranscript = message as { role?: string; type?: string; transcript?: string; transcriptType?: string };
        if (maybeTranscript.type === "transcript" && maybeTranscript.transcriptType !== "partial" && maybeTranscript.transcript) {
          const speaker = maybeTranscript.role === "assistant" ? "RecallMe" : "You";
          setVapiTranscript((current) => appendVoiceLog(current, speaker, maybeTranscript.transcript || ""));
          if (maybeTranscript.role === "user") void handleSearch(maybeTranscript.transcript, { speakToVapi: true });
        }
      });
      await vapi.start(config.vapiAssistantId, { variableValues: { memory_context: memoryContext, event_name: eventName } });
      setNotice("Vapi recall agent started.");
    } catch (error) {
      const message = getVapiErrorMessage(error);
      setNotice(message);
      setVapiTranscript((current) => appendVoiceLog(current, "RecallMe", message));
      vapiRef.current = null;
      setVapiLive(false);
    } finally {
      setBusy("");
    }
  };

  const stopVapi = async () => {
    await vapiRef.current?.stop();
    vapiRef.current = null;
    setVapiLive(false);
  };

  const startScanner = async () => {
    if (!window.BarcodeDetector) {
      setNotice("QR scan is unavailable in this browser. Paste the LinkedIn URL.");
      return;
    }
    setScannerOpen(true);
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
    streamRef.current = stream;
    if (videoRef.current) {
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
      scanLoop();
    }
  };

  const stopScanner = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setScannerOpen(false);
  };

  const scanLoop = async () => {
    if (!videoRef.current || !window.BarcodeDetector || !streamRef.current) return;
    const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
    const codes = await detector.detect(videoRef.current).catch(() => []);
    const rawValue = codes[0]?.rawValue;
    if (rawValue) {
      setLinkedinUrl(rawValue);
      stopScanner();
      return;
    }
    window.setTimeout(scanLoop, 450);
  };

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">
            <Brain size={22} />
          </span>
          <div>
            <h1>RecallMe</h1>
            <p>Event memory copilot · {config.vapiAssistantId ? "Vapi ready" : "Vapi fallback"}</p>
          </div>
        </div>
        <div className="overview-strip" aria-label="Overview">
          <OverviewCard value={memories.length} label="People" active={detailView === "people"} onClick={() => setDetailView("people")} />
          <OverviewCard value={events.length} label="Events" active={detailView === "events"} onClick={() => setDetailView("events")} />
          <OverviewCard value={stats.followUps} label="Follow-ups" active={detailView === "followups"} onClick={() => setDetailView("followups")} />
          <OverviewCard value={stats.warmTies} label="Warm ties" active={detailView === "warm"} onClick={() => setDetailView("warm")} />
        </div>
      </header>

      <section className="grid">
        <aside className="panel">
          <div className="panel-title">
            <h2>
              <User size={17} /> Add someone
            </h2>
            <button className="icon-btn" title="Clear add form" onClick={handleClearAddForm}>
              <X size={17} />
            </button>
          </div>

          <EventManager
            events={events}
            eventName={eventName}
            eventUrl={eventUrl}
            selectedEventId={selectedEventId}
            importing={busy === "event"}
            onEventNameChange={handleEventNameChange}
            onEventUrlChange={setEventUrl}
            onImport={handleImportEvent}
            onReload={loadEvents}
            onSelect={handleEventSelect}
          />

          <div className="field">
            <label htmlFor="linkedin">LinkedIn</label>
            <div className="button-row">
              <input
                id="linkedin"
                className="input"
                value={linkedinUrl}
                onChange={(event) => setLinkedinUrl(event.target.value)}
                placeholder="linkedin.com/in/..."
              />
              <button className="icon-btn" title="Scan LinkedIn QR" onClick={startScanner}>
                <QrCode size={18} />
              </button>
            </div>
          </div>

          <div className="field">
            <label htmlFor="note">Memory note</label>
            <textarea
              id="note"
              className="textarea"
              value={rawNote}
              onChange={(event) => setRawNote(event.target.value)}
              placeholder={memoryNotePlaceholder}
            />
          </div>

          <div className="button-row">
            <button className="btn btn-secondary" onClick={listening ? stopSpeech : startSpeech}>
              {listening ? <Square size={16} /> : <Mic size={16} />}
              {listening ? "Stop" : "Dictate"}
            </button>
            <button className="btn btn-primary" onClick={handleExtract} disabled={!rawNote.trim() || busy === "extract"}>
              <Sparkles size={16} />
              Extract
            </button>
            <button className="btn btn-coral" onClick={handleSave} disabled={!draft || busy === "save"}>
              <Save size={16} />
              Save
            </button>
          </div>

          {draft ? <DraftCard memory={draft} /> : null}
          {notice ? <div className="toast">{notice}</div> : null}
        </aside>

        <section className="panel brain-panel">
          <div className="panel-title">
            <h2>
              <Brain size={17} /> Event brain
            </h2>
          </div>
          <VapiRecallPanel
            configured={Boolean(config.vapiAssistantId)}
            live={vapiLive}
            busy={busy === "vapi"}
            transcript={vapiTranscript}
            onToggle={vapiLive ? stopVapi : startVapi}
          />

          <div className="manual-ask">
            <button className="text-toggle" onClick={() => setManualAskOpen((open) => !open)}>
              {manualAskOpen ? "Hide typed fallback" : "Type instead"}
            </button>
            {manualAskOpen ? (
              <>
                <div className="field">
                  <label htmlFor="query">Typed fallback</label>
                  <input id="query" className="input" value={query} onChange={(event) => setQuery(event.target.value)} />
                </div>
                <div className="button-row">
                  <button className="btn btn-primary" onClick={() => handleSearch()} disabled={!query.trim() || busy === "search"}>
                    <Search size={16} />
                    Search
                  </button>
                  <button className="btn btn-secondary" onClick={() => handleFollowUp()} disabled={!selectedMemory || busy === "follow"}>
                    <Sparkles size={16} />
                    Follow-up
                  </button>
                </div>
              </>
            ) : null}
          </div>

          <div className="field">
            <label>Answer</label>
            <div className="answer">{answer || "Ask about people, topics, follow-ups, investors, users, or partners."}</div>
          </div>

          <div className="panel-title retrieval-title">
            <h2>
              <Search size={17} /> References
            </h2>
            <span className="pill">
              <strong>{matches.length ? `${matches.length} refs` : "No refs yet"}</strong>
            </span>
          </div>

          {matches.length ? (
            <div className="shortlist">
              {matches.map(({ memory, reason }) => {
                const insight = getMemoryInsight(memory);
                const profile = getMemoryProfile(memory);
                const eventLabel = compactEventTitle(memory.event?.title || memory.event_name);
                const relationshipLine = [
                  memory.role,
                  memory.project || memory.company,
                  profile.offers,
                  reason ? `Matched: ${reason}.` : ""
                ]
                  .filter(Boolean)
                  .join(" · ");
                return (
                  <button
                    key={memory.id || memory.name}
                    className={`shortlist-row${memory.id && selectedMemory?.id === memory.id ? " is-selected" : ""}`}
                    onClick={() => {
                      setSelectedId(memory.id || "");
                      setDetailView("person");
                    }}
                  >
                    <span className="mini-score">{insight.score}</span>
                    <span className="shortlist-copy">
                      <strong>{memory.name}</strong>
                      <small>{[memory.company, eventLabel].filter(Boolean).join(" · ")}</small>
                      <em>{relationshipLine}</em>
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="empty compact-empty">Ask Vapi or type a fallback query to retrieve references here.</div>
          )}
        </section>

        <DetailPanel
          view={detailView}
          memories={displayedMemories}
          matches={matches}
          events={events}
          selectedMemory={selectedMemory}
          followUp={followUp}
          deletingId={busy}
          onViewChange={setDetailView}
          onSelectMemory={(id) => {
            setSelectedId(id);
            setDetailView("person");
          }}
          onSelectEvent={(id) => {
            handleEventSelect(id);
            setDetailView("events");
          }}
          onFollowUp={handleFollowUp}
          onDelete={handleDelete}
        />
      </section>

      {scannerOpen ? (
        <div className="scanner">
          <div className="scanner-box">
            <div className="panel-title">
              <h2>
                <QrCode size={17} /> Scan LinkedIn QR
              </h2>
              <button className="icon-btn" title="Close scanner" onClick={stopScanner}>
                <X size={17} />
              </button>
            </div>
            <video ref={videoRef} muted playsInline />
          </div>
        </div>
      ) : null}
    </main>
  );
}

function OverviewCard({ value, label, active, onClick }: { value: number; label: string; active: boolean; onClick: () => void }) {
  return (
    <button className={`overview-card${active ? " is-active" : ""}`} onClick={onClick}>
      <strong>{value}</strong>
      <span>{label}</span>
    </button>
  );
}
