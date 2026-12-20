/* Deterministic demo matcher (BUILD_PACK section 5). No LLM is used to choose members.
 * Hard eligibility, then a greedy build from the least-matchable seed.
 * Missing fields are never filled in: an incomplete profile is excluded with a reason. */

export interface MatchCandidate {
  id: string;
  firstName: string;
  college: string;
  yearBand: string;
  language: string; // comma-separated list, e.g. "English, Telugu"
  goal: string;
  availability: string[];
  interests: string[];
  adjacent: string[];
  isDemo: boolean;
}

export interface MatchResult {
  status: 'formed' | 'forming';
  circleId: string | null;
  members: string[];
  sharedInterests: string[];
  scheduleLabel: string | null;
  excluded: { id: string; reason: string }[];
  explanation: string;
  ranAt: number;
}

const YEARS = ['1st year', '2nd year', '3rd year', '4th year+'];
const MIN_SIZE = 4;
const MAX_SIZE = 6;
const MAX_PER_COLLEGE = 3;

/** Explicit intention compatibility rules so collaboration-seekers are not blindly paired with incompatible goals. */
const COMPATIBLE_GOALS: Record<string, Set<string>> = {
  friends: new Set(['friends', 'hobbies', 'study']),
  hobbies: new Set(['hobbies', 'friends', 'study', 'build']),
  study: new Set(['study', 'friends', 'hobbies', 'build']),
  build: new Set(['build', 'study', 'hobbies']),
};

function goalsCompatible(a: string, b: string): boolean {
  const ga = a.trim().toLowerCase();
  const gb = b.trim().toLowerCase();
  if (!ga || !gb) return false;
  if (ga === gb) return true;
  return (COMPATIBLE_GOALS[ga]?.has(gb) ?? false) && (COMPATIBLE_GOALS[gb]?.has(ga) ?? false);
}

const norm = (s: string) => s.trim().toLowerCase();
const langs = (s: string) => new Set(s.split(',').map(norm).filter(Boolean));
const overlap = (a: string[], b: string[]) => {
  const bSet = new Set(b.map(norm));
  return a.map(norm).filter((x) => x && bSet.has(x));
};

/** Returns a reason string when the pair cannot share a Circle, otherwise null. */
function pairBlock(a: MatchCandidate, b: MatchCandidate): string | null {
  if (!a.goal || !b.goal) return 'goal not set';
  if (!goalsCompatible(a.goal, b.goal)) return 'incompatible connection intentions';
  if (!a.language || !b.language) return 'language not set';
  if (!a.yearBand || !b.yearBand) return 'year not set';
  if (a.availability.length === 0 || b.availability.length === 0) return 'availability not set';
  if (overlap([...langs(a.language)], [...langs(b.language)]).length === 0) return 'no shared language';
  if (overlap(a.availability, b.availability).length === 0) return 'no shared availability slot';
  const ia = YEARS.indexOf(a.yearBand);
  const ib = YEARS.indexOf(b.yearBand);
  if (ia === -1 || ib === -1 || Math.abs(ia - ib) > 1) return 'year bands too far apart';
  return null;
}

function score(c: MatchCandidate, group: MatchCandidate[]): number {
  let s = 0;
  for (const g of group) {
    s += 3 * overlap(c.interests, g.interests).length;
    s += overlap(c.adjacent, g.interests).length + overlap(c.interests, g.adjacent).length;
    if (norm(c.goal) === norm(g.goal)) s += 2;
    // Reward complementary adjacent skills in collaboration-oriented Circles.
    if (norm(c.goal) === 'build' && norm(g.goal) === 'build') {
      const complementary = c.adjacent.filter((sk) => !g.adjacent.map(norm).includes(norm(sk)));
      s += Math.min(complementary.length, 2);
    }
  }
  const samePairs = group.filter((g) => g.college && norm(g.college) === norm(c.college)).length;
  s += Math.min(2 * samePairs, 4);
  return s;
}

function deriveSchedule(group: MatchCandidate[]): string | null {
  if (group.length === 0) return null;
  const counts = new Map<string, number>();
  for (const g of group) {
    for (const slot of new Set(g.availability)) {
      counts.set(slot, (counts.get(slot) ?? 0) + 1);
    }
  }
  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  return sorted[0]?.[0] ?? null;
}

export function runMatcher(pool: MatchCandidate[], now = Date.now()): MatchResult {
  const excluded: { id: string; reason: string }[] = [];
  const ready: MatchCandidate[] = [];
  for (const c of pool) {
    const missing = [!c.goal && 'goal', !c.language && 'language', !c.yearBand && 'year', c.availability.length === 0 && 'availability'].filter(Boolean);
    if (missing.length) excluded.push({ id: c.id, reason: `Add ${missing.join(', ')} to be matched` });
    else ready.push(c);
  }
  ready.sort((a, b) => a.id.localeCompare(b.id));

  const alternatives = (c: MatchCandidate) => ready.filter((o) => o.id !== c.id && !pairBlock(c, o) && overlap(c.interests, o.interests).length > 0);
  // Students with no possible partner cannot be placed; say so instead of forming a lone group.
  const placeable: MatchCandidate[] = [];
  for (const c of ready) {
    if (alternatives(c).length === 0) excluded.push({ id: c.id, reason: 'No compatible student in the forming cohort yet' });
    else placeable.push(c);
  }
  const pool2 = placeable;
  const altsOf = (c: MatchCandidate) => pool2.filter((o) => o.id !== c.id && !pairBlock(c, o) && overlap(c.interests, o.interests).length > 0);
  // Seeds: least-matchable first (ties by id). The first seed that forms a full Circle wins.
  const seeds = [...pool2].sort((a, b) => altsOf(a).length - altsOf(b).length || a.id.localeCompare(b.id));
  if (seeds.length === 0) return { status: 'forming', circleId: null, members: [], sharedInterests: [], scheduleLabel: null, excluded, explanation: 'No eligible students yet.', ranAt: now };

  const build = (seed: MatchCandidate): MatchCandidate[] => {
    const group: MatchCandidate[] = [seed];
    const remaining = pool2.filter((c) => c.id !== seed.id);
    while (group.length < MAX_SIZE) {
      const colleges = new Map<string, number>();
      group.forEach((g) => {
        if (g.college) colleges.set(norm(g.college), (colleges.get(norm(g.college)) ?? 0) + 1);
      });
      const eligible = remaining.filter(
        (c) =>
          !group.some((g) => pairBlock(c, g)) &&
          (!c.college || (colleges.get(norm(c.college)) ?? 0) < MAX_PER_COLLEGE) &&
          group.some((g) => overlap(c.interests, g.interests).length > 0),
      );
      if (eligible.length === 0) break;
      eligible.sort((a, b) => score(b, group) - score(a, group) || a.id.localeCompare(b.id));
      const next = eligible[0];
      group.push(next);
      remaining.splice(remaining.findIndex((r) => r.id === next.id), 1);
    }
    return group;
  };
  const sharedOf = (group: MatchCandidate[]) => {
    const counts = new Map<string, number>();
    group.forEach((g) => [...new Set(g.interests.map(norm).filter(Boolean))].forEach((t) => counts.set(t, (counts.get(t) ?? 0) + 1)));
    return [...counts.entries()].filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([t]) => t);
  };
  let group: MatchCandidate[] = [];
  let shared: string[] = [];
  for (const seed of seeds) {
    const attempt = build(seed);
    const attemptShared = sharedOf(attempt);
    const attemptOk = attempt.length >= MIN_SIZE && attemptShared.length > 0 && attempt.every((g) => attempt.some((o) => o !== g && overlap(g.interests, o.interests).length > 0));
    if (attemptOk) { group = attempt; shared = attemptShared; break; }
    if (attempt.length > group.length) { group = attempt; shared = attemptShared; }
  }
  const scheduleLabel = deriveSchedule(group);
  if (group.length < MIN_SIZE || shared.length === 0) {
    const reason = group.length < MIN_SIZE
      ? `Found ${group.length} compatible student${group.length === 1 ? '' : 's'}. A Circle needs at least ${MIN_SIZE}.`
      : 'No interest is shared by at least three people yet.';
    return { status: 'forming', circleId: null, members: group.map((g) => g.id), sharedInterests: shared, scheduleLabel, excluded, explanation: `Still forming. ${reason}`, ranAt: now };
  }

  const names = group.map((g) => g.firstName).join(', ');
  const idSeed = group.map((g) => g.id).sort().join('-').slice(0, 12);
  const circleId = `circle-${idSeed}`;
  const explanation = `Shared interest: ${shared.join(', ')}. Members: ${names}. Matching uses real overlaps and compatible goals only and does not predict friendship.`;
  return { status: 'formed', circleId, members: group.map((g) => g.id), sharedInterests: shared, scheduleLabel, excluded, explanation, ranAt: now };
}
