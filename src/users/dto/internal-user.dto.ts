import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsMongoId,
  IsOptional,
  IsString,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { AccountStatus, Gender, InvitationStatus, Role } from '../../common/enums';
import type { SortOrder } from '../../common/interfaces/pagination.interface';
import {
  IsEmployeeIdField,
  IsInternalUserNameField,
  IsMobileField,
  IsOptionalAddressField,
  IsOptionalDateField,
  IsOptionalGenderField,
  IsOptionalMongoIdField,
  IsValidEmailField,
} from '../../common/validators/field-validators';

export class CreateInternalUserDto {
  @ApiProperty()
  @IsInternalUserNameField({ field: 'First name' })
  firstName: string;

  @ApiProperty()
  @IsInternalUserNameField({ field: 'Last name' })
  lastName: string;

  @ApiProperty()
  @IsValidEmailField()
  email: string;

  @ApiProperty()
  @IsMobileField()
  phone: string;

  @ApiPropertyOptional()
  @IsOptionalAddressField()
  address?: string;

  @ApiPropertyOptional({ enum: Gender })
  @IsOptionalGenderField()
  gender?: Gender;

  @ApiPropertyOptional({ example: 'EMP-001' })
  @IsEmployeeIdField({ optional: true })
  employeeId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  departmentId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  designationId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  teamId?: string;

  @ApiPropertyOptional()
  @IsOptionalMongoIdField()
  reportingManagerId?: string;

  @ApiPropertyOptional()
  @IsOptionalDateField()
  dateOfJoining?: string;

  @ApiProperty({ enum: Role })
  @IsEnum(Role)
  role: Role;

  @ApiPropertyOptional({ enum: AccountStatus })
  @IsOptional()
  @IsEnum(AccountStatus)
  status?: AccountStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(8)
  temporaryPassword?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  sendInvitation?: boolean;
}

export class UpdateInternalUserDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsInternalUserNameField({ optional: true, field: 'First name' })
  firstName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInternalUserNameField({ optional: true, field: 'Last name' })
  lastName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsValidEmailField({ optional: true })
  email?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMobileField({ optional: true })
  phone?: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptionalAddressField({ nullable: true })
  address?: string | null;

  @ApiPropertyOptional({ enum: Gender, nullable: true })
  @IsOptionalGenderField({ nullable: true })
  gender?: Gender | null;

  @ApiPropertyOptional({ nullable: true })
  @Transform(({ value }) => (value === '' ? null : value))
  @IsEmployeeIdField({ optional: true })
  employeeId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  departmentId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  designationId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  teamId?: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptionalMongoIdField({ nullable: true })
  reportingManagerId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptionalDateField({ nullable: true })
  dateOfJoining?: string | null;

  @ApiPropertyOptional({ enum: Role })
  @IsOptional()
  @IsEnum(Role)
  role?: Role;

  @ApiPropertyOptional({ enum: AccountStatus })
  @IsOptional()
  @IsEnum(AccountStatus)
  status?: AccountStatus;
}

export class UpdateUserStatusDto {
  @ApiProperty({ enum: AccountStatus })
  @IsEnum(AccountStatus)
  status: AccountStatus;
}

export class UpdateUserLoginDto {
  @ApiProperty()
  @IsBoolean()
  loginEnabled: boolean;
}

export class UpdateOwnProfileDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsMobileField({ optional: true })
  phone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  address?: string;
}

export class QueryUsersDto {
  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  page?: number;

  @ApiPropertyOptional({ default: 10 })
  @IsOptional()
  @Type(() => Number)
  limit?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  departmentId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  teamId?: string;

  @ApiPropertyOptional({ enum: Role })
  @IsOptional()
  @IsEnum(Role)
  role?: Role;

  @ApiPropertyOptional({ enum: AccountStatus })
  @IsOptional()
  @IsEnum(AccountStatus)
  status?: AccountStatus;

  @ApiPropertyOptional({ enum: InvitationStatus })
  @IsOptional()
  @IsEnum(InvitationStatus)
  invitationStatus?: InvitationStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  dateOfJoiningFrom?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  dateOfJoiningTo?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  sortBy?: string;

  @ApiPropertyOptional({ enum: ['asc', 'desc'] })
  @IsOptional()
  @IsString()
  sortOrder?: SortOrder;
}

export class QueryUserProjectsDto {
  @IsOptional()
  @Type(() => Number)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  limit?: number;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsString()
  status?: string;
}
