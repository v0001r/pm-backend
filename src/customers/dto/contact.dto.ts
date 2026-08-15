import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsOptional } from 'class-validator';
import { AccountStatus } from '../../common/enums';
import {
  IsCustomerEmailField,
  IsInternationalPhoneField,
  IsPersonNameField,
  IsTitleField,
} from '../../common/validators/field-validators';

export class CreateContactDto {
  @ApiProperty()
  @IsPersonNameField()
  name: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsTitleField({ optional: true })
  jobTitle?: string;

  @ApiProperty()
  @IsCustomerEmailField()
  email: string;

  @ApiPropertyOptional()
  @IsInternationalPhoneField({ optional: true })
  mobile?: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isPrimary?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  portalAccess?: boolean;
}

export class UpdateContactDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsPersonNameField({ optional: true })
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsTitleField({ optional: true })
  jobTitle?: string;

  @ApiPropertyOptional()
  @IsCustomerEmailField({ optional: true })
  email?: string;

  @ApiPropertyOptional()
  @IsInternationalPhoneField({ optional: true })
  mobile?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  portalAccess?: boolean;
}

export class UpdateContactStatusDto {
  @ApiProperty({ enum: AccountStatus })
  @IsEnum(AccountStatus)
  status: AccountStatus;
}
