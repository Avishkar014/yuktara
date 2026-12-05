import { IsArray, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class AssignRolesDto {
  @ApiProperty({ type: [String], description: 'Role UUIDs to assign to the user' })
  @IsArray()
  @IsString({ each: true })
  roleIds: string[];
}
