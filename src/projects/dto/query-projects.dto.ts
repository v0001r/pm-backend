import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsMongoId,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { ProjectStatus } from '../../common/enums';
import { ProjectDeadlineFilter } from '../interfaces/project-query.interface';
import type { ProjectSortField } from '../interfaces/project-query.interface';
import type { SortOrder } from '../../common/interfaces/pagination.interface';

export class QueryProjectsDto {
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsString()
  label?: string;

  @IsOptional()
  @IsEnum(ProjectStatus)
  status?: ProjectStatus;

  @IsOptional()
  @IsMongoId()
  customerId?: string;

  @IsOptional()
  @IsEnum(ProjectDeadlineFilter)
  deadline?: ProjectDeadlineFilter;

  @IsOptional()
  @IsDateString()
  endDateFrom?: string;

  @IsOptional()
  @IsDateString()
  endDateTo?: string;

  @IsOptional()
  @IsEnum(['name', 'startDate', 'endDate', 'createdAt'] as const)
  sortBy?: ProjectSortField;

  @IsOptional()
  @IsEnum(['asc', 'desc'] as const)
  sortOrder?: SortOrder;

  @ApiPropertyOptional({
    description: 'When true, Admin and Staff see all projects (e.g. ticket creation). Listing stays scoped by default.',
  })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  unscoped?: boolean;
}
