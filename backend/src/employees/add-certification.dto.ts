
import { Type } from 'class-transformer';
import {
  IsString,
  IsOptional,
  IsDate,
  IsEnum,
  IsNotEmpty,
} from 'class-validator';
import { CertificationLevel } from '@prisma/client';

export class AddCertificationDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsOptional()
  issuingOrganization?: string;

  @Type(() => Date)
  @IsDate()
  @IsNotEmpty()
  issueDate: Date;

  @Type(() => Date)
  @IsDate()
  @IsNotEmpty()
  expiryDate: Date;

  @IsEnum(CertificationLevel)
  @IsOptional()
  level: CertificationLevel = CertificationLevel.INTERNAL;

  @IsString()
  @IsOptional()
  status?: string = 'ACTIVE';

  @IsString()
  @IsOptional()
  notes?: string;
}
