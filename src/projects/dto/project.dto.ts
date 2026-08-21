import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsMongoId,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { ProjectStatus } from '../../common/enums';
import { IsProjectNameField } from '../../common/validators/field-validators';

export class CreateProjectDto {
  @ApiProperty({ example: 'Website Redesign' })
  @IsProjectNameField()
  name: string;

  @ApiProperty({ description: 'MongoDB customer ID' })
  @IsMongoId()
  customerId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ example: '2026-01-15' })
  @IsDateString()
  startDate: string;

  @ApiPropertyOptional({ example: '2026-06-30' })
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiProperty({ example: 200 })
  @IsInt()
  @Min(0.01)
  maxHours: number;

  @ApiPropertyOptional({ example: 'High Priority' })
  @IsOptional()
  @IsString()
  label?: string;

  @ApiProperty({ enum: ProjectStatus })
  @IsEnum(ProjectStatus)
  status: ProjectStatus;
}

export class UpdateProjectDto {
  @IsProjectNameField({ optional: true })
  name?: string;

  @IsOptional()
  @IsMongoId()
  customerId?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string | null;

  @IsOptional()
  @IsInt()
  @Min(0.01)
  maxHours?: number;

  @IsOptional()
  @IsString()
  label?: string;

  @IsOptional()
  @IsEnum(ProjectStatus)
  status?: ProjectStatus;
}
