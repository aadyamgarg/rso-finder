import { Check, LogOut, Pencil } from "lucide-react";
import { useState } from "react";
import { INTERESTS } from "../data/rsos";
import {
  cleanProfile,
  isProfileEmpty,
  profilesEqual,
  type Profile,
} from "../lib/profile";
import type { SavedResume } from "../lib/resume";
import { MascotSays } from "./Mascot";
import { DeleteAccount } from "./DeleteAccount";
import { ResumeInput } from "./ResumeInput";
import {
  AboutYouFields,
  BACKGROUND_PRIVACY_NOTE,
  BackgroundFields,
  HobbiesAndInterestsFields,
  MajorField,
} from "./ProfileFields";

interface ProfilePageProps {
  profile: Profile;
  /**
   * The edits in progress, or null when not editing. Kept by App, so it can warn before
   * another tab or a refresh throws them away.
   */
  draft: Profile | null;
  onDraftChange: (draft: Profile | null) => void;
  onSave: (profile: Profile) => void;
  /** The signed-in student's email, shown with a Sign out button. */
  accountEmail?: string;
  onSignOut?: () => void;
  /** Offered under Sign out; throws with a message to show if deleting fails. */
  onDeleteAccount?: () => Promise<void>;
  /** Saved to the account and used to rate shortlisted clubs. */
  resume: SavedResume | null;
  onResumeChange: (resume: SavedResume | null) => void;
}

/** Shows the saved profile, with an Edit button that turns it into a form. */
export function ProfilePage({
  profile, draft, onDraftChange, onSave, accountEmail, onSignOut, onDeleteAccount, resume, onResumeChange,
}: ProfilePageProps) {
  const [justSaved, setJustSaved] = useState(false);
  const isNew = isProfileEmpty(profile);

  function save(updated: Profile) {
    onSave(cleanProfile(updated));
    onDraftChange(null);
    setJustSaved(true);
  }

  if (draft !== null) {
    // The resume stays on the profile view, so the edit form has a single Save button.
    return (
      <ProfileForm
        saved={profile}
        draft={draft ?? profile}
        isNew={isNew}
        onChange={onDraftChange}
        onSave={save}
        onCancel={() => onDraftChange(null)}
      />
    );
  }

  return (
    <section className="form profile-page">
      <div className="section-head">
        <h2>{profile.name ? `${profile.name}'s profile` : "Your profile"}</h2>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => {
            setJustSaved(false);
            onDraftChange(profile);
          }}
        >
          <Pencil size={15} /> {isNew ? "Add your details" : "Edit profile"}
        </button>
      </div>
      {justSaved && (
        <p className="profile-saved" role="status">
          <Check size={16} /> Profile saved.
        </p>
      )}
      <dl className="profile-details">
        <ProfileRow label="Name" value={profile.name} />
        <ProfileRow label="Year" value={profile.year} />
        <ProfileRow label="Gender" value={profile.gender} />
        <ProfileRow label="Pronouns" value={profile.pronouns} />
        <ProfileRow label="Major" value={profile.major} />
        <ProfileRow label="Race / ethnicity" value={profile.ethnicities.join(", ")} />
        <ProfileRow label="Religion or faith" value={profile.religion} />
        <ProfileRow label="Interest in politics" value={profile.politicalInterest} />
        {profile.politicalLeaning && <ProfileRow label="Political leaning" value={profile.politicalLeaning} />}
        <ProfileRow label="Hobbies" value={profile.hobbies.join(", ")} />
        <ProfileRow
          label="Interests"
          value={INTERESTS.filter(({ tag }) => profile.interests.includes(tag))
            .map(({ label }) => label)
            .join(", ")}
        />
      </dl>
      <ProfileResume resume={resume} onResumeChange={onResumeChange} />
      {accountEmail && onSignOut && (
        <div className="profile-account">
          <span>
            Signed in as <strong>{accountEmail}</strong>
          </span>
          <button type="button" className="btn btn-secondary" onClick={onSignOut}>
            <LogOut size={15} /> Sign out
          </button>
        </div>
      )}
      {accountEmail && onDeleteAccount && <DeleteAccount onDelete={onDeleteAccount} />}
    </section>
  );
}

/** The resume, shown under the profile while it's being viewed (not edited). */
function ProfileResume({ resume, onResumeChange }: Pick<ProfilePageProps, "resume" | "onResumeChange">) {
  return (
    <div className="profile-resume">
      <h3>Resume</h3>
      <p className="form-hint">
        Optional. Your shortlist rates how well each club builds on it, with the resume line it connects to.
      </p>
      <ResumeInput resume={resume} onSave={onResumeChange} onRemove={() => onResumeChange(null)} />
    </div>
  );
}

function ProfileRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="profile-row">
      <dt>{label}</dt>
      <dd className={value ? "" : "profile-empty"}>{value || "Not added yet"}</dd>
    </div>
  );
}

interface ProfileFormProps {
  saved: Profile;
  draft: Profile;
  isNew: boolean;
  onChange: (draft: Profile) => void;
  onSave: (profile: Profile) => void;
  onCancel: () => void;
}

function ProfileForm({ saved, draft, isNew, onChange, onSave, onCancel }: ProfileFormProps) {
  const unchanged = profilesEqual(draft, saved);

  function update(changes: Partial<Profile>) {
    onChange({ ...draft, ...changes });
  }

  return (
    <section className="form profile-page">
      <div className="quiz-cheer">
        <MascotSays size={64}>
          {isNew
            ? "Tell me a little about yourself. Everything is optional."
            : "Change anything you like, then hit Save."}
        </MascotSays>
      </div>

      <AboutYouFields draft={draft} update={update} />
      <MajorField draft={draft} update={update} />
      <div className="profile-section">
        <h2 className="profile-section-title">Background</h2>
        <p className="setup-privacy">{BACKGROUND_PRIVACY_NOTE}</p>
        <BackgroundFields draft={draft} update={update} />
      </div>
      <HobbiesAndInterestsFields draft={draft} update={update} />

      <div className="profile-actions">
        <button type="button" className="btn btn-primary btn-lg" disabled={unchanged} onClick={() => onSave(draft)}>
          <Check size={17} /> Save profile
        </button>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          Cancel
        </button>
      </div>
      {unchanged && !isNew && <p className="form-hint">No changes yet.</p>}
    </section>
  );
}
