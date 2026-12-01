import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AddSkillDto } from './add-skill.dto';

describe('AddSkillDto', () => {
  it('coerces numeric form values before validating proficiency and experience', async () => {
    const dto = plainToInstance(AddSkillDto, {
      skillId: 'skill-1',
      proficiencyLevel: '4',
      yearsOfExperience: '2',
      primarySkill: 'false',
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });

    expect(errors).toHaveLength(0);
    expect(dto).toEqual(
      expect.objectContaining({
        proficiencyLevel: 4,
        yearsOfExperience: 2,
        primarySkill: false,
      }),
    );
  });

  it('rejects non-numeric proficiency values', async () => {
    const dto = plainToInstance(AddSkillDto, {
      skillId: 'skill-1',
      proficiencyLevel: 'advanced',
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });

    expect(errors.some((error) => error.property === 'proficiencyLevel')).toBe(true);
  });
});
