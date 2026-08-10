import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Notification, NotificationSchema } from '../notifications/schemas/notification.schema';
import { Ticket, TicketSchema } from '../tickets/schemas/ticket.schema';
import { User, UserSchema } from '../users/schemas/user.schema';
import { CustomersModule } from '../customers/customers.module';
import { SequencesModule } from '../sequences/sequences.module';
import { NotificationsRepository } from './repositories/notifications.repository';
import { ProjectActivitiesRepository } from './repositories/project-activities.repository';
import { ProjectMembersRepository } from './repositories/project-members.repository';
import { ProjectTicketsRepository } from './repositories/project-tickets.repository';
import { ProjectsRepository } from './repositories/projects.repository';
import { TimesheetsRepository } from './repositories/timesheets.repository';
import { Project, ProjectSchema } from './schemas/project.schema';
import { ProjectActivity, ProjectActivitySchema } from './schemas/project-activity.schema';
import { ProjectMember, ProjectMemberSchema } from './schemas/project-member.schema';
import { Timesheet, TimesheetSchema } from './schemas/timesheet.schema';
import { ProjectAccessService } from './services/project-access.service';
import { ProjectActivitiesService } from './services/project-activities.service';
import { ProjectMembersService } from './services/project-members.service';
import {
  HoursBasedProgressStrategy,
  ProjectProgressService,
  TicketBasedProgressStrategy,
} from './services/project-progress.service';
import { ProjectOverviewService } from './services/project-overview.service';
import { ProjectsService } from './services/projects.service';
import { ProjectsController } from './projects.controller';
import { ProjectMembersController } from './project-members.controller';

const repositories = [
  ProjectsRepository,
  ProjectMembersRepository,
  ProjectActivitiesRepository,
  TimesheetsRepository,
  ProjectTicketsRepository,
  NotificationsRepository,
];

const services = [
  ProjectAccessService,
  ProjectActivitiesService,
  TicketBasedProgressStrategy,
  HoursBasedProgressStrategy,
  ProjectProgressService,
  ProjectOverviewService,
  ProjectsService,
  ProjectMembersService,
];

@Module({
  controllers: [ProjectsController, ProjectMembersController],
  imports: [
    CustomersModule,
    SequencesModule,
    MongooseModule.forFeature([
      { name: Project.name, schema: ProjectSchema },
      { name: ProjectMember.name, schema: ProjectMemberSchema },
      { name: ProjectActivity.name, schema: ProjectActivitySchema },
      { name: Timesheet.name, schema: TimesheetSchema },
      { name: Ticket.name, schema: TicketSchema },
      { name: Notification.name, schema: NotificationSchema },
      { name: User.name, schema: UserSchema },
    ]),
  ],
  providers: [...repositories, ...services],
  exports: [MongooseModule, CustomersModule, SequencesModule, ...repositories, ...services],
})
export class ProjectsModule {}
