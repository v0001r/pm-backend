import { Controller, Get, Header, Query, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { SWAGGER_BEARER_AUTH } from '../config/swagger.config';
import { ReportsExportQueryDto, ReportsQueryDto } from './dto/reports-query.dto';
import { ReportsService } from './reports.service';

@ApiTags('Reports')
@ApiBearerAuth(SWAGGER_BEARER_AUTH)
@Controller('reports')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('overview')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Reports overview KPIs, volume and backlog' })
  getOverview(@Query() query: ReportsQueryDto) {
    return this.reportsService.getOverview(query);
  }

  @Get('ticket-analytics')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Ticket volume analytics' })
  getTicketAnalytics(@Query() query: ReportsQueryDto) {
    return this.reportsService.getTicketAnalytics(query);
  }

  @Get('sla')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'SLA and response analytics' })
  getSla(@Query() query: ReportsQueryDto) {
    return this.reportsService.getSlaReport(query);
  }

  @Get('agents')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Agent performance report' })
  getAgents(@Query() query: ReportsQueryDto) {
    return this.reportsService.getAgentPerformance(query);
  }

  @Get('workload')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Agent workload report' })
  getWorkload(@Query() query: ReportsQueryDto) {
    return this.reportsService.getWorkload(query);
  }

  @Get('customers')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Customer analytics' })
  getCustomers(@Query() query: ReportsQueryDto) {
    return this.reportsService.getCustomerAnalytics(query);
  }

  @Get('projects')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Project analytics' })
  getProjects(@Query() query: ReportsQueryDto) {
    return this.reportsService.getProjectAnalytics(query);
  }

  @Get('categories-priorities')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Category and priority analytics' })
  getCategoriesPriorities(@Query() query: ReportsQueryDto) {
    return this.reportsService.getCategoryAndPriority(query);
  }

  @Get('reopened')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Reopened ticket analytics' })
  getReopened(@Query() query: ReportsQueryDto) {
    return this.reportsService.getReopenedReport(query);
  }

  @Get('escalations')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Escalation analytics' })
  getEscalations(@Query() query: ReportsQueryDto) {
    return this.reportsService.getEscalationsReport(query);
  }

  @Get('export')
  @Roles(Role.ADMIN)
  @Header('Content-Type', 'text/csv')
  @ApiOperation({ summary: 'Export report section as CSV' })
  async exportReport(@Query() query: ReportsExportQueryDto, @Res() res: Response) {
    const csv = await this.reportsService.exportReport(query);
    const section = query.section ?? 'overview';
    res.setHeader('Content-Disposition', `attachment; filename="report-${section}.csv"`);
    res.send(csv);
  }
}
