import { describe, expect, it } from 'vitest';
import { familyFromEnv, familyFromStartup, parseFamilyProfiles } from './family';

describe('family profiles', () => {
  it('leaves the email form when the flag is unset or not true', () => {
    expect(familyFromEnv(undefined, '[]')).toBeUndefined();
    expect(familyFromEnv('false', '[{"name":"Parent","email":"p@example.com"}]')).toEqual({
      familyProfileLogin: false,
      familyProfiles: [],
    });
  });

  it('keeps a password optional unless a profile requires one', () => {
    expect(
      parseFamilyProfiles(
        JSON.stringify([
          { name: ' Parent ', email: ' Parent@example.com ', passwordRequired: true },
          { name: 'Child', email: 'child@example.com' },
          { name: 'Child', email: 'CHILD@example.com' },
        ]),
      ),
    ).toEqual([
      { name: 'Parent', email: 'Parent@example.com', passwordRequired: true },
      { name: 'Child', email: 'child@example.com', passwordRequired: false },
    ]);
  });

  it('reads the same list from LibreChat startup config', () => {
    expect(
      familyFromStartup({
        familyProfileLogin: true,
        familyProfiles: [{ name: 'Child', email: 'child@example.com', passwordRequired: false }],
      }),
    ).toEqual({
      familyProfileLogin: true,
      familyProfiles: [{ name: 'Child', email: 'child@example.com', passwordRequired: false }],
    });
    expect(familyFromStartup({ familyProfileLogin: false })).toEqual({
      familyProfileLogin: false,
      familyProfiles: [],
    });
  });
});
