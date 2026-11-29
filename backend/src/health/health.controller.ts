import { Controller, Get } from '@nestjs/common'

@Controller()
export class HealthController {
  @Get('/health')
  getHealth(): object {
    return {
      status: 'ok',
      service: 'yuktara-api',
    }
  }
}
