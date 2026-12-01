import { computeProfileCompleteness } from './profile-completeness';

describe('computeProfileCompleteness', () => {
  it('uses the documented ten-field profile checklist', () => {
    const result = computeProfileCompleteness({
      firstName: 'Ada',
      lastName: 'Lovelace',
      email: 'ada@example.test',
      phone: '+1',
      title: 'Engineer',
      location: 'London',
      workMode: 'REMOTE',
      shift: 'MORNING',
      skills: [{}],
      certifications: [{}],
    });

    expect(result).toEqual({
      completionPercentage: 100,
      completedItems: 10,
      totalItems: 10,
      missingInformation: [],
      missingSkills: [],
    });
  });

  it('reports actionable missing information and rounds consistently', () => {
    const result = computeProfileCompleteness({
      firstName: 'Ada',
      lastName: 'Lovelace',
      email: 'ada@example.test',
      workMode: 'REMOTE',
      skills: [],
      certifications: [],
    });

    expect(result.completionPercentage).toBe(40);
    expect(result.missingInformation).toEqual([
      'Phone',
      'Job title',
      'Location',
      'Shift',
      'At least one skill',
      'At least one certification',
    ]);
    expect(result.missingSkills).toEqual([
      'No skills have been added to the profile.',
    ]);
  });
});
