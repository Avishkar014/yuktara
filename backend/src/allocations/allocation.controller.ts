import { Controller, Get, Post, Put, Delete, Patch, Body, Param, Query, UsePipes, ValidationPipe } from '@nestjs/common';
import { AllocationService } from './allocation.service';
import { CreateAllocationDto } from './create-allocation.dto';
import { UpdateAllocationDto } from './update-allocation.dto';
import { StatusUpdateDto } from './status-update.dto';
import { AllocationQueryDto } from './allocation-query.dto';

@Controller('allocations')
export class AllocationController {
  constructor(private readonly allocationService: AllocationService) {}

  @Get()
  async listAllocations(@Query() query: AllocationQueryDto) {
    return this.allocationService.listAllocations(query);
  }

  @Get(':id')
  async getAllocation(@Param('id') id: string) {
    return this.allocationService.getAllocation(id);
  }

  @Post()
  async createAllocation(
    @Body() dto: CreateAllocationDto,
    @Body('actorId') actorId: string,
  ) {
    return this.allocationService.createAllocation(dto, actorId);
  }

  @Put(':id')
  async updateAllocation(
    @Param('id') id: string,
    @Body() dto: UpdateAllocationDto,
    @Body('actorId') actorId: string,
  ) {
    return this.allocationService.updateAllocation(id, dto, actorId);
  }

  @Patch(':id/status')
  async updateAllocationStatus(
    @Param('id') id: string,
    @Body() dto: StatusUpdateDto,
    @Body('actorId') actorId: string,
  ) {
    return this.allocationService.updateAllocationStatus(id, dto, actorId);
  }

  @Delete(':id')
  async cancelAllocation(@Param('id') id: string, @Body('actorId') actorId: string) {
    return this.allocationService.cancelAllocation(id, actorId);
  }
}