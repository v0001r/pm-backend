import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuditModule } from '../audit/audit.module';
import { SettingsModule } from '../settings/settings.module';
import { ProjectsModule } from '../projects/projects.module';
import { SequencesModule } from '../sequences/sequences.module';
import { SlaModule } from '../sla/sla.module';
import { TicketActivitiesRepository } from './repositories/ticket-activities.repository';
import { TicketMessagesRepository } from './repositories/ticket-messages.repository';
import { TicketsRepository } from './repositories/tickets.repository';
import { Milestone, MilestoneSchema } from './schemas/milestone.schema';
import { TicketActivity, TicketActivitySchema } from './schemas/ticket-activity.schema';
import { TicketEvent, TicketEventSchema } from './schemas/ticket-event.schema';
import { TicketMessage, TicketMessageSchema } from './schemas/ticket-message.schema';
import { Ticket, TicketSchema } from './schemas/ticket.schema';
import { TicketApprovalScheduler } from './services/ticket-approval.scheduler';
import { TicketNotificationsService } from './services/ticket-notifications.service';
import { TicketSchedulerBootstrap } from './services/ticket-scheduler.bootstrap';
import { TicketsController } from './tickets.controller';
import { TicketsService } from './tickets.service';
import { SlaMonitorScheduler } from '../sla/sla-monitor.scheduler';

@Module({
  imports: [
    ProjectsModule,
    SequencesModule,
    AuditModule,
    SettingsModule,
    SlaModule,
    MongooseModule.forFeature([
      { name: Ticket.name, schema: TicketSchema },
      { name: TicketMessage.name, schema: TicketMessageSchema },
      { name: TicketEvent.name, schema: TicketEventSchema },
      { name: TicketActivity.name, schema: TicketActivitySchema },
      { name: Milestone.name, schema: MilestoneSchema },
    ]),
  ],
  controllers: [TicketsController],
  providers: [
    TicketsRepository,
    TicketMessagesRepository,
    TicketActivitiesRepository,
    TicketsService,
    TicketNotificationsService,
    TicketApprovalScheduler,
    SlaMonitorScheduler,
    TicketSchedulerBootstrap,
  ],
  exports: [TicketsService, TicketsRepository, MongooseModule],
})
export class TicketsModule {}
