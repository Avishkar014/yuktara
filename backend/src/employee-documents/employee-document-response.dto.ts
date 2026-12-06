import { ApiProperty } from '@nestjs/swagger';
import { EmployeeDocumentType } from '@prisma/client';

export class EmployeeDocumentResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid' })
  employeeId: string;

  @ApiProperty({ example: 'Ada_Lovelace_Resume.pdf' })
  originalFilename: string;

  @ApiProperty({ example: 'application/pdf' })
  mimeType: string;

  @ApiProperty({ example: 245760 })
  fileSize: number;

  @ApiProperty({
    enum: EmployeeDocumentType,
    enumName: 'EmployeeDocumentType',
  })
  documentType: EmployeeDocumentType;

  @ApiProperty({ format: 'date-time' })
  uploadedAt: string;
}
