import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import {
  DOCUMENT_STORAGE,
  LocalDocumentStorage,
} from './document-storage';
import { EmployeeDocumentController } from './employee-document.controller';
import { EmployeeDocumentService } from './employee-document.service';

@Module({
  imports: [PrismaModule],
  controllers: [EmployeeDocumentController],
  providers: [
    EmployeeDocumentService,
    {
      provide: DOCUMENT_STORAGE,
      useClass: LocalDocumentStorage,
    },
  ],
  exports: [EmployeeDocumentService],
})
export class EmployeeDocumentModule {}
