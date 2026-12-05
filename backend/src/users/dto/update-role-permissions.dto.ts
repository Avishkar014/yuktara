import { IsArray, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateRolePermissionsDto {
  @ApiProperty({ type: [String], description: 'Permission IDs to set on the role (replaces the set)' })
  @IsArray()
  @IsString({ each: true })
  permissionIds: string[];
}
