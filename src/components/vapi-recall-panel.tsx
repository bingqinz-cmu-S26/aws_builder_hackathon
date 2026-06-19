import { PhoneCall, Square } from "lucide-react";

type Props = {
  configured: boolean;
  live: boolean;
  busy: boolean;
  transcript: string;
  onToggle: () => void;
};

export function VapiRecallPanel({ configured, live, busy, transcript, onToggle }: Props) {
  return (
    <div className="field">
      <label>Vapi conversation</label>
      <div className="voice-log">
        {transcript || (configured ? "Ready to ask who you met, who to invite, or who to follow up with." : "Waiting for VAPI_ASSISTANT_ID.")}
      </div>
      <div className="button-row">
        <button className="btn btn-secondary" onClick={onToggle} disabled={busy}>
          {live ? <Square size={16} /> : <PhoneCall size={16} />}
          {live ? "End Vapi" : "Talk"}
        </button>
      </div>
    </div>
  );
}
