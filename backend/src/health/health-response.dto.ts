import { ApiProperty } from '@nestjs/swagger';

/** Response returned by the public health probe. */
export class HealthResponseDto {
  @ApiProperty({ example: 'ok', description: 'Service health state' })
  status: string;

  @ApiProperty({ example: 'yuktara-api', description: 'Service identifier' })
  service: string;
}
