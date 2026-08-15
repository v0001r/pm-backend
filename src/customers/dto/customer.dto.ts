import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsOptional, IsString, ValidateNested } from 'class-validator';
import { AccountStatus } from '../../common/enums';
import {
  IsCompanyNameField,
  IsCustomerEmailField,
  IsInternationalPhoneField,
  IsPersonNameField,
  IsTitleField,
  IsWebsiteField,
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
  @IsCustomerEmailField()
  email: string;

  @ApiPropertyOptional({ example: '+14155552671' })
  @IsOptional()
  @IsInternationalPhoneField({ optional: true })
  mobile?: string;
}

export class CreateCustomerDto {
  @ApiProperty({ example: 'Acme Industries' })
  @IsCompanyNameField()
  companyName: string;

  @ApiPropertyOptional({ example: 'contact@acme.com' })
  @IsCustomerEmailField({ optional: true })
  email?: string;

  @ApiPropertyOptional({ example: '+14155552671' })
  @IsInternationalPhoneField({ optional: true })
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
  @IsWebsiteField({ optional: true })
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
  @IsCompanyNameField({ optional: true })
  companyName?: string;

  @ApiPropertyOptional()
  @IsCustomerEmailField({ optional: true })
  email?: string;

  @ApiPropertyOptional()
  @IsInternationalPhoneField({ optional: true })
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
  @IsWebsiteField({ optional: true })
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
