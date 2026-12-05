import { IsEmail, IsString, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class LoginDto {
  @ApiProperty({ example: 'pm@yuktara.example', description: 'Account email' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: '********', description: 'Password (min 8 characters)', minLength: 8 })
  @IsString()
  @MinLength(8)
  password: string;
}
