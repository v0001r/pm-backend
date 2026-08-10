import { Injectable, OnModuleInit } from '@nestjs/common';
import { TicketApprovalScheduler } from './ticket-approval.scheduler';

@Injectable()
export class TicketSchedulerBootstrap implements OnModuleInit {
  constructor(private readonly scheduler: TicketApprovalScheduler) {}

  onModuleInit() {
    this.scheduler.start();
  }
}
