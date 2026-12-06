import { IsString, IsOptional, IsInt, IsPositive, IsEnum, IsIn, IsDate, Min, Max, IsNotEmpty, IsArray, ValidateNested, ArrayMaxSize, ArrayUnique, MinLength, MaxLength, IsBoolean } from 'class-validator';
import { Type, Transform } from 'class-transformer';
import { RequestStatus, WorkMode, Shift } from '@prisma/client';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class MandatorySkillInput {
  @ApiProperty({ description: 'Skill UUID' })
  @IsString()
  @IsNotEmpty()
  skillId: string;

  @ApiProperty({ minimum: 1, maximum: 5, description: 'Minimum proficiency level (1-5)' })
  @IsInt()
  @Min(1)
  @Max(5)
  minimumProficiency: number;
}

export class PreferredSkillInput {
  @ApiProperty({ description: 'Skill UUID' })
  @IsString()
  @IsNotEmpty()
  skillId: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 5, description: 'Minimum proficiency level (1-5)' })
  @IsInt()
  @Min(1)
  @Max(5)
  minimumProficiency?: number;
}

export class CreateResourceRequestDto {
  @ApiProperty({ example: 'Senior backend engineers for Apollo' })
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({ description: 'Project UUID the request belongs to' })
  @IsString()
  @IsNotEmpty()
  projectId: string;

  @ApiProperty({ minimum: 1, example: 2, description: 'Number of people requested' })
  @IsInt()
  @Min(1)
  headcount: number;

  @ApiProperty({ minimum: 1, maximum: 100, default: 100, description: 'Allocation percentage per person' })
  @IsPositive()
  allocationPercentage: number = 100;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-12-10T00:00:00.000Z' })
  @Type(() => Date)
  @IsDate()
  dateRangeStart: Date;

  @ApiPropertyOptional({ type: String, format: 'date-time' })
  @Type(() => Date)
  @IsOptional()
  @IsDate()
  dateRangeEnd?: Date;

  @ApiPropertyOptional({ example: '5+ years' })
  @IsString()
  @IsOptional()
  experienceRange?: string;

  @ApiPropertyOptional({ example: 'PMP' })
  @IsString()
  @IsOptional()
  mandatoryCertificationName?: string;

  @ApiPropertyOptional({ example: 'Banking and financial services' })
  @IsString()
  @IsOptional()
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @MinLength(2)
  @MaxLength(100)
  requiredDomain?: string;

  @ApiPropertyOptional({ type: [String], maxItems: 10 })
  @IsArray()
  @IsOptional()
  @ArrayMaxSize(10)
  @ArrayUnique()
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(100, { each: true })
  preferredDomains?: string[];

  @ApiPropertyOptional({ enum: WorkMode, default: WorkMode.ON_SITE })
  @IsEnum(WorkMode)
  @IsOptional()
  workMode: WorkMode = WorkMode.ON_SITE;

  @ApiPropertyOptional({ enum: Shift, default: Shift.MORNING })
  @IsEnum(Shift)
  @IsOptional()
  shift: Shift = Shift.MORNING;

  @ApiPropertyOptional({ example: 'Bengaluru' })
  @IsString()
  @IsOptional()
  location?: string;

  @ApiPropertyOptional({ enum: [RequestStatus.DRAFT, RequestStatus.SUBMITTED], default: RequestStatus.DRAFT })
  @IsIn([RequestStatus.DRAFT, RequestStatus.SUBMITTED])
  @IsOptional()
  status: RequestStatus = RequestStatus.DRAFT;

  @ApiProperty({ minimum: 1, default: 5, example: 5, description: 'Priority (lower = higher priority)' })
  @IsInt()
  @Min(1)
  priority: number = 5;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  billingStatus?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  businessJustification?: string;

  @ApiPropertyOptional({
    type: String,
    format: 'date-time',
    description: 'Expected fulfillment date; must be a valid date',
  })
  @Type(() => Date)
  @IsDate()
  @IsOptional()
  expectedFulfillmentDate?: Date;

  @ApiPropertyOptional({
    default: false,
    description: 'Whether a customer interview is required before fulfilment.',
  })
  @IsBoolean()
  @IsOptional()
  interviewRequired?: boolean = false;

  @ApiPropertyOptional({ type: [MandatorySkillInput], description: 'Mandatory skill requirements' })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MandatorySkillInput)
  @IsOptional()
  mandatorySkills?: MandatorySkillInput[];

  @ApiPropertyOptional({ type: [PreferredSkillInput], description: 'Preferred (nice-to-have) skills' })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PreferredSkillInput)
  @IsOptional()
  preferredSkills?: PreferredSkillInput[];
}
