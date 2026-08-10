import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { AccountStatus } from '../../common/enums';

export class PrimaryContactDto {
  @ApiProperty({ example: 'Brooklyn Zoe' })
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  name: string;

  @ApiPropertyOptional({ example: 'IT Manager' })
  @IsOptional()
  @IsString()
  jobTitle?: string;

  @ApiProperty({ example: 'client@acme.com' })
  @IsEmail()
  email: string;

  @ApiPropertyOptional({ example: '+1 212 771 0192' })
  @IsOptional()
  @IsString()
  mobile?: string;
}

export class CreateCustomerDto {
  @ApiProperty({ example: 'Acme Industries' })
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  companyName: string;

  @ApiPropertyOptional({ example: 'contact@acme.com' })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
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
  @MinLength(2)
  companyName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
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
