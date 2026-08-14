import { NestFactory } from '@nestjs/core';
import { AppModule } from '../src/app.module';
import { getModelToken } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User, UserDocument } from '../src/users/schemas/user.schema';
import { Category, CategoryDocument } from '../src/categories/schemas/category.schema';
import { Customer, CustomerDocument } from '../src/customers/schemas/customer.schema';
import { Contact, ContactDocument } from '../src/customers/schemas/contact.schema';
import { Project, ProjectDocument } from '../src/projects/schemas/project.schema';
import { Ticket, TicketDocument } from '../src/tickets/schemas/ticket.schema';
import { TicketMessage, TicketMessageDocument } from '../src/tickets/schemas/ticket-message.schema';
import { ProjectMember, ProjectMemberDocument } from '../src/projects/schemas/project-member.schema';
import { AccountStatus, CommentType, InvitationStatus, Priority, ProjectMemberStatus, ProjectStatus, Role, TicketStatus } from '../src/common/enums';
import { TICKET_CATEGORY_DEFINITIONS, TICKET_CATEGORY_NAMES } from '../src/common/constants/ticket-categories';
import { hashPassword } from '../src/common/helpers/password.helper';
import { SequencesRepository } from '../src/sequences/sequences.repository';
import { OrgRepository } from '../src/org/org.repository';
import { SlaRepository } from '../src/sla/sla.repository';
import { SlaEngineService } from '../src/sla/sla-engine.service';
import { CompanySettingsService } from '../src/settings/company-settings.service';

const DEMO_PASSWORD = 'Password@123';

async function seed() {
  const app = await NestFactory.createApplicationContext(AppModule);
  const userModel = app.get<Model<UserDocument>>(getModelToken(User.name));
  const categoryModel = app.get<Model<CategoryDocument>>(getModelToken(Category.name));
  const customerModel = app.get<Model<CustomerDocument>>(getModelToken(Customer.name));
  const contactModel = app.get<Model<ContactDocument>>(getModelToken(Contact.name));
  const projectModel = app.get<Model<ProjectDocument>>(getModelToken(Project.name));
  const ticketModel = app.get<Model<TicketDocument>>(getModelToken(Ticket.name));
  const ticketMessageModel = app.get<Model<TicketMessageDocument>>(getModelToken(TicketMessage.name));
  const projectMemberModel = app.get<Model<ProjectMemberDocument>>(getModelToken(ProjectMember.name));
  const sequencesRepository = app.get(SequencesRepository);
  const orgRepository = app.get(OrgRepository);
  const slaRepository = app.get(SlaRepository);
  const slaEngine = app.get(SlaEngineService);
  const companySettingsService = app.get(CompanySettingsService);

  await companySettingsService.seedDefaults();

  const passwordHash = await hashPassword(DEMO_PASSWORD);

  const csDept = await orgRepository.upsertDepartment({
    code: 'CS',
    name: 'Customer Success',
    description: 'Customer support and success',
    status: AccountStatus.ACTIVE,
  });
  const engDept = await orgRepository.upsertDepartment({
    code: 'ENG',
    name: 'Engineering',
    description: 'Product engineering',
    status: AccountStatus.ACTIVE,
  });

  const headDesignation = await orgRepository.upsertDesignation({
    code: 'HEAD-SUPPORT',
    name: 'Head of Support',
    departmentId: csDept!._id,
    level: 5,
    status: AccountStatus.ACTIVE,
  });
  const seniorDesignation = await orgRepository.upsertDesignation({
    code: 'SR-ENGINEER',
    name: 'Senior Support Engineer',
    departmentId: csDept!._id,
    level: 3,
    status: AccountStatus.ACTIVE,
  });

  const tier2Team = await orgRepository.upsertTeam({
    code: 'TIER2',
    name: 'Tier 2 Support',
    departmentId: csDept!._id,
    status: AccountStatus.ACTIVE,
  });

  await orgRepository.upsertRole({
    code: 'ADMIN',
    name: 'Administrator',
    permissions: ['users.*', 'customers.*', 'projects.*', 'tickets.*', 'settings.*'],
    isSystem: true,
    status: AccountStatus.ACTIVE,
  });
  await orgRepository.upsertRole({
    code: 'STAFF',
    name: 'Staff',
    permissions: ['tickets.*', 'projects.read', 'customers.read', 'profile.*'],
    isSystem: true,
    status: AccountStatus.ACTIVE,
  });

  const adminEmployeeId = await sequencesRepository.getNextEmployeeId();
  const staffEmployeeId = await sequencesRepository.getNextEmployeeId();

  const categories = [...TICKET_CATEGORY_DEFINITIONS];

  await categoryModel.deleteMany({ name: { $nin: TICKET_CATEGORY_NAMES } }).exec();

  for (const category of categories) {
    await categoryModel.updateOne({ name: category.name }, category, { upsert: true });
  }

  const users = [
    {
      employeeId: adminEmployeeId,
      name: 'Bhushan Yadav',
      firstName: 'Bhushan',
      lastName: 'Yadav',
      email: 'admin@helpdesk.io',
      role: Role.ADMIN,
      status: AccountStatus.ACTIVE,
      phone: '+91 98200 41122',
      designation: headDesignation!.name,
      designationId: headDesignation!._id,
      department: csDept!.name,
      departmentId: csDept!._id,
      teamId: tier2Team!._id,
      timeZone: 'Asia/Kolkata',
      avatarHue: 265,
      invitationStatus: InvitationStatus.ACCEPTED,
      firstLoginCompleted: true,
      loginEnabled: true,
    },
    {
      employeeId: staffEmployeeId,
      name: 'Elena Rossi',
      firstName: 'Elena',
      lastName: 'Rossi',
      email: 'elena@helpdesk.io',
      role: Role.STAFF,
      status: AccountStatus.ACTIVE,
      phone: '+39 331 552 8890',
      designation: seniorDesignation!.name,
      designationId: seniorDesignation!._id,
      department: csDept!.name,
      departmentId: csDept!._id,
      teamId: tier2Team!._id,
      timeZone: 'Europe/Rome',
      avatarHue: 155,
      invitationStatus: InvitationStatus.ACCEPTED,
      firstLoginCompleted: true,
      loginEnabled: true,
    },
    {
      name: 'Brooklyn Zoe',
      firstName: 'Brooklyn',
      lastName: 'Zoe',
      email: 'client@acme.com',
      role: Role.CLIENT,
      status: AccountStatus.ACTIVE,
      phone: '+1 212 771 0192',
      designation: 'IT Manager',
      company: 'Acme Industries',
      timeZone: 'America/New_York',
      avatarHue: 235,
    },
  ];

  for (const user of users) {
    await userModel.updateOne(
      { email: user.email },
      { ...user, password: passwordHash, isDeleted: false, mustChangePassword: false },
      { upsert: true },
    );
  }

  const adminUser = await userModel.findOne({ email: 'admin@helpdesk.io' }).exec();
  const clientUser = await userModel.findOne({ email: 'client@acme.com' }).exec();

  if (adminUser) {
    await userModel.updateOne(
      { email: 'elena@helpdesk.io' },
      { reportingManagerId: adminUser._id },
    );
  }

  let customer = await customerModel.findOne({ email: 'contact@acme.com' }).exec();
  if (!customer) {
    const customerId = await sequencesRepository.getNextCustomerId();
    customer = await customerModel.create({
      customerId,
      companyName: 'Acme Industries',
      name: 'Acme Industries',
      email: 'contact@acme.com',
      phone: '+1 212 771 0100',
      address: '350 Fifth Avenue',
      city: 'New York',
      state: 'NY',
      postalCode: '10118',
      country: 'United States',
      website: 'https://acme.example.com',
      primaryContactName: 'Brooklyn Zoe',
      primaryContactEmail: 'client@acme.com',
      primaryContactMobile: '+1 212 771 0192',
      status: AccountStatus.ACTIVE,
      invitationStatus: InvitationStatus.ACCEPTED,
      portalEnabled: true,
      createdBy: adminUser?._id ?? null,
      updatedBy: adminUser?._id ?? null,
    });
  } else {
    const updates: Record<string, unknown> = {
      companyName: customer.companyName ?? 'Acme Industries',
      name: customer.name ?? 'Acme Industries',
      primaryContactName: 'Brooklyn Zoe',
      primaryContactEmail: 'client@acme.com',
      primaryContactMobile: '+1 212 771 0192',
      portalEnabled: true,
      invitationStatus: InvitationStatus.ACCEPTED,
    };
    if (!customer.customerId) {
      updates.customerId = await sequencesRepository.getNextCustomerId();
    }
    await customerModel.updateOne({ _id: customer._id }, updates);
    customer = await customerModel.findById(customer._id).exec();
  }

  if (!customer) {
    throw new Error('Failed to seed customer');
  }

  let contact = await contactModel.findOne({ email: 'client@acme.com' }).exec();
  if (!contact) {
    const contactId = await sequencesRepository.getNextContactId();
    contact = await contactModel.create({
      contactId,
      customerId: customer._id,
      name: 'Brooklyn Zoe',
      jobTitle: 'IT Manager',
      email: 'client@acme.com',
      mobile: '+1 212 771 0192',
      isPrimary: true,
      portalAccess: true,
      invitationStatus: InvitationStatus.ACCEPTED,
      userId: clientUser?._id ?? null,
      status: AccountStatus.ACTIVE,
      createdBy: adminUser?._id ?? null,
      updatedBy: adminUser?._id ?? null,
    });
  } else {
    await contactModel.updateOne(
      { _id: contact._id },
      {
        customerId: customer._id,
        isPrimary: true,
        portalAccess: true,
        userId: clientUser?._id ?? null,
        invitationStatus: InvitationStatus.ACCEPTED,
      },
    );
    contact = await contactModel.findById(contact._id).exec();
  }

  if (contact) {
    await customerModel.updateOne(
      { _id: customer._id },
      { primaryContactId: contact._id },
    );
  }

  if (clientUser) {
    await userModel.updateOne(
      { _id: clientUser._id },
      {
        customerId: customer._id,
        contactId: contact?._id ?? null,
        company: 'Acme Industries',
        mustChangePassword: false,
      },
    );
  }

  const slaPolicies = [
    { name: 'P1 — Critical', priority: Priority.P1, assignmentSlaMinutes: 15, resolutionSlaMinutes: 240 },
    { name: 'P2 — High', priority: Priority.P2, assignmentSlaMinutes: 60, resolutionSlaMinutes: 720 },
    { name: 'P3 — Standard', priority: Priority.P3, assignmentSlaMinutes: 480, resolutionSlaMinutes: 1440 },
    { name: 'P4 — Low', priority: Priority.P4, assignmentSlaMinutes: 1440, resolutionSlaMinutes: 4320 },
  ];

  for (const policy of slaPolicies) {
    await slaRepository.upsertPolicy({
      ...policy,
      subscriptionType: 'Standard',
      isDefault: true,
      status: AccountStatus.ACTIVE,
    });
  }

  const staffUser = await userModel.findOne({ email: 'elena@helpdesk.io' }).exec();
  const technicalCategory = await categoryModel.findOne({ name: 'Technical Issue' }).exec();
  const generalSupportCategory = await categoryModel.findOne({ name: 'General Support' }).exec();
  const changeCategory = await categoryModel.findOne({ name: 'Change' }).exec();

  let project = await projectModel.findOne({ name: 'Acme Portal Rollout', isDeleted: false }).exec();
  if (!project && adminUser) {
    const projectId = await sequencesRepository.getNextProjectId();
    project = await projectModel.create({
      projectId,
      name: 'Acme Portal Rollout',
      customerId: customer._id,
      description: 'Customer portal and helpdesk integration',
      startDate: new Date('2025-01-15'),
      endDate: new Date('2026-12-31'),
      maxHours: 500,
      progressPercentage: 35,
      label: 'Portal',
      status: ProjectStatus.OPEN,
      createdBy: adminUser._id,
      updatedBy: adminUser._id,
    });
  }

  if (project && staffUser && adminUser) {
    await projectMemberModel.updateOne(
      { projectId: project._id, employeeId: staffUser._id },
      {
        projectId: project._id,
        employeeId: staffUser._id,
        internalHours: 40,
        externalHours: 0,
        assignedBy: adminUser._id,
        assignedDate: new Date(),
        status: ProjectMemberStatus.ACTIVE,
      },
      { upsert: true },
    );
  }

  if (project && clientUser && adminUser && technicalCategory && generalSupportCategory && changeCategory) {
    const seedTickets = [
      {
        subject: 'Login page returns 500 error',
        description: 'Users cannot sign in — the login page shows a server error after submitting credentials.',
        priority: Priority.P2,
        status: TicketStatus.IN_PROGRESS,
        categoryId: technicalCategory._id,
        assignedTo: staffUser?._id ?? adminUser._id,
      },
      {
        subject: 'Invoice PDF missing line items',
        description: 'The latest invoice PDF is missing the support-hours line item for March.',
        priority: Priority.P3,
        status: TicketStatus.NEW,
        categoryId: generalSupportCategory._id,
        assignedTo: null,
      },
      {
        subject: 'Request SSO for Acme staff',
        description: 'We need SAML SSO enabled for our IT team before the portal go-live.',
        priority: Priority.P4,
        status: TicketStatus.ASSIGNED,
        categoryId: changeCategory._id,
        assignedTo: staffUser?._id ?? null,
      },
    ];

    for (const sample of seedTickets) {
      const ticketNumber = await sequencesRepository.getNextTicketId();
      const exists = await ticketModel.findOne({ subject: sample.subject, isDeleted: false }).exec();
      if (exists) continue;

      const ticket = await ticketModel.create({
        number: ticketNumber,
        ticketId: ticketNumber,
        subject: sample.subject,
        title: sample.subject,
        description: sample.description,
        customerId: customer._id,
        projectId: project._id,
        clientId: clientUser._id,
        requesterId: clientUser._id,
        createdBy: clientUser._id,
        categoryId: sample.categoryId,
        priority: sample.priority,
        status: sample.status,
        assignedTo: sample.assignedTo,
        tags: ['seed'],
        lastActivityAt: new Date(),
        isDeleted: false,
      });

      await ticketMessageModel.create({
        ticketId: ticket._id,
        authorId: clientUser._id,
        body: sample.description,
        isInternal: false,
        commentType: CommentType.PUBLIC,
      });

      const cycle = await slaEngine.startCycle(ticket._id.toString(), sample.priority);
      if (cycle) {
        await ticketModel.updateOne(
          { _id: ticket._id },
          { slaPolicyId: cycle.slaPolicyId, currentSlaCycleId: cycle._id, dueAt: cycle.resolutionSlaDueAt ?? cycle.assignmentSlaDueAt },
        );
        if (sample.assignedTo) {
          await slaEngine.onAssigned(cycle);
        }
      }
    }
  }

  const legacyStatusMigrations: Array<[string, TicketStatus]> = [
    ['Open', TicketStatus.ASSIGNED],
    ['Pending', TicketStatus.IN_PROGRESS],
    ['Pending Client', TicketStatus.IN_PROGRESS],
    ['Pending Approval', TicketStatus.RESOLVED],
  ];

  for (const [from, to] of legacyStatusMigrations) {
    await ticketModel.updateMany({ status: from as never }, { status: to }).exec();
  }

  console.log('Seed completed.');
  console.log(`Customer: ${customer.customerId} — ${customer.companyName}`);
  console.log(`Primary contact: ${contact?.contactId} — ${contact?.email}`);
  console.log(`Demo password for all accounts: ${DEMO_PASSWORD}`);
  await app.close();
}

seed().catch((error) => {
  console.error(error);
  process.exit(1);
});
