import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNumber, IsOptional, IsString, MinLength } from 'class-validator';
import { AccountStatus, Role } from '../../common/enums';
import {
  IsMobileField,
  IsPersonNameField,
  IsValidEmailField,
} from '../../common/validators/field-validators';

export class CreateUserDto {
  @ApiProperty({ example: 'Jane Doe' })
  @IsPersonNameField()
  name: string;

  @IsOptional()
  @IsPersonNameField({ optional: true, field: 'First name' })
  firstName?: string;

  @IsOptional()
  @IsPersonNameField({ optional: true, field: 'Last name' })
  lastName?: string;

  @ApiProperty({ example: 'jane@company.com' })
  @IsValidEmailField()
  email: string;

  @IsOptional()
  @IsString()
  @MinLength(8)
  password?: string;

  @ApiProperty({ enum: Role, example: Role.STAFF })
  @IsEnum(Role)
  role: Role;

  @IsOptional()
  @IsEnum(AccountStatus)
  status?: AccountStatus;

  @IsOptional()
  @IsMobileField({ optional: true })
  phone?: string;

  @IsOptional()
  @IsString()
  designation?: string;

  @IsOptional()
  @IsString()
  department?: string;

  @IsOptional()
  @IsString()
  company?: string;

  @IsOptional()
  @IsString()
  timeZone?: string;

  @IsOptional()
  @IsNumber()
  avatarHue?: number;

  @IsOptional()
  @IsString()
  profileImage?: string;
}

export class UpdateUserDto {
  @IsOptional()
  @IsPersonNameField({ optional: true })
  name?: string;

  @IsOptional()
  @IsPersonNameField({ optional: true, field: 'First name' })
  firstName?: string;

  @IsOptional()
  @IsPersonNameField({ optional: true, field: 'Last name' })
  lastName?: string;

  @IsOptional()
  @IsValidEmailField({ optional: true })
  email?: string;

  @IsOptional()
  @IsEnum(Role)
  role?: Role;

  @IsOptional()
  @IsEnum(AccountStatus)
  status?: AccountStatus;

  @IsOptional()
  @IsMobileField({ optional: true })
  phone?: string;

  @IsOptional()
  @IsString()
  designation?: string;

  @IsOptional()
  @IsString()
  department?: string;

  @IsOptional()
  @IsString()
  company?: string;

  @IsOptional()
  @IsString()
  timeZone?: string;

  @IsOptional()
  @IsNumber()
  avatarHue?: number;

  @IsOptional()
  @IsString()
  profileImage?: string;
}
