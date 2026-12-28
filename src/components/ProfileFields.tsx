import {
  ETHNICITY_OPTIONS,
  GENDER_OPTIONS,
  POLITICAL_INTEREST_OPTIONS,
  POLITICAL_LEANING_OPTIONS,
  PRONOUN_OPTIONS,
  RELIGION_OPTIONS,
  labelsOf,
} from "../data/backgroundOptions";
import { HOBBIES, MAJORS_BY_COLLEGE, UNDECIDED_MAJOR } from "../data/quizOptions";
import { INTERESTS } from "../data/rsos";
import { toggle } from "../lib/lists";
import { NAME_MAX_LENGTH, YEAR_OPTIONS, caresAboutPolitics, toggleEthnicity, type Profile } from "../lib/profile";
import { Chip } from "./Chip";

/**
 * The profile's questions in groups, shared by the Profile tab's form and the step-by-step setup
 * after creating an account. Each group edits only its own fields of `draft`.
 */
interface FieldsProps {
  draft: Profile;
  update: (changes: Partial<Profile>) => void;
}

function SelectField({ label, value, options, onChange }: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="profile-field">
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">Not added</option>
        {options.map((option) => (
          <option key={option} value={option}>{option}</option>
        ))}
      </select>
    </label>
  );
}

export function AboutYouFields({ draft, update }: FieldsProps) {
  return (
    <div className="profile-grid">
      <label className="profile-field">
        <span>Name</span>
        <input type="text" value={draft.name} maxLength={NAME_MAX_LENGTH} autoComplete="given-name"
          onChange={(event) => update({ name: event.target.value })} />
      </label>
      <SelectField label="Year" value={draft.year} options={YEAR_OPTIONS} onChange={(year) => update({ year })} />
      <SelectField label="Gender" value={draft.gender} options={labelsOf(GENDER_OPTIONS)}
        onChange={(gender) => update({ gender })} />
      <SelectField label="Pronouns" value={draft.pronouns} options={PRONOUN_OPTIONS}
        onChange={(pronouns) => update({ pronouns })} />
    </div>
  );
}

export function MajorField({ draft, update }: FieldsProps) {
  return (
    <div className="profile-grid">
      <label className="profile-field">
        <span>Major</span>
        <select value={draft.major} onChange={(event) => update({ major: event.target.value })}>
          <option value="">Not added</option>
          <option value={UNDECIDED_MAJOR}>{UNDECIDED_MAJOR}</option>
          {MAJORS_BY_COLLEGE.map(({ college, majors }) => (
            <optgroup key={college} label={college}>
              {majors.map((name) => (
                <option key={name} value={name}>{name}</option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
    </div>
  );
}

export function BackgroundFields({ draft, update }: FieldsProps) {
  return (
    <>
      <div className="field">
        <h2 id="profile-ethnicity">Race / ethnicity</h2>
        <p className="form-hint">Pick all that apply.</p>
        <div className="chip-row" role="group" aria-labelledby="profile-ethnicity">
          {labelsOf(ETHNICITY_OPTIONS).map((label) => (
            <Chip key={label} active={draft.ethnicities.includes(label)}
              onClick={() => update({ ethnicities: toggleEthnicity(draft.ethnicities, label) })}>
              {label}
            </Chip>
          ))}
        </div>
      </div>
      <div className="profile-grid">
        <SelectField label="Religion or faith" value={draft.religion} options={labelsOf(RELIGION_OPTIONS)}
          onChange={(religion) => update({ religion })} />
        <SelectField label="Interest in politics" value={draft.politicalInterest}
          options={labelsOf(POLITICAL_INTEREST_OPTIONS)} onChange={(politicalInterest) => update({ politicalInterest })} />
        {caresAboutPolitics(draft) && (
          <SelectField label="Political leaning" value={draft.politicalLeaning}
            options={labelsOf(POLITICAL_LEANING_OPTIONS)} onChange={(politicalLeaning) => update({ politicalLeaning })} />
        )}
      </div>
    </>
  );
}

export function HobbiesAndInterestsFields({ draft, update }: FieldsProps) {
  return (
    <>
      <div className="field">
        <h2 id="profile-hobbies">Hobbies</h2>
        <div className="chip-row" role="group" aria-labelledby="profile-hobbies">
          {HOBBIES.map(({ label }) => (
            <Chip key={label} active={draft.hobbies.includes(label)}
              onClick={() => update({ hobbies: toggle(draft.hobbies, label) })}>
              {label}
            </Chip>
          ))}
        </div>
      </div>
      <div className="field">
        <h2 id="profile-interests">Interests</h2>
        <div className="chip-row" role="group" aria-labelledby="profile-interests">
          {INTERESTS.map(({ tag, label }) => (
            <Chip key={tag} active={draft.interests.includes(tag)}
              onClick={() => update({ interests: toggle(draft.interests, tag) })}>
              {label}
            </Chip>
          ))}
        </div>
      </div>
    </>
  );
}

/** Why the background questions are asked, shown wherever they are. */
export const BACKGROUND_PRIVACY_NOTE =
  "All optional. Only you can see these: they help find cultural, faith, and political clubs for you, and never hide any club.";
