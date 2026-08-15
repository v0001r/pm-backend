import { Module, forwardRef } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuditModule } from '../audit/audit.module';
import { Project, ProjectSchema } from '../projects/schemas/project.schema';
import { Ticket, TicketSchema } from '../tickets/schemas/ticket.schema';
import { User, UserSchema } from '../users/schemas/user.schema';
import { SequencesModule } from '../sequences/sequences.module';
import { UsersModule } from '../users/users.module';
import { CustomersController } from './customers.controller';
import { CustomerActivitiesRepository } from './repositories/customer-activities.repository';
import { CustomerStatsRepository } from './repositories/customer-stats.repository';
import { ContactsRepository } from './repositories/contacts.repository';
import { CustomersRepository } from './repositories/customers.repository';
import { InvitationsRepository } from './repositories/invitations.repository';
import { CustomerActivity, CustomerActivitySchema } from './schemas/customer-activity.schema';
import {
  CustomerInvitation,
  CustomerInvitationSchema,
} from './schemas/customer-invitation.schema';
import { Contact, ContactSchema } from './schemas/contact.schema';
import { Customer, CustomerSchema } from './schemas/customer.schema';
import { CustomerContactsService } from './services/customer-contacts.service';
import { CustomerInvitationService } from './services/customer-invitation.service';
import { CustomerOverviewService } from './services/customer-overview.service';
import { CustomersService } from './services/customers.service';

@Module({
  imports: [
    SequencesModule,
    AuditModule,
    UsersModule,
    MongooseModule.forFeature([
      { name: Customer.name, schema: CustomerSchema },
      { name: Contact.name, schema: ContactSchema },
      { name: CustomerInvitation.name, schema: CustomerInvitationSchema },
      { name: CustomerActivity.name, schema: CustomerActivitySchema },
      { name: User.name, schema: UserSchema },
      { name: Project.name, schema: ProjectSchema },
      { name: Ticket.name, schema: TicketSchema },
    ]),
  ],
  controllers: [CustomersController],
  providers: [
    CustomersRepository,
    ContactsRepository,
    InvitationsRepository,
    CustomerActivitiesRepository,
    CustomerStatsRepository,
    CustomersService,
    CustomerContactsService,
    CustomerInvitationService,
    CustomerOverviewService,
  ],
  exports: [
    MongooseModule,
    SequencesModule,
    CustomersRepository,
    ContactsRepository,
    InvitationsRepository,
    CustomerActivitiesRepository,
    CustomersService,
    CustomerInvitationService,
    CustomerOverviewService,
  ],
})
export class CustomersModule {}
