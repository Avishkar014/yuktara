
import { Type } from 'class-transformer';
import {
  IsString,
  IsOptional,
  IsDate,
  IsEnum,
} from 'class-validator';
import { CertificationLevel } from '@prisma/client';

export class UpdateCertificationDto {
  @IsString()
  @IsOptional()
  name?: string;

  @IsString()
  @IsOptional()
  issuingOrganization?: string;

  @Type(() => Date)
  @IsDate()
  @IsOptional()
  issueDate?: Date;

  @Type(() => Date)
  @IsDate()
  @IsOptional()
  expiryDate?: Date;

  @IsEnum(CertificationLevel)
  @IsOptional()
  level?: CertificationLevel;

  @IsString()
  @IsOptional()
  status?: string;

  @IsString()
  @IsOptional()
  notes?: string;
}
