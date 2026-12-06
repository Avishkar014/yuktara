import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AutoAllocationCandidateDto {
  @ApiProperty({ format: 'uuid', description: 'Employee selected for allocation' })
  @IsString()
  @IsNotEmpty()
  employeeId: string;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: 100,
    default: 100,
    description: 'Optional manual adjustment to the requested allocation percentage',
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  @IsOptional()
  allocationPercentage?: number;

  @ApiPropertyOptional({ description: 'Optional candidate-specific decision note' })
  @IsString()
  @IsOptional()
  notes?: string;
}

export class ConfirmAutoAllocationDto {
  @ApiProperty({
    type: [AutoAllocationCandidateDto],
    description: 'Explicitly selected eligible candidates',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => AutoAllocationCandidateDto)
  selectedCandidates: AutoAllocationCandidateDto[];

  @ApiPropertyOptional({ description: 'Resource Manager decision note' })
  @IsString()
  @IsOptional()
  notes?: string;
}
