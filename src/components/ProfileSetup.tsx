import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cleanProfile, type Profile } from "../lib/profile";
import type { SavedResume } from "../lib/resume";
import { Mascot, MascotSays } from "./Mascot";
import {
  AboutYouFields,
  BACKGROUND_PRIVACY_NOTE,
  BackgroundFields,
  HobbiesAndInterestsFields,
  MajorField,
} from "./ProfileFields";
import { ResumeInput } from "./ResumeInput";

interface Step {
  /** The resume step adds the resume instead of editing the profile. */
  resume?: true;
  title: string;
  scout: (name: string) => string;
  fields: (props: { draft: Profile; update: (changes: Partial<Profile>) => void }) => ReactNode;
}

const STEPS: Step[] = [
  {
    title: "About you",
    scout: (name) => `Hi${name ? ` ${name}` : ""}! I'm Scout. Let's set up your profile so I can find clubs that fit you.`,
    fields: AboutYouFields,
  },
  {
    title: "What you study",
    scout: () => "What's your major? Undecided is totally fine too.",
    fields: MajorField,
  },
  {
    title: "Your background",
    scout: () => "Lots of clubs are built around culture, faith, or causes. Tell me as much or as little as you like.",
    fields: (props) => (
      <>
        <p className="setup-privacy">{BACKGROUND_PRIVACY_NOTE}</p>
        <BackgroundFields {...props} />
      </>
    ),
  },
  {
    title: "Hobbies & interests",
    scout: () => "What do you like doing for fun, and what are you curious about?",
    fields: HobbiesAndInterestsFields,
  },
  {
    resume: true,
    title: "Your resume (optional)",
    scout: () =>
      "Last one! Add your resume and I'll rate how well each club you shortlist builds on your experience. You can skip this and add it later in Profile.",
    fields: () => null,
  },
];

/**
 * Walks a student through their profile right after they create an account, one short step at a
 * time, so they don't have to find the Profile tab. Every question is optional; Skip saves what's
 * filled in so far, and either way setup doesn't show again (the Profile tab can change anything).
 */
export function ProfileSetup({ profile, onFinish, resume, onResumeChange }: {
  profile: Profile;
  onFinish: (profile: Profile) => void;
  resume: SavedResume | null;
  onResumeChange: (resume: SavedResume | null) => void;
}) {
  const [draft, setDraft] = useState(profile);
  const [step, setStep] = useState(0);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const isLast = step === STEPS.length - 1;
  const { title, scout, fields: Fields, resume: isResumeStep } = STEPS[step];

  // Each step starts at the top, with focus on its heading for keyboard and screen reader users.
  useEffect(() => {
    window.scrollTo?.(0, 0);
    headingRef.current?.focus();
  }, [step]);

  const finish = () => onFinish(cleanProfile({ ...draft, setupDone: true }));
  const update = (changes: Partial<Profile>) => setDraft((current) => ({ ...current, ...changes }));

  return (
    <div className="setup-page">
      <header className="setup-top">
        <div className="brand">
          <Mascot size={34} />
          <span className="brand-mark">RSO</span>
          <span className="brand-word">Finder</span>
        </div>
        <button type="button" className="btn btn-ghost" onClick={finish}>Skip setup</button>
      </header>

      <main className="setup-card">
        <div className="setup-progress">
          <span>Step {step + 1} of {STEPS.length}</span>
          <div className="setup-progress-bar" role="progressbar" aria-label="Profile setup progress"
            aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={step + 1}>
            <span style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
          </div>
        </div>
        <h1 ref={headingRef} tabIndex={-1} className="setup-title">{title}</h1>
        <MascotSays size={64} mood={isLast ? "cheering" : "happy"}>{scout(draft.name.split(" ")[0])}</MascotSays>

        <form className="form setup-fields" onSubmit={(event) => {
          event.preventDefault();
          if (isLast) finish();
          else setStep(step + 1);
        }}>
          {isResumeStep ? (
            <ResumeInput resume={resume} onSave={onResumeChange} onRemove={() => onResumeChange(null)} />
          ) : (
            <Fields draft={draft} update={update} />
          )}
          <div className="setup-actions">
            {step > 0 && (
              <button type="button" className="btn btn-secondary" onClick={() => setStep(step - 1)}>
                <ArrowLeft size={16} /> Back
              </button>
            )}
            <button type="submit" className="btn btn-primary btn-lg setup-next">
              {isLast ? <><Check size={17} /> Finish</> : <>Next <ArrowRight size={16} /></>}
            </button>
          </div>
          <p className="form-hint setup-hint">Everything is optional. You can change it anytime on the Profile tab.</p>
        </form>
      </main>
    </div>
  );
}
