import { Calendar, Download, ExternalLink, MapPin, RefreshCw, UserRound } from "lucide-react";
import type { EventRecord } from "@/lib/event";

type Props = {
  events: EventRecord[];
  eventName: string;
  eventUrl: string;
  selectedEventId: string;
  importing: boolean;
  onEventNameChange: (value: string) => void;
  onEventUrlChange: (value: string) => void;
  onImport: () => void;
  onReload: () => void;
  onSelect: (eventId: string) => void;
};

export function EventManager({
  events,
  eventName,
  eventUrl,
  selectedEventId,
  importing,
  onEventNameChange,
  onEventUrlChange,
  onImport,
  onReload,
  onSelect
}: Props) {
  const selectedEvent = events.find((event) => event.id === selectedEventId);
  return (
    <div className="event-manager">
      <div className="field">
        <label htmlFor="luma">Luma link</label>
        <div className="button-row">
          <input
            id="luma"
            className="input"
            value={eventUrl}
            onChange={(event) => onEventUrlChange(event.target.value)}
            placeholder="https://luma.com/..."
          />
          <button className="icon-btn" title="Import event" onClick={onImport} disabled={!eventUrl.trim() || importing}>
            {importing ? <RefreshCw size={18} /> : <Download size={18} />}
          </button>
        </div>
      </div>

      {selectedEvent ? <EventPreview event={selectedEvent} /> : null}

      <div className="field">
        <label htmlFor="event-select">Current event</label>
        <div className="button-row">
          <select id="event-select" className="input" value={selectedEventId} onChange={(event) => onSelect(event.target.value)}>
            <option value="">Manual event</option>
            {events.map((event) => (
              <option key={event.id || event.title} value={event.id || ""}>
                {event.title}
              </option>
            ))}
          </select>
          <button className="icon-btn" title="Reload events" onClick={onReload}>
            <RefreshCw size={17} />
          </button>
        </div>
      </div>

      {!selectedEvent ? (
        <div className="field">
          <label htmlFor="event">Manual event name</label>
          <input
            id="event"
            className="input"
            value={eventName}
            onChange={(event) => onEventNameChange(event.target.value)}
            placeholder="Event name"
          />
        </div>
      ) : null}
    </div>
  );
}

function EventPreview({ event }: { event: EventRecord }) {
  return (
    <article className="event-preview">
      <div className="event-image">
        {event.image_url ? <span className="event-image-fill" style={{ backgroundImage: `url("${event.image_url}")` }} /> : <Calendar size={24} />}
      </div>
      <div className="event-preview-body">
        <div className="event-preview-title">
          <h3>{event.title}</h3>
          {event.url ? (
            <a className="icon-link" title="Open event" href={event.url} target="_blank" rel="noreferrer">
              <ExternalLink size={15} />
            </a>
          ) : null}
        </div>
        <div className="event-facts">
          {event.starts_at ? (
            <span>
              <Calendar size={14} />
              {formatDate(event.starts_at)}
            </span>
          ) : null}
          {event.location ? (
            <span>
              <MapPin size={14} />
              {event.location}
            </span>
          ) : null}
          {event.host ? (
            <span>
              <UserRound size={14} />
              {event.host}
            </span>
          ) : null}
        </div>
      </div>
    </article>
  );
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(value));
}
