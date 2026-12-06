import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthenticatedUser } from '../auth/auth.types';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { ApiErrorResponses, ApiUuidParam } from '../swagger/api-docs.helpers';
import { BEARER_AUTH_SCHEME } from '../swagger/openapi.config';
import {
  MAX_DOCUMENT_BYTES,
  UploadedDocumentFile,
} from './employee-document-file';
import { EmployeeDocumentResponseDto } from './employee-document-response.dto';
import { EmployeeDocumentService } from './employee-document.service';

const documentUpload = FileInterceptor('file', {
  limits: { fileSize: MAX_DOCUMENT_BYTES, files: 1 },
  fileFilter: (
    _request: unknown,
    file: { originalname?: string },
    callback: (error: Error | null, acceptFile: boolean) => void,
  ) => {
    if (!/\.(pdf|docx)$/i.test(file.originalname ?? '')) {
      callback(
        new BadRequestException('Upload a .pdf or .docx resume file.'),
        false,
      );
      return;
    }
    callback(null, true);
  },
});

interface DownloadResponse {
  setHeader(name: string, value: string): void;
  send(content: Buffer): void;
}

@ApiTags('Employee Documents')
@ApiBearerAuth(BEARER_AUTH_SCHEME)
@Controller('employees')
export class EmployeeDocumentController {
  constructor(private readonly service: EmployeeDocumentService) {}

  @RequirePermissions('employees.update.own')
  @Post('me/documents')
  @UseInterceptors(documentUpload)
  @ApiOperation({ summary: 'Upload the caller\'s resume' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiResponse({ status: 201, type: EmployeeDocumentResponseDto })
  @ApiErrorResponses([400, 401, 403, 404, 409])
  uploadOwn(
    @UploadedFile() file: UploadedDocumentFile | undefined,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.upload(user.employeeId!, file, user);
  }

  @RequirePermissions('employees.read.own', 'employees.update.own')
  @Get('me/documents')
  @ApiOperation({ summary: 'List the caller\'s employee documents' })
  @ApiResponse({ status: 200, type: [EmployeeDocumentResponseDto] })
  @ApiErrorResponses([401, 403, 404])
  listOwn(@CurrentUser() user: AuthenticatedUser) {
    return this.service.list(user.employeeId!, user);
  }

  @RequirePermissions('employees.read.own', 'employees.update.own')
  @Get('me/documents/:documentId/download')
  @ApiOperation({ summary: 'Download the caller\'s employee document' })
  @ApiUuidParam('documentId', 'Employee document UUID')
  @ApiResponse({
    status: 200,
    description: 'Private document download.',
    content: {
      'application/pdf': { schema: { type: 'string', format: 'binary' } },
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': {
        schema: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiErrorResponses([401, 403, 404])
  async downloadOwn(
    @Param('documentId') documentId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Res() response: DownloadResponse,
  ) {
    const result = await this.service.download(
      user.employeeId!,
      documentId,
      user,
    );
    this.sendDownload(response, result.document, result.content);
  }

  @RequirePermissions('employees.update.own')
  @Put('me/documents/:documentId')
  @UseInterceptors(documentUpload)
  @ApiOperation({ summary: 'Replace the caller\'s resume' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiResponse({ status: 200, type: EmployeeDocumentResponseDto })
  @ApiErrorResponses([400, 401, 403, 404])
  async replaceOwn(
    @Param('documentId') documentId: string,
    @UploadedFile() file: UploadedDocumentFile | undefined,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.replace(user.employeeId!, documentId, file, user);
  }

  @RequirePermissions('employees.update.own')
  @Delete('me/documents/:documentId')
  @ApiOperation({ summary: 'Delete the caller\'s resume' })
  @ApiUuidParam('documentId', 'Employee document UUID')
  @ApiResponse({ status: 200, type: Object })
  @ApiErrorResponses([401, 403, 404])
  removeOwn(
    @Param('documentId') documentId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.remove(user.employeeId!, documentId, user);
  }

  @RequirePermissions('employees.manage')
  @Post(':employeeId/documents')
  @UseInterceptors(documentUpload)
  @ApiOperation({ summary: 'Upload a resume for an employee' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiResponse({ status: 201, type: EmployeeDocumentResponseDto })
  @ApiErrorResponses([400, 401, 403, 404, 409])
  uploadForEmployee(
    @Param('employeeId') employeeId: string,
    @UploadedFile() file: UploadedDocumentFile | undefined,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.upload(employeeId, file, user);
  }

  @RequirePermissions('employees.read.all')
  @Get(':employeeId/documents')
  @ApiOperation({ summary: 'List an employee\'s documents' })
  @ApiUuidParam('employeeId', 'Employee UUID')
  @ApiResponse({ status: 200, type: [EmployeeDocumentResponseDto] })
  @ApiErrorResponses([401, 403, 404])
  listForEmployee(
    @Param('employeeId') employeeId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.list(employeeId, user);
  }

  @RequirePermissions('employees.read.all')
  @Get(':employeeId/documents/:documentId/download')
  @ApiOperation({ summary: 'Download an employee document' })
  @ApiUuidParam('employeeId', 'Employee UUID')
  @ApiUuidParam('documentId', 'Employee document UUID')
  @ApiResponse({
    status: 200,
    description: 'Private document download.',
    content: {
      'application/pdf': { schema: { type: 'string', format: 'binary' } },
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': {
        schema: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiErrorResponses([401, 403, 404])
  async downloadForEmployee(
    @Param('employeeId') employeeId: string,
    @Param('documentId') documentId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Res() response: DownloadResponse,
  ) {
    const result = await this.service.download(employeeId, documentId, user);
    this.sendDownload(response, result.document, result.content);
  }

  @RequirePermissions('employees.manage')
  @Put(':employeeId/documents/:documentId')
  @UseInterceptors(documentUpload)
  @ApiOperation({ summary: 'Replace an employee resume' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiResponse({ status: 200, type: EmployeeDocumentResponseDto })
  @ApiErrorResponses([400, 401, 403, 404])
  async replaceForEmployee(
    @Param('employeeId') employeeId: string,
    @Param('documentId') documentId: string,
    @UploadedFile() file: UploadedDocumentFile | undefined,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.replace(employeeId, documentId, file, user);
  }

  @RequirePermissions('employees.manage')
  @Delete(':employeeId/documents/:documentId')
  @ApiOperation({ summary: 'Delete an employee resume' })
  @ApiUuidParam('employeeId', 'Employee UUID')
  @ApiUuidParam('documentId', 'Employee document UUID')
  @ApiResponse({ status: 200, type: Object })
  @ApiErrorResponses([401, 403, 404])
  removeForEmployee(
    @Param('employeeId') employeeId: string,
    @Param('documentId') documentId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.remove(employeeId, documentId, user);
  }

  private sendDownload(
    response: DownloadResponse,
    document: { originalFilename: string; mimeType: string },
    content: Buffer,
  ) {
    const safeFilename = document.originalFilename
      .replace(/[^\x20-\x7e]/g, '_')
      .replace(/["\\]/g, '_')
      .replace(/[\r\n]/g, '_');
    const encodedFilename = encodeURIComponent(document.originalFilename).replace(
      /['()*]/g,
      (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
    );
    response.setHeader('Content-Type', document.mimeType);
    response.setHeader(
      'Content-Disposition',
      `attachment; filename="${safeFilename}"; filename*=UTF-8''${encodedFilename}`,
    );
    response.send(content);
  }
}
