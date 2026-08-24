import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsMongoId,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { ProjectStatus } from '../../common/enums';
import { ProjectDeadlineFilter } from '../interfaces/project-query.interface';
import type { ProjectSortField } from '../interfaces/project-query.interface';
import type { SortOrder } from '../../common/interfaces/pagination.interface';

const CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/;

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

  @ApiPropertyOptional({ description: 'Inclusive start-date lower bound (YYYY-MM-DD)' })
  @IsOptional()
  @Matches(CALENDAR_DATE, {
    message: 'startDateFrom must be a valid date (YYYY-MM-DD).',
  })
  startDateFrom?: string;

  @ApiPropertyOptional({ description: 'Inclusive start-date upper bound (YYYY-MM-DD)' })
  @IsOptional()
  @Matches(CALENDAR_DATE, {
    message: 'startDateTo must be a valid date (YYYY-MM-DD).',
  })
  startDateTo?: string;

  @ApiPropertyOptional({ description: 'Inclusive end-date lower bound (YYYY-MM-DD)' })
  @IsOptional()
  @Matches(CALENDAR_DATE, {
    message: 'endDateFrom must be a valid date (YYYY-MM-DD).',
  })
  endDateFrom?: string;

  @ApiPropertyOptional({ description: 'Inclusive end-date upper bound (YYYY-MM-DD)' })
  @IsOptional()
  @Matches(CALENDAR_DATE, {
    message: 'endDateTo must be a valid date (YYYY-MM-DD).',
  })
  endDateTo?: string;

  @ApiPropertyOptional({ enum: ['name', 'startDate', 'endDate', 'createdAt'] })
  @IsOptional()
  @IsIn(['name', 'startDate', 'endDate', 'createdAt'])
  sortBy?: ProjectSortField;

  @ApiPropertyOptional({ enum: ['asc', 'desc'] })
  @IsOptional()
  @IsIn(['asc', 'desc'])
  sortOrder?: SortOrder;

  @ApiPropertyOptional({
    description:
      'When true, Admin and Staff see all projects (e.g. ticket creation). Listing stays scoped by default.',
  })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  unscoped?: boolean;
}
