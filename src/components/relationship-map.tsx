import { Search, Sparkles, Users } from "lucide-react";
import type { CSSProperties } from "react";
import type { buildStats } from "@/lib/client-utils";

export function RelationshipMap({ stats }: { stats: ReturnType<typeof buildStats> }) {
  return (
    <div className="map">
      <span className="map-node" style={{ "--x": "22%", "--y": "28%" } as CSSProperties}>
        <Users size={14} /> {stats.partner} partners
      </span>
      <span className="map-node" style={{ "--x": "72%", "--y": "30%" } as CSSProperties}>
        <Sparkles size={14} /> {stats.investor} investors
      </span>
      <span className="map-node" style={{ "--x": "52%", "--y": "72%" } as CSSProperties}>
        <Search size={14} /> {stats.user} users
      </span>
    </div>
  );
}
