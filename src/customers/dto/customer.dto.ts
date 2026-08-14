import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { AccountStatus } from '../../common/enums';
import {
  IsMobileField,
  IsPersonNameField,
  IsTitleField,
  IsValidEmailField,
} from '../../common/validators/field-validators';

export class PrimaryContactDto {
  @ApiProperty({ example: 'Brooklyn Zoe' })
  @IsPersonNameField()
  name: string;

  @ApiPropertyOptional({ example: 'IT Manager' })
  @IsOptional()
  @IsTitleField({ optional: true })
  jobTitle?: string;

  @ApiProperty({ example: 'client@acme.com' })
  @IsValidEmailField()
  email: string;

  @ApiProperty({ example: '9876543210' })
  @IsMobileField()
  mobile: string;
}

export class CreateCustomerDto {
  @ApiProperty({ example: 'Acme Industries' })
  @IsString()
  @IsNotEmpty()
  @MinLength(1)
  companyName: string;

  @ApiPropertyOptional({ example: 'contact@acme.com' })
  @IsOptional()
  @IsValidEmailField({ optional: true })
  email?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMobileField({ optional: true })
  phone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  city?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  state?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  postalCode?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  country?: string;

  @ApiPropertyOptional({ example: 'https://acme.example.com' })
  @IsOptional()
  @IsUrl({ require_protocol: true }, { message: 'Website must be a valid URL' })
  website?: string;

  @ApiProperty({ type: PrimaryContactDto })
  @ValidateNested()
  @Type(() => PrimaryContactDto)
  primaryContact: PrimaryContactDto;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  portalEnabled?: boolean;

  @ApiPropertyOptional({ enum: AccountStatus, default: AccountStatus.ACTIVE })
  @IsOptional()
  @IsEnum(AccountStatus)
  status?: AccountStatus;
}

export class UpdateCustomerDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  companyName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsValidEmailField({ optional: true })
  email?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMobileField({ optional: true })
  phone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  city?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  state?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  postalCode?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  country?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUrl({ require_protocol: true }, { message: 'Website must be a valid URL' })
  website?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  portalEnabled?: boolean;
}

export class UpdateCustomerStatusDto {
  @ApiProperty({ enum: AccountStatus })
  @IsEnum(AccountStatus)
  status: AccountStatus;
}
