import { IsString, IsOptional, IsDate, Min, Max, IsPositive, IsNotEmpty } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateAllocationDto {
  @ApiProperty({ example: 'b2f1...', description: 'Employee UUID to allocate' })
  @IsString()
  @IsNotEmpty()
  employeeId: string;

  @ApiProperty({ example: 'a1b2...', description: 'Project UUID (validated against the request)' })
  @IsString()
  @IsNotEmpty()
  // Validated against the resource request's project; Allocation does not
  // persist projectId directly.
  projectId: string;

  @ApiProperty({ example: 'c3d4...', description: 'Resource request UUID' })
  @IsString()
  @IsNotEmpty()
  resourceRequestId: string;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-12-10T00:00:00.000Z' })
  @Type(() => Date)
  @IsDate()
  startDate: Date;

  @ApiProperty({ type: String, format: 'date-time', example: '2027-01-10T00:00:00.000Z' })
  @Type(() => Date)
  @IsDate()
  endDate: Date;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 100, description: 'Allocation percentage' })
  @IsPositive()
  @Min(1)
  @Max(100)
  @IsOptional()
  allocationPercentage?: number = 100;

  @ApiPropertyOptional({ description: 'Free-text notes' })
  @IsString()
  @IsOptional()
  notes?: string;
}
