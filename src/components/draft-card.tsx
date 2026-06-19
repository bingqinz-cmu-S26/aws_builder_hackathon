import type { MemoryCard } from "@/lib/memory";

export function DraftCard({ memory }: { memory: MemoryCard }) {
  const eventName = memory.event?.title || memory.event_name;
  const subtitle = [memory.role, memory.company].filter(Boolean).join(" · ") || eventName;
  const showEventTag = Boolean(eventName && subtitle !== eventName);
  return (
    <div className="card" style={{ marginTop: 12 }}>
      <div className="card-head">
        <div>
          <h3>{memory.name}</h3>
          <div className="card-subtitle">{subtitle}</div>
        </div>
      </div>
      <div className="tags">
        {showEventTag ? <span className="tag tag-muted">{eventName}</span> : null}
        {memory.tags.map((tag) => (
          <span className="tag" key={tag}>
            {tag}
          </span>
        ))}
      </div>
    </div>
  );
}
