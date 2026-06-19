import { Calendar, Check, Link, Plus, Sparkles, Trash2, Users } from "lucide-react";
import { compactEventTitle } from "@/lib/display";
import type { EventRecord } from "@/lib/event";
import { getFollowUpPlan, getMemoryInsight, getMemoryProfile, personInitials } from "@/lib/insights";
import type { MemoryCard, SearchMatch } from "@/lib/memory";

export type DetailView = "person" | "people" | "events" | "matches" | "followups" | "warm";

type Props = {
  view: DetailView;
  memories: MemoryCard[];
  matches: SearchMatch[];
  events: EventRecord[];
  selectedMemory: MemoryCard | null;
  followUp: string;
  deletingId: string;
  onViewChange: (view: DetailView) => void;
  onSelectMemory: (id: string) => void;
  onSelectEvent: (id: string) => void;
  onFollowUp: (memory: MemoryCard) => void;
  onDelete: (memory: MemoryCard) => void;
};

export function DetailPanel({
  view,
  memories,
  matches,
  events,
  selectedMemory,
  followUp,
  deletingId,
  onViewChange,
  onSelectMemory,
  onSelectEvent,
  onFollowUp,
  onDelete
}: Props) {
  const warmMemories = memories.filter((memory) => isWarmMemory(memory));
  const followUpMemories = memories.filter((memory) => memory.follow_up);
  const eventCounts = new Map<string, number>();
  memories.forEach((memory) => {
    if (memory.event_id) eventCounts.set(memory.event_id, (eventCounts.get(memory.event_id) ?? 0) + 1);
  });

  return (
    <aside className="panel detail-panel">
      <div className="detail-header">
        <div>
          <h2>{detailTitle(view)}</h2>
          <p>{detailSubtitle(view, selectedMemory, matches.length, memories.length, events.length)}</p>
        </div>
        <div className="detail-tabs">
          <button className={view === "people" ? "is-active" : ""} onClick={() => onViewChange("people")}>
            People
          </button>
          <button className={view === "events" ? "is-active" : ""} onClick={() => onViewChange("events")}>
            Events
          </button>
          <button className={view === "matches" ? "is-active" : ""} onClick={() => onViewChange("matches")} disabled={!matches.length}>
            References
          </button>
          <button className={view === "followups" ? "is-active" : ""} onClick={() => onViewChange("followups")}>
            Tasks
          </button>
        </div>
      </div>

      {view === "person" && selectedMemory ? (
        <PersonDetail
          memory={selectedMemory}
          followUp={followUp}
          deleting={deletingId === `delete-${selectedMemory.id}`}
          onFollowUp={() => onFollowUp(selectedMemory)}
          onDelete={() => onDelete(selectedMemory)}
        />
      ) : null}

      {view === "matches" ? (
        <MemoryList
          title="Referenced data"
          memories={matches.map(({ memory }) => memory)}
          reasons={new Map(matches.map(({ memory, reason }) => [memory.id || memory.name, reason]))}
          selectedId={selectedMemory?.id}
          onSelectMemory={onSelectMemory}
        />
      ) : null}

      {view === "people" ? <MemoryList title="All people" memories={memories} selectedId={selectedMemory?.id} onSelectMemory={onSelectMemory} /> : null}

      {view === "warm" ? <MemoryList title="Warm ties" memories={warmMemories} selectedId={selectedMemory?.id} onSelectMemory={onSelectMemory} /> : null}

      {view === "followups" ? (
        <TaskBoard
          memories={followUpMemories}
          selectedMemory={selectedMemory}
          selectedId={selectedMemory?.id}
          onSelectMemory={onSelectMemory}
          onAddSelected={onFollowUp}
        />
      ) : null}

      {view === "events" ? (
        <div className="detail-list">
          {events.map((event) => (
            <button className="event-row" key={event.id || event.url || event.title} onClick={() => event.id && onSelectEvent(event.id)}>
              <span className="event-thumb">
                {event.image_url ? <span style={{ backgroundImage: `url("${event.image_url}")` }} /> : <Calendar size={18} />}
              </span>
              <span>
                <strong>{compactEventTitle(event.title)}</strong>
                <small>{[formatEventDate(event.starts_at), event.location].filter(Boolean).join(" · ") || event.host || "Saved event"}</small>
                <em>{event.id ? `${eventCounts.get(event.id) ?? 0} people` : "0 people"}</em>
              </span>
            </button>
          ))}
        </div>
      ) : null}
    </aside>
  );
}

function TaskBoard({
  memories,
  selectedMemory,
  selectedId,
  onSelectMemory,
  onAddSelected
}: {
  memories: MemoryCard[];
  selectedMemory: MemoryCard | null;
  selectedId?: string;
  onSelectMemory: (id: string) => void;
  onAddSelected: (memory: MemoryCard) => void;
}) {
  const actionMemory = selectedMemory ?? memories[0] ?? null;
  const tasks = memories.slice(0, 10).map((memory, index) => {
    const plan = getFollowUpPlan(memory);
    const step = plan[Math.min(index % plan.length, plan.length - 1)];
    return {
      memory,
      title: taskTitle(memory, step.title),
      date: taskDate(index),
      detail: taskDetail(memory, step.detail)
    };
  });

  return (
    <div className="tasks-board">
      <button className="task-add" onClick={() => actionMemory && onAddSelected(actionMemory)} disabled={!actionMemory}>
        <Plus size={18} />
        Add for selected
      </button>

      <div className="task-list">
        {tasks.map(({ memory, title, date, detail }) => (
          <button
            className={`task-card${selectedId && memory.id === selectedId ? " is-selected" : ""}`}
            key={`${memory.id || memory.name}-${title}`}
            onClick={() => memory.id && onSelectMemory(memory.id)}
          >
            <span className="task-copy">
              <strong>{title}</strong>
              <small>
                {memory.name} · {date} · {detail}
              </small>
            </span>
            <span className="task-check">
              <Check size={18} />
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

function PersonDetail({
  memory,
  followUp,
  deleting,
  onFollowUp,
  onDelete
}: {
  memory: MemoryCard;
  followUp: string;
  deleting: boolean;
  onFollowUp: () => void;
  onDelete: () => void;
}) {
  const profile = getMemoryProfile(memory);
  const plan = getFollowUpPlan(memory);
  const insight = getMemoryInsight(memory);
  const title = [memory.role, memory.company, memory.project].filter(Boolean).join(" · ") || "Relationship memory";

  return (
    <div className="person-detail">
      <div className="profile-hero">
        <span className="avatar">{personInitials(memory.name)}</span>
        <div>
          <h3>{memory.name}</h3>
          <p>{title}</p>
        </div>
      </div>

      <section className="plan-section">
        <div className="section-label">
          <Sparkles size={15} />
          <strong>Follow-up plan</strong>
        </div>
        <div className="plan-timeline">
          {plan.map((step, index) => (
            <div className="plan-step" key={`${step.timing}-${step.title}`}>
              <span>{index + 1}</span>
              <div>
                <strong>{step.timing}</strong>
                <p>{step.title}</p>
                <small>{step.detail}</small>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="profile-memory">
        <strong>Contact angle</strong>
        <div className="outreach-draft">{followUp || insight.outreachDraft}</div>
        <div className="memory-card-actions">
          {memory.linkedin_url ? (
            <a className="icon-btn" title="Open LinkedIn" href={memory.linkedin_url} target="_blank" rel="noreferrer">
              <Link size={17} />
            </a>
          ) : null}
          <button className="icon-btn" title="Generate follow-up" onClick={onFollowUp}>
            <Sparkles size={17} />
          </button>
          <button className="icon-btn" title="Delete memory" onClick={onDelete} disabled={deleting}>
            <Trash2 size={17} />
          </button>
        </div>
      </section>

      <div className="profile-grid">
        <ProfileTile label="Identity" value={profile.identity} />
        <ProfileTile label="School" value={profile.school} />
        <ProfileTile label="Location" value={profile.location} />
        <ProfileTile label="Channels" value={profile.channels} />
        <ProfileTile label="Met at" value={profile.metAt} />
        <ProfileTile label="Event context" value={profile.eventContext} />
        <ProfileTile label="Interests" value={profile.interests} />
        <ProfileTile label="Needs" value={profile.needs} />
        <ProfileTile label="Offers" value={profile.offers} />
        <ProfileTile label="Consent" value={profile.consent} />
        <ProfileTile label="Personal hook" value={profile.personalHook} />
        <ProfileTile label="Social invite" value={profile.socialInvite} />
        <ProfileTile label="Company fit" value={profile.companyInviteFit} />
      </div>

      <section className="profile-memory">
        <strong>Memory</strong>
        <ProfileNote title={profile.memoryTitle} value={profile.memorySummary} />
        <ProfileNote title="Talked about" value={profile.talkedAbout} />
        <ProfileNote title="Next step" value={profile.nextStep} />
      </section>
    </div>
  );
}

function MemoryList({
  title,
  memories,
  selectedId,
  reasons,
  showPlan,
  onSelectMemory
}: {
  title: string;
  memories: MemoryCard[];
  selectedId?: string;
  reasons?: Map<string, string>;
  showPlan?: boolean;
  onSelectMemory: (id: string) => void;
}) {
  return (
    <div className="detail-list-wrap">
      <div className="section-label">
        <Users size={15} />
        <strong>{title}</strong>
        <span>{memories.length}</span>
      </div>
      <div className="detail-list">
        {memories.map((memory) => {
          const profile = getMemoryProfile(memory);
          const insight = getMemoryInsight(memory);
          const reason = reasons?.get(memory.id || memory.name);
          return (
            <button
              className={`memory-row${selectedId && memory.id === selectedId ? " is-selected" : ""}`}
              key={memory.id || memory.linkedin_url || memory.name}
              onClick={() => memory.id && onSelectMemory(memory.id)}
            >
              <span className="tiny-avatar">{personInitials(memory.name)}</span>
              <span className="memory-row-copy">
                <strong>{memory.name}</strong>
                <small>{[memory.role, memory.company, compactEventTitle(memory.event?.title || memory.event_name)].filter(Boolean).join(" · ")}</small>
                <em>{showPlan ? getFollowUpPlan(memory)[0].title : reason || profile.offers || insight.relationshipValue}</em>
              </span>
              <span className="mini-score">{insight.score}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ProfileTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="profile-tile">
      <strong>{label}</strong>
      <span>{value || "-"}</span>
    </div>
  );
}

function ProfileNote({ title, value }: { title: string; value: string }) {
  return (
    <div className="profile-note">
      <strong>{title}</strong>
      <span>{value || "-"}</span>
    </div>
  );
}

function detailTitle(view: DetailView) {
  if (view === "person") return "Agent";
  if (view === "events") return "Events";
  if (view === "matches") return "References";
  if (view === "followups") return "Tasks";
  if (view === "warm") return "Warm ties";
  return "People";
}

function taskTitle(memory: MemoryCard, fallback: string) {
  const lower = `${memory.tags.join(" ")} ${memory.role} ${memory.project}`.toLowerCase();
  const firstName = memory.name.split(/\s+/)[0] || memory.name;
  if (lower.includes("community")) return `Draft co-host note for ${firstName}`;
  if (lower.includes("hr") || lower.includes("hiring")) return `Ask ${firstName} about talent intros`;
  if (lower.includes("vc") || lower.includes("investor")) return `Send ${firstName} the investor angle`;
  if (lower.includes("physical ai")) return `Book demo follow-up with ${firstName}`;
  if (lower.includes("devtools") || lower.includes("ai infra")) return `Send ${firstName} the beta link`;
  return fallback;
}

function taskDetail(memory: MemoryCard, fallback: string) {
  const profile = getMemoryProfile(memory);
  return profile.socialInvite || profile.companyInviteFit || fallback;
}

function taskDate(index: number) {
  const date = new Date();
  date.setDate(date.getDate() + Math.min(index + 1, 9));
  return date.toISOString().slice(0, 10);
}

function detailSubtitle(view: DetailView, memory: MemoryCard | null, matchCount: number, peopleCount: number, eventCount: number) {
  if (view === "person" && memory) return `${memory.name}'s profile and plan`;
  if (view === "events") return `${eventCount} saved event contexts`;
  if (view === "matches") return `${matchCount} referenced records from the current ask`;
  if (view === "followups") return "Promises and next actions";
  if (view === "warm") return "High-trust relationship candidates";
  return `${peopleCount} saved relationship memories`;
}

function isWarmMemory(memory: MemoryCard) {
  const tags = memory.tags.join(" ").toLowerCase();
  return ["women builder", "community", "founder", "vc", "hr"].some((tag) => tags.includes(tag));
}

function formatEventDate(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
