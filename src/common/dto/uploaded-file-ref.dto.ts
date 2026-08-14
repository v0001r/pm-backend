import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUrl, MinLength } from 'class-validator';

export class UploadedFileRefDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  name: string;

  @ApiProperty({ example: '48 KB' })
  @IsString()
  size: string;

  @ApiProperty()
  @IsUrl({ require_protocol: true })
  url: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  key: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  contentType?: string;
}
