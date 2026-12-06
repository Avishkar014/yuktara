import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class ApproveCertificationReimbursementDto {
  @ApiPropertyOptional({ maxLength: 1000 })
  @IsOptional()
  @IsString()
  @Transform(trim)
  @MaxLength(1000)
  reviewRemarks?: string;
}

export class RejectCertificationReimbursementDto {
  @ApiPropertyOptional({ minLength: 10, maxLength: 1000 })
  @IsString()
  @Transform(trim)
  @MinLength(10)
  @MaxLength(1000)
  reviewRemarks: string;
}
