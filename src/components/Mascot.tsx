import { useState, type ReactNode } from "react";

export const MASCOT_NAME = "Scout";

/** How Scout looks: holding an acorn, thinking while the AI works, cheering, or dozing on an empty page. */
export type MascotMood = "happy" | "thinking" | "cheering" | "sleepy";

const MOOD_LABELS: Record<MascotMood, string> = {
  happy: "holding an acorn",
  thinking: "thinking",
  cheering: "cheering",
  sleepy: "dozing",
};

/** Open eyes, each with two shines, inside a group so they can blink. */
function OpenEyes({ lookUp = false }: { lookUp?: boolean }) {
  const dy = lookUp ? -2 : 0;
  return (
    <g className="mascot-eyes">
      <ellipse className="mascot-eye" cx="48" cy={56 + dy} rx="5.6" ry="6.6" />
      <ellipse className="mascot-eye" cx="72" cy={56 + dy} rx="5.6" ry="6.6" />
      <circle className="mascot-shine" cx="50" cy={53.5 + dy} r="2.1" />
      <circle className="mascot-shine" cx="74" cy={53.5 + dy} r="2.1" />
      <circle className="mascot-shine" cx="46.4" cy={59 + dy} r="1" />
      <circle className="mascot-shine" cx="70.4" cy={59 + dy} r="1" />
    </g>
  );
}

/** Face details that change with the mood: eyes, mouth, and extras like sparkles or Zs. */
function Face({ mood }: { mood: MascotMood }) {
  if (mood === "cheering") {
    return (
      <>
        <path className="mascot-line" d="M42 57 Q48 50 54 57" />
        <path className="mascot-line" d="M66 57 Q72 50 78 57" />
        <path className="mascot-mouth" d="M53 66 Q60 76 67 66 Z" />
      </>
    );
  }
  if (mood === "sleepy") {
    return (
      <>
        <path className="mascot-line" d="M42 56 Q48 61 54 56" />
        <path className="mascot-line" d="M66 56 Q72 61 78 56" />
        <path className="mascot-line" d="M57 68 Q60 70 63 68" />
      </>
    );
  }
  if (mood === "thinking") {
    return (
      <>
        <OpenEyes lookUp />
        <ellipse className="mascot-mouth" cx="62" cy="69" rx="2.4" ry="2" />
      </>
    );
  }
  return (
    <>
      <OpenEyes />
      <path className="mascot-line" d="M55 66 Q57.5 69 60 66 Q62.5 69 65 66" />
    </>
  );
}

/** Paws: holding the acorn, raised up high, one at the chin, or tucked in. */
function Paws({ mood }: { mood: MascotMood }) {
  if (mood === "cheering") {
    return (
      <>
        <path className="mascot-fur" d="M42 92 Q30 84 28 72 Q32 68 36 72 Q38 82 46 88 Z" />
        <path className="mascot-fur" d="M78 92 Q90 84 92 72 Q88 68 84 72 Q82 82 74 88 Z" />
      </>
    );
  }
  if (mood === "thinking") {
    return (
      <>
        <ellipse className="mascot-fur" cx="70" cy="76" rx="5" ry="4.2" />
        <ellipse className="mascot-fur" cx="51" cy="91" rx="5" ry="4" />
      </>
    );
  }
  if (mood === "sleepy") {
    return (
      <>
        <ellipse className="mascot-fur" cx="50" cy="99" rx="5" ry="3.6" />
        <ellipse className="mascot-fur" cx="70" cy="99" rx="5" ry="3.6" />
      </>
    );
  }
  return (
    <>
      <ellipse className="mascot-acorn" cx="60" cy="96" rx="7" ry="8" />
      <path className="mascot-cap" d="M52 92 Q60 82 68 92 Z" />
      <path className="mascot-line" d="M60 85 L61 81.5" />
      <ellipse className="mascot-fur" cx="51.5" cy="96" rx="4.6" ry="3.8" />
      <ellipse className="mascot-fur" cx="68.5" cy="96" rx="4.6" ry="3.8" />
    </>
  );
}

/** Little extras around Scout for some moods: sparkles when cheering, Zs when dozing, dots when thinking. */
function Extras({ mood }: { mood: MascotMood }) {
  if (mood === "cheering") {
    return (
      <g className="mascot-sparkles">
        <path className="mascot-sparkle" d="M18 40 l2 -6 l2 6 l6 2 l-6 2 l-2 6 l-2 -6 l-6 -2 Z" />
        <path className="mascot-sparkle" d="M98 30 l1.5 -4.5 l1.5 4.5 l4.5 1.5 l-4.5 1.5 l-1.5 4.5 l-1.5 -4.5 l-4.5 -1.5 Z" />
      </g>
    );
  }
  if (mood === "sleepy") {
    return (
      <g className="mascot-zs">
        <text className="mascot-z" x="20" y="30">z</text>
        <text className="mascot-z mascot-z-small" x="10" y="20">z</text>
      </g>
    );
  }
  if (mood === "thinking") {
    return (
      <g className="mascot-dots">
        <circle className="mascot-dot" cx="30" cy="30" r="2.6" />
        <circle className="mascot-dot" cx="22" cy="22" r="3.2" />
        <circle className="mascot-dot" cx="12" cy="13" r="4" />
      </g>
    );
  }
  return null;
}

/**
 * Scout, the site's mascot: one of campus's white squirrels, drawn chibi-style (big head, small body,
 * big fluffy tail). Blinks now and then and wiggles its tail; clicking makes it bounce. Motion stops
 * for people who ask their computer to reduce motion.
 */
export function Mascot({ size = 120, mood = "happy" }: { size?: number; mood?: MascotMood }) {
  const [bounces, setBounces] = useState(0);
  return (
    <svg
      key={bounces}
      className={`mascot mascot-${mood} ${bounces > 0 ? "mascot-bounce" : ""}`}
      viewBox="0 0 120 120"
      width={size}
      height={size}
      role="img"
      aria-label={`${MASCOT_NAME} the white squirrel, ${MOOD_LABELS[mood]}`}
      onClick={() => setBounces((n) => n + 1)}
    >
      {/* Big fluffy tail, curling up behind Scout */}
      <g className="mascot-tail">
        <path
          className="mascot-fur"
          d="M74 106 A9 9 0 0 0 91 107 A9 9 0 0 0 106 98 A9 9 0 0 0 114 82 A9 9 0 0 0 113 64 A9 9 0 0 0 117 47 A9 9 0 0 0 114 30 A9 9 0 0 0 103 18 A9 9 0 0 0 89 18 A8 8 0 0 0 83 31 C88 35 94 36 96 44 C99 56 95 68 87 80 C83 88 78 95 72 100 Z"
        />
        <path className="mascot-line mascot-tuft" d="M101 28 Q105 32 103 38" />
        <path className="mascot-line mascot-tuft" d="M105 58 Q109 64 105 70" />
        <path className="mascot-line mascot-tuft" d="M98 86 Q101 92 96 96" />
      </g>
      {/* Small round body and feet */}
      <ellipse className="mascot-fur" cx="60" cy="96" rx="20" ry="17" />
      <ellipse className="mascot-belly" cx="60" cy="99" rx="12" ry="11" />
      <ellipse className="mascot-fur" cx="49" cy="111" rx="7.5" ry="4.2" />
      <ellipse className="mascot-fur" cx="71" cy="111" rx="7.5" ry="4.2" />
      {/* Ears */}
      <path className="mascot-fur" d="M37 38 Q32 22 41 17 Q50 22 51 33 Z" />
      <path className="mascot-fur" d="M83 38 Q88 22 79 17 Q70 22 69 33 Z" />
      <path className="mascot-ear" d="M40.5 33 Q38.5 25 42.5 22 Q47 26 47 32 Z" />
      <path className="mascot-ear" d="M79.5 33 Q81.5 25 77.5 22 Q73 26 73 32 Z" />
      {/* Big round head */}
      <ellipse className="mascot-fur" cx="60" cy="56" rx="30" ry="27" />
      <path className="mascot-line mascot-tuft" d="M55 30 Q58 25 60 29 Q62 24 65 30" />
      <ellipse className="mascot-cheek" cx="40" cy="65" rx="6" ry="4" />
      <ellipse className="mascot-cheek" cx="80" cy="65" rx="6" ry="4" />
      <ellipse className="mascot-nose" cx="60" cy="63" rx="2.6" ry="1.9" />
      <Face mood={mood} />
      <Paws mood={mood} />
      <Extras mood={mood} />
    </svg>
  );
}

/** The mascot with a speech bubble beside it. */
export function MascotSays({ children, size, mood }: { children: ReactNode; size?: number; mood?: MascotMood }) {
  return (
    <div className="mascot-says">
      <Mascot size={size} mood={mood} />
      <p className="speech-bubble">{children}</p>
    </div>
  );
}
