import { IsString, IsOptional, IsInt, IsPositive, IsEnum, IsDate, IsBoolean, Min, Max, IsNotEmpty, IsArray, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { RequestStatus, WorkMode, Shift } from '@prisma/client';

class MandatorySkillInput {
  @IsString()
  @IsNotEmpty()
  skillId: string;

  @IsBoolean()
  mandatory: boolean;

  @IsInt()
  @Min(1)
  @Max(5)
  minimumProficiency: number;
}

class PreferredSkillInput {
  @IsString()
  @IsNotEmpty()
  skillId: string;

  @IsInt()
  @Min(1)
  @Max(5)
  minimumProficiency?: number;
}

export class CreateResourceRequestDto {
  @IsString()
  @IsNotEmpty()
  title: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsString()
  @IsNotEmpty()
  projectId: string;

  @IsString()
  @IsOptional()
  requesterId?: string;

  @IsInt()
  @Min(1)
  headcount: number;

  @IsPositive()
  allocationPercentage: number = 100;

  @Type(() => Date)
  @IsDate()
  dateRangeStart: Date;

  @Type(() => Date)
  @IsOptional()
  @IsDate()
  dateRangeEnd?: Date;

  @IsString()
  @IsOptional()
  experienceRange?: string;

  @IsEnum(WorkMode)
  @IsOptional()
  workMode: WorkMode = WorkMode.ON_SITE;

  @IsEnum(Shift)
  @IsOptional()
  shift: Shift = Shift.MORNING;

  @IsString()
  @IsOptional()
  location?: string;

  @IsEnum(RequestStatus)
  @IsOptional()
  status: RequestStatus = RequestStatus.DRAFT;

  @IsInt()
  @Min(1)
  priority: number = 5;

  @IsString()
  @IsOptional()
  billingStatus?: string;

  @IsString()
  @IsOptional()
  businessJustification?: string;

  @IsDate()
  @IsOptional()
  expectedFulfillmentDate?: Date;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MandatorySkillInput)
  @IsOptional()
  mandatorySkills?: MandatorySkillInput[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PreferredSkillInput)
  @IsOptional()
  preferredSkills?: PreferredSkillInput[];
}