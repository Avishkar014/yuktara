import { Controller, Get } from '@nestjs/common'
import { Public } from '../auth/public.decorator';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { HealthResponseDto } from './health-response.dto';

@ApiTags('Health')
@Controller()
export class HealthController {
  @Public()
  @Get('/health')
  @ApiOperation({ summary: 'Health probe (public, no authentication)' })
  @ApiResponse({
    status: 200,
    description: 'Service is up.',
    type: HealthResponseDto,
  })
  getHealth(): object {
    return {
      status: 'ok',
      service: 'yuktara-api',
    }
  }
}
