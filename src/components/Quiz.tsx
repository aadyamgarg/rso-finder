import { Search } from "lucide-react";
import { useState } from "react";
import { HOBBIES, MAJORS_BY_COLLEGE, UNDECIDED_MAJOR } from "../data/quizOptions";
import {
  COMMITMENT_OPTIONS,
  FOCUS_OPTIONS,
  INTERESTS,
  type Commitment,
  type FocusAnswer,
  type InterestTag,
} from "../data/rsos";
import { joinWithAnd, toggle } from "../lib/lists";
import { OTHER_HOBBIES_MAX_LENGTH, type QuizAnswers } from "../lib/matching";
import { EMPTY_PROFILE, type Profile } from "../lib/profile";
import { Chip } from "./Chip";
import { MascotSays } from "./Mascot";

/** What's still needed before the quiz can be submitted, in the order the questions appear. */
function missingAnswers(major: string, hasHobby: boolean, commitment: Commitment | null): string[] {
  return [
    ...(major ? [] : ["your major"]),
    ...(hasHobby ? [] : ["at least one hobby"]),
    ...(commitment ? [] : ["how involved you want to be"]),
  ];
}

/** What Scout says above the quiz: cheering the student on, and nudging them to the next question. */
function quizCheer(major: string, hasHobby: boolean, commitment: Commitment | null): string {
  if (!major) return "Let's find your clubs! Start by telling me your major.";
  const majorNote = major === UNDECIDED_MAJOR ? "Exploring is great!" : `Ooh, ${major}!`;
  if (!hasHobby) return `${majorNote} Now, what do you do for fun?`;
  if (!commitment) return "Nice picks! Last one: how involved do you want to be?";
  return "All set! Add more if you like, then hit Find my RSOs.";
}

interface QuizProps {
  onSubmit: (answers: QuizAnswers) => void;
  /** Saved profile answers to start from, so the student doesn't enter them again. */
  profile?: Profile;
}

export function Quiz({ onSubmit, profile = EMPTY_PROFILE }: QuizProps) {
  const [major, setMajor] = useState(profile.major);
  const [hobbies, setHobbies] = useState<string[]>(profile.hobbies);
  const [otherHobbies, setOtherHobbies] = useState("");
  const [interests, setInterests] = useState<InterestTag[]>(profile.interests);
  const fromProfile = profile.major !== "" || profile.hobbies.length > 0 || profile.interests.length > 0;
  const [commitment, setCommitment] = useState<Commitment | null>(null);
  const [focus, setFocus] = useState<FocusAnswer | undefined>(undefined);

  const hasHobby = hobbies.length > 0 || otherHobbies.trim() !== "";
  const missing = missingAnswers(major, hasHobby, commitment);

  return (
    <section className="form">
      <div className="quiz-cheer" aria-live="polite">
        <MascotSays size={64} mood={missing.length === 0 ? "cheering" : "happy"}>
          {quizCheer(major, hasHobby, commitment)}
        </MascotSays>
      </div>
      {fromProfile && (
        <p className="form-hint quiz-prefilled">Filled in from your profile. Change anything for this quiz.</p>
      )}
      <div className="field">
        <h2><label htmlFor="quiz-major">What's your major?</label></h2>
        <p className="field-sub">Used to find clubs that build skills for it.</p>
        <select id="quiz-major" className="quiz-select" value={major} onChange={(event) => setMajor(event.target.value)}>
          <option value="" disabled>Choose your major</option>
          <option value={UNDECIDED_MAJOR}>{UNDECIDED_MAJOR}</option>
          {MAJORS_BY_COLLEGE.map(({ college, majors }) => (
            <optgroup key={college} label={college}>
              {majors.map((name) => (
                <option key={name} value={name}>{name}</option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>

      <div className="field">
        <h2>What do you do for fun?</h2>
        <p className="field-sub">Pick your hobbies, or type one that's missing.</p>
        <div className="chip-row">
          {HOBBIES.map(({ label }) => (
            <Chip key={label} active={hobbies.includes(label)} onClick={() => setHobbies((current) => toggle(current, label))}>
              {label}
            </Chip>
          ))}
        </div>
        <label className="quiz-other">
          <span>Other hobbies</span>
          <input
            type="text"
            value={otherHobbies}
            maxLength={OTHER_HOBBIES_MAX_LENGTH}
            placeholder="e.g. birdwatching, rock climbing"
            onChange={(event) => setOtherHobbies(event.target.value)}
          />
        </label>
      </div>

      <div className="field">
        <h2>What are you interested in?</h2>
        <p className="field-sub">Optional. Pick as many as apply.</p>
        <div className="chip-row">
          {INTERESTS.map((interest) => (
            <Chip
              key={interest.tag}
              active={interests.includes(interest.tag)}
              onClick={() => setInterests((current) => toggle(current, interest.tag))}
            >
              {interest.label}
            </Chip>
          ))}
        </div>
      </div>

      <div className="field">
        <h2>How involved do you want to be?</h2>
        <div className="commitment-row">
          {COMMITMENT_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              className={`commitment-card ${commitment === option.id ? "commitment-active" : ""}`}
              aria-pressed={commitment === option.id}
              onClick={() => setCommitment(option.id)}
            >
              <span className="commitment-label">{option.label}</span>
              <span className="commitment-detail">{option.detail}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <h2>Do you prefer socializing or working on projects?</h2>
        <p className="field-sub">Optional.</p>
        <div className="commitment-row">
          {FOCUS_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              className={`commitment-card ${focus === option.id ? "commitment-active" : ""}`}
              aria-pressed={focus === option.id}
              onClick={() => setFocus(option.id)}
            >
              <span className="commitment-label">{option.label}</span>
              <span className="commitment-detail">{option.detail}</span>
            </button>
          ))}
        </div>
      </div>

      <button
        type="button"
        className="btn btn-primary btn-lg"
        disabled={missing.length > 0}
        onClick={() =>
          commitment && onSubmit({ major, hobbies, otherHobbies: otherHobbies.trim(), interests, commitment, focus })
        }
      >
        <Search size={17} /> Find my RSOs
      </button>
      {missing.length > 0 && <p className="form-hint">To continue, pick {joinWithAnd(missing)}.</p>}
    </section>
  );
}
