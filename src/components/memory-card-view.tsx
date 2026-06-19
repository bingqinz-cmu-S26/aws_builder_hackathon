import { ChevronDown, ChevronRight, Link, Sparkles, Trash2 } from "lucide-react";
import type { MouseEvent } from "react";
import { compactEventTitle } from "@/lib/display";
import { getMemoryProfile, personInitials } from "@/lib/insights";
import type { MemoryCard } from "@/lib/memory";

type Props = {
  memory: MemoryCard;
  selected: boolean;
  matched: boolean;
  deleting: boolean;
  onSelect: () => void;
  onFollowUp: () => void;
  onDelete: () => void;
};

export function MemoryCardView({ memory, selected, matched, deleting, onSelect, onFollowUp, onDelete }: Props) {
  const eventName = memory.event?.title || memory.event_name;
  const compactEvent = compactEventTitle(eventName);
  const subtitle = [memory.role, memory.company].filter(Boolean).join(" · ") || eventName;
  const visibleTags = memory.tags.slice(0, selected ? 8 : 4);
  const hiddenTagCount = Math.max(0, memory.tags.length - visibleTags.length);
  const profile = getMemoryProfile(memory);
  const profileTitle = [memory.role, memory.company, memory.project].filter(Boolean).join(" · ") || "Relationship memory";
  return (
    <article className={`card memory-card${selected ? " is-selected" : ""}${matched ? " is-matched" : ""}`} onClick={onSelect}>
      <div className="memory-card-summary">
        <span className="expand-indicator">{selected ? <ChevronDown size={17} /> : <ChevronRight size={17} />}</span>
        <div className="memory-card-main">
          <div className="memory-card-title-row">
            <h3>{memory.name}</h3>
            {compactEvent ? <span className="event-chip">{compactEvent}</span> : null}
          </div>
          <div className="card-subtitle">{subtitle === eventName ? memory.project || "Relationship memory" : subtitle}</div>
        </div>
      </div>

      <div className="tags">
        {visibleTags.map((tag) => (
          <span className="tag" key={tag}>
            {tag}
          </span>
        ))}
        {hiddenTagCount ? <span className="tag tag-muted">+{hiddenTagCount}</span> : null}
      </div>

      {selected ? (
        <div className="memory-card-details">
          <div className="profile-hero">
            <span className="avatar">{personInitials(memory.name)}</span>
            <div>
              <h3>{memory.name}</h3>
              <p>{profileTitle}</p>
            </div>
          </div>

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
          </div>

          <div className="profile-memory">
            <strong>Memory</strong>
            <ProfileNote title={profile.memoryTitle} value={profile.memorySummary} />
            <ProfileNote title="Talked about" value={profile.talkedAbout} />
            <ProfileNote title="Next step" value={profile.nextStep} />
          </div>

          <div className="memory-card-actions">
            {memory.linkedin_url ? (
              <a className="icon-btn" title="Open LinkedIn" href={memory.linkedin_url} target="_blank" rel="noreferrer" onClick={(event) => event.stopPropagation()}>
                <Link size={17} />
              </a>
            ) : null}
            <button className="icon-btn" title="Generate follow-up" onClick={(event) => buttonClick(event, onFollowUp)}>
              <Sparkles size={17} />
            </button>
            <button className="icon-btn" title="Delete memory" onClick={(event) => buttonClick(event, onDelete)} disabled={deleting}>
              <Trash2 size={17} />
            </button>
          </div>
        </div>
      ) : null}
    </article>
  );
}

function ProfileTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="profile-tile">
      <strong>{label}</strong>
      <span>{value || "—"}</span>
    </div>
  );
}

function ProfileNote({ title, value }: { title: string; value: string }) {
  return (
    <div className="profile-note">
      <strong>{title}</strong>
      <span>{value || "—"}</span>
    </div>
  );
}

function buttonClick(event: MouseEvent, callback: () => void) {
  event.stopPropagation();
  callback();
}
