import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ResourceRequestShortlistService } from './resource-request-shortlist.service';
import {
  AddShortlistCandidateDto,
  UpdateShortlistNotesDto,
} from './shortlist.dto';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthenticatedUser } from '../auth/auth.types';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ApiErrorResponses, ApiUuidParam } from '../swagger/api-docs.helpers';
import { BEARER_AUTH_SCHEME } from '../swagger/openapi.config';
import {
  ShortlistEntryResponseDto,
  ShortlistRemovalResponseDto,
} from './shortlist-response.dto';

@ApiTags('Shortlists')
@ApiBearerAuth(BEARER_AUTH_SCHEME)
@Controller('resource-requests')
export class ResourceRequestShortlistController {
  constructor(
    private readonly shortlistService: ResourceRequestShortlistService,
  ) {}

  @RequirePermissions('allocations.manage', 'allocations.initiate')
  @Get(':id/shortlist')
  @ApiOperation({ summary: 'List the persisted shortlist for a resource request' })
  @ApiUuidParam('id', 'Resource request UUID')
  @ApiResponse({
    status: 200,
    description: 'Shortlisted candidates with notes.',
    type: [ShortlistEntryResponseDto],
  })
  @ApiErrorResponses()
  async listShortlist(@Param('id') id: string) {
    return this.shortlistService.listShortlist(id);
  }

  @RequirePermissions('allocations.manage', 'allocations.initiate')
  @Post(':id/shortlist')
  @ApiOperation({ summary: 'Add a candidate to the request shortlist (persisted)' })
  @ApiUuidParam('id', 'Resource request UUID')
  @ApiBody({ type: AddShortlistCandidateDto })
  @ApiResponse({
    status: 201,
    description: 'The added shortlist entry.',
    type: ShortlistEntryResponseDto,
  })
  @ApiErrorResponses([400, 401, 403, 404, 409])
  async addCandidate(
    @Param('id') id: string,
    @Body() dto: AddShortlistCandidateDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.shortlistService.addCandidate(id, dto, user.id);
  }

  @RequirePermissions('allocations.manage', 'allocations.initiate')
  @Patch(':id/shortlist/:employeeId')
  @ApiOperation({ summary: 'Update shortlist entry notes' })
  @ApiUuidParam('id', 'Resource request UUID')
  @ApiUuidParam('employeeId', 'Employee UUID')
  @ApiBody({ type: UpdateShortlistNotesDto })
  @ApiResponse({
    status: 200,
    description: 'The updated shortlist entry.',
    type: ShortlistEntryResponseDto,
  })
  @ApiErrorResponses()
  async updateNotes(
    @Param('id') id: string,
    @Param('employeeId') employeeId: string,
    @Body() dto: UpdateShortlistNotesDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.shortlistService.updateNotes(id, employeeId, dto, user.id);
  }

  @RequirePermissions('allocations.manage', 'allocations.initiate')
  @Delete(':id/shortlist/:employeeId')
  @ApiOperation({ summary: 'Remove a candidate from the shortlist' })
  @ApiUuidParam('id', 'Resource request UUID')
  @ApiUuidParam('employeeId', 'Employee UUID')
  @ApiResponse({
    status: 200,
    description: 'Removal result.',
    type: ShortlistRemovalResponseDto,
  })
  @ApiErrorResponses()
  async removeCandidate(
    @Param('id') id: string,
    @Param('employeeId') employeeId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.shortlistService.removeCandidate(id, employeeId, user.id);
  }
}
