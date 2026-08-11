import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsDateString, IsEnum, IsMongoId, IsOptional, IsString } from 'class-validator';
import { Priority, TicketStatus } from '../../common/enums';

export enum ReportGranularity {
  DAILY = 'daily',
  WEEKLY = 'weekly',
  MONTHLY = 'monthly',
}

export enum ReportExportSection {
  OVERVIEW = 'overview',
  TICKET_ANALYTICS = 'ticket-analytics',
  SLA = 'sla',
  AGENTS = 'agents',
  WORKLOAD = 'workload',
  CUSTOMERS = 'customers',
  PROJECTS = 'projects',
  CATEGORIES = 'categories',
  REOPENED = 'reopened',
  ESCALATIONS = 'escalations',
}

export class ReportsQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  customerId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  projectId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  assignedTo?: string;

  @ApiPropertyOptional({ description: 'Assignment group / team ID' })
  @IsOptional()
  @IsMongoId()
  assignmentGroupId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEnum(TicketStatus)
  status?: TicketStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEnum(Priority)
  priority?: Priority;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  categoryId?: string;

  @ApiPropertyOptional({ description: 'Filter tickets containing this tag' })
  @IsOptional()
  @IsString()
  tag?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  dateTo?: string;

  @ApiPropertyOptional({ enum: ReportGranularity })
  @IsOptional()
  @IsEnum(ReportGranularity)
  granularity?: ReportGranularity;
}

export class ReportsExportQueryDto extends ReportsQueryDto {
  @ApiPropertyOptional({ enum: ReportExportSection })
  @IsOptional()
  @IsEnum(ReportExportSection)
  section?: ReportExportSection;

  @ApiPropertyOptional({ description: 'Export format (csv only supported)' })
  @IsOptional()
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.toLowerCase() : value))
  format?: string;
}
