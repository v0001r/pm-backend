import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsOptional } from 'class-validator';
import { AccountStatus } from '../../common/enums';
import {
  IsMobileField,
  IsPersonNameField,
  IsTitleField,
  IsValidEmailField,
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
  @IsValidEmailField()
  email: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMobileField({ optional: true })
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
  @IsOptional()
  @IsValidEmailField({ optional: true })
  email?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMobileField({ optional: true })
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
