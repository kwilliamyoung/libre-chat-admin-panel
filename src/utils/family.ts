import type * as t from '@/types';

const EMPTY: t.FamilyLoginConfig = { familyProfileLogin: false, familyProfiles: [] };
const MAX_PROFILES = 12;
const MAX_NAME_LENGTH = 80;

function profileFrom(entry: unknown): t.FamilyProfile | undefined {
  if (!entry || typeof entry !== 'object') {
    return undefined;
  }
  const record = entry as { name?: unknown; email?: unknown; passwordRequired?: unknown };
  const name = typeof record.name === 'string' ? record.name.trim() : '';
  const email = typeof record.email === 'string' ? record.email.trim() : '';
  if (!name || !email || !email.includes('@')) {
    return undefined;
  }
  return {
    name: name.slice(0, MAX_NAME_LENGTH),
    email,
    passwordRequired: record.passwordRequired === true,
  };
}

/** Profiles from a JSON list. Invalid entries are skipped. */
export function parseFamilyProfiles(raw: string | undefined): t.FamilyProfile[] {
  if (!raw || raw.trim() === '') {
    return [];
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) {
    return [];
  }
  const profiles: t.FamilyProfile[] = [];
  const seen = new Set<string>();
  for (const entry of parsed) {
    if (profiles.length >= MAX_PROFILES) {
      break;
    }
    const profile = profileFrom(entry);
    if (!profile) {
      continue;
    }
    const key = profile.email.toLowerCase();
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    profiles.push(profile);
  }
  return profiles;
}

/**
 * This process's family login. `undefined` when `FAMILY_PROFILE_LOGIN` is unset,
 * so the caller can use the list LibreChat published.
 */
export function familyFromEnv(
  enabled: string | undefined,
  raw: string | undefined,
): t.FamilyLoginConfig | undefined {
  if (enabled === undefined) {
    return undefined;
  }
  if (enabled.trim().toLowerCase() !== 'true') {
    return EMPTY;
  }
  const familyProfiles = parseFamilyProfiles(raw);
  return {
    familyProfileLogin: familyProfiles.length > 0,
    familyProfiles,
  };
}

/** LibreChat's `GET /api/config` family fields. Anything else is the email form. */
export function familyFromStartup(body: unknown): t.FamilyLoginConfig {
  if (!body || typeof body !== 'object') {
    return EMPTY;
  }
  const record = body as { familyProfileLogin?: unknown; familyProfiles?: unknown };
  if (record.familyProfileLogin !== true || !Array.isArray(record.familyProfiles)) {
    return EMPTY;
  }
  const familyProfiles: t.FamilyProfile[] = [];
  const seen = new Set<string>();
  for (const entry of record.familyProfiles) {
    if (familyProfiles.length >= MAX_PROFILES) {
      break;
    }
    const profile = profileFrom(entry);
    if (!profile) {
      continue;
    }
    const key = profile.email.toLowerCase();
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    familyProfiles.push(profile);
  }
  return {
    familyProfileLogin: familyProfiles.length > 0,
    familyProfiles,
  };
}
