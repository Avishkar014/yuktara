import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateDomainExperienceDto } from './domain-experience.dto';
import { UpdateEmployeePreferenceDto } from './employee-preference.dto';

describe('Employee matching-data DTO validation', () => {
  it('accepts valid domain experience', async () => {
    const dto = plainToInstance(CreateDomainExperienceDto, {
      domain: 'Banking',
      yearsOfExperience: 5,
      evidenceProjectReference: 'Project Atlas',
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it.each([-1, 81, 1.5])('rejects invalid years of experience: %s', async (years) => {
    const dto = plainToInstance(CreateDomainExperienceDto, { domain: 'Banking', yearsOfExperience: years });
    expect(await validate(dto)).not.toHaveLength(0);
  });

  it('rejects invalid work-mode preference values', async () => {
    const dto = plainToInstance(UpdateEmployeePreferenceDto, {
      preferredWorkModes: ['INVALID'],
    });
    expect(await validate(dto)).not.toHaveLength(0);
  });

  it('rejects duplicate preference values', async () => {
    const dto = plainToInstance(UpdateEmployeePreferenceDto, {
      preferredLocations: ['Bengaluru', 'Bengaluru'],
    });
    expect(await validate(dto)).not.toHaveLength(0);
  });
});
