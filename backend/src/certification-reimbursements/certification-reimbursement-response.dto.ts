import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CertificationReimbursementStatus } from '@prisma/client';

export class CertificationReimbursementEmployeeDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  employeeNumber: string;

  @ApiProperty()
  firstName: string;

  @ApiProperty()
  lastName: string;

  @ApiProperty()
  email: string;
}

export class CertificationReimbursementReviewerDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  displayName: string;

  @ApiProperty()
  email: string;
}

export class CertificationReimbursementResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid' })
  employeeId: string;

  @ApiProperty()
  certificationName: string;

  @ApiProperty()
  certificationProvider: string;

  @ApiProperty({ format: 'date-time' })
  certificationDate: string;

  @ApiProperty({ example: 1250.5 })
  requestedAmount: number;

  @ApiProperty({ example: 'INR' })
  currency: string;

  @ApiProperty()
  justification: string;

  @ApiProperty({
    enum: CertificationReimbursementStatus,
    enumName: 'CertificationReimbursementStatus',
  })
  status: CertificationReimbursementStatus;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  reviewerId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  reviewRemarks?: string | null;

  @ApiPropertyOptional({ format: 'date-time', nullable: true })
  submittedDate?: string | null;

  @ApiPropertyOptional({ format: 'date-time', nullable: true })
  reviewedDate?: string | null;

  @ApiProperty({ format: 'date-time' })
  createdAt: string;

  @ApiProperty({ format: 'date-time' })
  updatedAt: string;

  @ApiProperty({ type: CertificationReimbursementEmployeeDto })
  employee: CertificationReimbursementEmployeeDto;

  @ApiPropertyOptional({
    type: CertificationReimbursementReviewerDto,
    nullable: true,
  })
  reviewer?: CertificationReimbursementReviewerDto | null;
}

export class CertificationReimbursementListResponseDto {
  @ApiProperty({ type: [CertificationReimbursementResponseDto] })
  data: CertificationReimbursementResponseDto[];

  @ApiProperty()
  page: number;

  @ApiProperty()
  limit: number;

  @ApiProperty()
  total: number;

  @ApiProperty()
  totalPages: number;
}
