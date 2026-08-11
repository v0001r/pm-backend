import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString, IsUrl, MinLength, ValidateIf } from 'class-validator';

export class UpdateCompanySettingsDto {
  @ApiProperty({ example: 'Miraki Technologies' })
  @IsString()
  @MinLength(1)
  companyName: string;

  @ApiPropertyOptional({ example: 'support@miraki.io' })
  @IsOptional()
  @ValidateIf((_, value) => value !== '')
  @IsEmail()
  supportEmail?: string;

  @ApiPropertyOptional({ example: '+1 800 555 0110' })
  @IsOptional()
  @IsString()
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
