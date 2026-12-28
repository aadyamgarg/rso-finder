import { CREDIT_GROUPS } from "../data/credits";
import { BackButton } from "./BackButton";

/**
 * Where everything RSO Finder didn't make itself came from. Opened from the footer; Back (at the top and
 * the bottom, since the list is long) returns to the page the student was on.
 */
export function CreditsPage({ onBack }: { onBack: () => void }) {
  return (
    <section className="form credits-page">
      <div className="section-head">
        <h2>Credits</h2>
        <BackButton onBack={onBack} />
      </div>
      <p className="field-sub">
        RSO Finder was made by Aadya for CS 124 at Illinois, and its own code is under the MIT License.
        Scout the white squirrel was drawn for it. Everything below came from somewhere else and keeps its own
        terms.
      </p>
      {CREDIT_GROUPS.map((group) => (
        <div key={group.title} className="credits-group">
          <h3 className="results-subhead">{group.title}</h3>
          <ul className="credits-list">
            {group.credits.map((credit) => (
              <li key={credit.name}>
                {credit.href ? (
                  <a href={credit.href} target="_blank" rel="noopener noreferrer">
                    {credit.name}
                  </a>
                ) : (
                  <strong>{credit.name}</strong>
                )}
                <span className="credits-what">{credit.what}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <div className="footer-page-back">
        <BackButton onBack={onBack} />
      </div>
    </section>
  );
}
