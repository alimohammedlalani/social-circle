import type { SharedKey } from './types';

/* Explicit mapping layer between frontend camelCase and backend snake_case fields. */

const TO_API_FIELD: Record<SharedKey, string> = {
  interests: 'interests',
  college: 'college',
  yearBand: 'year_band',
  goal: 'goal',
  availability: 'availability',
  language: 'language',
};

const FROM_API_FIELD: Record<string, SharedKey> = {
  interests: 'interests',
  college: 'college',
  year_band: 'yearBand',
  goal: 'goal',
  availability: 'availability',
  language: 'language',
};

export function sharedFieldsToApi(fields: SharedKey[]): string[] {
  return Array.from(new Set(fields.map((f) => TO_API_FIELD[f])));
}

export function sharedFieldsFromApi(fields: string[]): SharedKey[] {
  return fields.map((f) => FROM_API_FIELD[f]).filter((f): f is SharedKey => Boolean(f));
}

const YEAR_TO_API: Record<string, string> = {
  '1st year': 'first_year',
  '2nd year': 'second_year',
  '3rd year': 'third_year',
  '4th year+': 'final_year',
};

export interface ApiProfilePayload {
  interests: string[];
  adjacent_interests: string[];
  goal: string;
  availability: string[];
  initiator_style: string;
  shared_fields: string[];
  summary: string | null;
  year_band?: string;
  language?: string;
}

export function profileToApi(input: {
  interests: string[];
  adjacent: string[];
  goal: string;
  availability: string[];
  sharedFields: SharedKey[];
  yearBand?: string;
  language?: string;
  summary?: string | null;
}): ApiProfilePayload {
  const mappedYear = input.yearBand ? (YEAR_TO_API[input.yearBand] ?? input.yearBand) : undefined;
  const primaryLang = input.language?.split(',')[0]?.trim() || undefined;
  return {
    interests: input.interests,
    adjacent_interests: input.adjacent,
    goal: input.goal,
    availability: input.availability,
    initiator_style: '',
    shared_fields: sharedFieldsToApi(input.sharedFields),
    summary: input.summary ?? null,
    ...(mappedYear ? { year_band: mappedYear } : {}),
    ...(primaryLang ? { language: primaryLang } : {}),
  };
}
