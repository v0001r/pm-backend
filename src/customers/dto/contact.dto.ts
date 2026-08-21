import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsOptional } from 'class-validator';
import { AccountStatus } from '../../common/enums';
import {
  IsContactMobileField,
  IsCustomerContactNameField,
  IsCustomerEmailField,
  IsTitleField,
} from '../../common/validators/field-validators';

export class CreateContactDto {
  @ApiProperty()
  @IsCustomerContactNameField()
  name: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsTitleField({ optional: true })
  jobTitle?: string;

  @ApiProperty()
  @IsCustomerEmailField()
  email: string;

  @ApiPropertyOptional()
  @IsContactMobileField({ optional: true })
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
  @IsCustomerContactNameField({ optional: true })
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsTitleField({ optional: true })
  jobTitle?: string;

  @ApiPropertyOptional()
  @IsCustomerEmailField({ optional: true })
  email?: string;

  @ApiPropertyOptional()
  @IsContactMobileField({ optional: true })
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
