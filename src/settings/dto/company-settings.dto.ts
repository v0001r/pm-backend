import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUrl, MinLength, ValidateIf } from 'class-validator';
import { IsMobileField, IsValidEmailField } from '../../common/validators/field-validators';

export class UpdateCompanySettingsDto {
  @ApiProperty({ example: 'Miraki Technologies' })
  @IsString()
  @MinLength(1)
  companyName: string;

  @ApiPropertyOptional({ example: 'support@miraki.io' })
  @IsOptional()
  @ValidateIf((_, value) => value !== '')
  @IsValidEmailField({ optional: true })
  supportEmail?: string;

  @ApiPropertyOptional({ example: '9876543210' })
  @IsOptional()
  @IsMobileField({ optional: true })
  contactNumber?: string;

  @ApiPropertyOptional({ example: 'https://miraki.io' })
  @IsOptional()
  @ValidateIf((_, value) => value !== '')
  @IsUrl({ require_protocol: true })
  website?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional({ example: 'America/Los_Angeles' })
  @IsOptional()
  @IsString()
  timezone?: string;

  @ApiPropertyOptional({ example: 'MM/DD/YYYY' })
  @IsOptional()
  @IsString()
  dateFormat?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  logoUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  faviconUrl?: string;
}
