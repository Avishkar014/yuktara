import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthenticatedUser } from '../auth/auth.types';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { ApiErrorResponses, ApiUuidParam } from '../swagger/api-docs.helpers';
import { BEARER_AUTH_SCHEME } from '../swagger/openapi.config';
import {
  CreateCertificationReimbursementDto,
  UpdateCertificationReimbursementDto,
} from './create-certification-reimbursement.dto';
import {
  ApproveCertificationReimbursementDto,
  RejectCertificationReimbursementDto,
} from './review-certification-reimbursement.dto';
import { CertificationReimbursementListQueryDto } from './certification-reimbursement-list-query.dto';
import {
  CertificationReimbursementListResponseDto,
  CertificationReimbursementResponseDto,
} from './certification-reimbursement-response.dto';
import { CertificationReimbursementService } from './certification-reimbursement.service';

@ApiTags('Certification Reimbursements')
@ApiBearerAuth(BEARER_AUTH_SCHEME)
@Controller('certification-reimbursements')
export class CertificationReimbursementController {
  constructor(
    private readonly service: CertificationReimbursementService,
  ) {}

  @RequirePermissions('reimbursements.create')
  @Post()
  @ApiOperation({ summary: 'Create a draft certification reimbursement request' })
  @ApiBody({ type: CreateCertificationReimbursementDto })
  @ApiResponse({
    status: 201,
    type: CertificationReimbursementResponseDto,
  })
  @ApiErrorResponses([400, 401, 403, 404])
  create(
    @Body() body: CreateCertificationReimbursementDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.create(body, user);
  }

  @RequirePermissions('reimbursements.create')
  @Get('my')
  @ApiOperation({ summary: "List the caller's own reimbursement requests" })
  @ApiResponse({
    status: 200,
    type: CertificationReimbursementListResponseDto,
  })
  @ApiErrorResponses([401, 403])
  listOwn(
    @Query() query: CertificationReimbursementListQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.listOwn(user, query);
  }

  @RequirePermissions('reimbursements.review')
  @Get()
  @ApiOperation({
    summary: 'List reimbursement requests for Learning & Development review',
  })
  @ApiResponse({
    status: 200,
    type: CertificationReimbursementListResponseDto,
  })
  @ApiErrorResponses([401, 403])
  listForReview(
    @Query() query: CertificationReimbursementListQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.listForReview(user, query);
  }

  @RequirePermissions('reimbursements.read')
  @Get(':id')
  @ApiOperation({ summary: 'Get a certification reimbursement request' })
  @ApiUuidParam('id', 'Certification reimbursement UUID')
  @ApiResponse({
    status: 200,
    type: CertificationReimbursementResponseDto,
  })
  @ApiErrorResponses([401, 403, 404])
  get(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.get(id, user);
  }

  @RequirePermissions('reimbursements.create')
  @Put(':id')
  @ApiOperation({ summary: 'Update an owned draft reimbursement request' })
  @ApiUuidParam('id', 'Certification reimbursement UUID')
  @ApiBody({ type: UpdateCertificationReimbursementDto })
  @ApiResponse({
    status: 200,
    type: CertificationReimbursementResponseDto,
  })
  @ApiErrorResponses([400, 401, 403, 404, 409])
  update(
    @Param('id') id: string,
    @Body() body: UpdateCertificationReimbursementDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.updateDraft(id, body, user);
  }

  @RequirePermissions('reimbursements.create')
  @Post(':id/submit')
  @ApiOperation({ summary: 'Submit an owned draft reimbursement request' })
  @ApiUuidParam('id', 'Certification reimbursement UUID')
  @ApiResponse({
    status: 200,
    type: CertificationReimbursementResponseDto,
  })
  @ApiErrorResponses([401, 403, 404, 409])
  submit(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.submit(id, user);
  }

  @RequirePermissions('reimbursements.create')
  @Post(':id/cancel')
  @ApiOperation({ summary: 'Cancel an eligible owned reimbursement request' })
  @ApiUuidParam('id', 'Certification reimbursement UUID')
  @ApiResponse({
    status: 200,
    type: CertificationReimbursementResponseDto,
  })
  @ApiErrorResponses([401, 403, 404, 409])
  cancel(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.cancel(id, user);
  }

  @RequirePermissions('reimbursements.review')
  @Post(':id/approve')
  @ApiOperation({
    summary: 'Approve a submitted reimbursement request (Learning & Development only)',
  })
  @ApiUuidParam('id', 'Certification reimbursement UUID')
  @ApiBody({ type: ApproveCertificationReimbursementDto })
  @ApiResponse({
    status: 200,
    type: CertificationReimbursementResponseDto,
  })
  @ApiErrorResponses([400, 401, 403, 404, 409])
  approve(
    @Param('id') id: string,
    @Body() body: ApproveCertificationReimbursementDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.approve(id, body, user);
  }

  @RequirePermissions('reimbursements.review')
  @Post(':id/reject')
  @ApiOperation({
    summary: 'Reject a submitted reimbursement request (Learning & Development only)',
  })
  @ApiUuidParam('id', 'Certification reimbursement UUID')
  @ApiBody({ type: RejectCertificationReimbursementDto })
  @ApiResponse({
    status: 200,
    type: CertificationReimbursementResponseDto,
  })
  @ApiErrorResponses([400, 401, 403, 404, 409])
  reject(
    @Param('id') id: string,
    @Body() body: RejectCertificationReimbursementDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.reject(id, body, user);
  }

  @RequirePermissions('reimbursements.mark-paid')
  @Post(':id/mark-paid')
  @ApiOperation({
    summary: 'Mark an approved reimbursement request as paid (Learning & Development only)',
  })
  @ApiUuidParam('id', 'Certification reimbursement UUID')
  @ApiResponse({
    status: 200,
    type: CertificationReimbursementResponseDto,
  })
  @ApiErrorResponses([401, 403, 404, 409])
  markPaid(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.markPaid(id, user);
  }
}
