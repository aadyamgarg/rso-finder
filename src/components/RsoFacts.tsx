import { ClipboardList, Clock, DollarSign, Hourglass, MapPin, Sprout } from "lucide-react";
import { COMMITMENT_OPTIONS, hasMeeting, SELECTIVITY_META, selectivityMeta, type Rso } from "../data/rsos";

/** Cost, how to join, meeting time, location, and the estimated time commitment for one RSO. */
export function RsoFacts({ rso }: { rso: Rso }) {
  return (
    <div className="org-facts">
      <div className="org-fact"><ClipboardList size={15} /> {rso.joinProcess}</div>
      <div className="org-fact"><DollarSign size={15} /> {rso.cost}</div>
      <div className="org-fact">
        <Clock size={15} /> {hasMeeting(rso) ? `${rso.meetingDay}s, ${rso.meetingTime}` : "Meeting time not listed"}
      </div>
      {rso.location && <div className="org-fact"><MapPin size={15} /> {rso.location}</div>}
      {rso.timeCommitment && (
        <div className="org-fact">
          <Hourglass size={15} /> {COMMITMENT_OPTIONS.find(({ id }) => id === rso.timeCommitment)?.label}
          <span className="org-fact-note">(estimated)</span>
        </div>
      )}
      {rso.beginnerFriendly !== null && (
        <div className="org-fact">
          <Sprout size={15} /> {rso.beginnerFriendly ? "Beginner-friendly" : "Experience or a tryout expected"}
          <span className="org-fact-note">(estimated)</span>
        </div>
      )}
    </div>
  );
}

/** How hard the club is to join, plus a note when only some roles interview. */
export function SelectivityBadge({ rso }: { rso: Rso }) {
  const { label, color } = selectivityMeta(rso);
  const someRolesInterview = rso.hasInterview && rso.selectivity !== "selective";
  const interviewColor = SELECTIVITY_META.selective.color;
  return (
    <div className="badge-stack">
      <div className="selectivity-badge" style={{ color, borderColor: color }}>
        {label}
      </div>
      {someRolesInterview && (
        <div className="selectivity-badge" style={{ color: interviewColor, borderColor: interviewColor }}>
          Interview for some roles
        </div>
      )}
    </div>
  );
}
