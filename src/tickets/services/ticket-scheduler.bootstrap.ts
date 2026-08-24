import { Injectable, OnModuleInit } from '@nestjs/common';
import { TicketApprovalScheduler } from './ticket-approval.scheduler';
import { SlaMonitorScheduler } from '../../sla/sla-monitor.scheduler';

@Injectable()
export class TicketSchedulerBootstrap implements OnModuleInit {
  constructor(
    private readonly approvalScheduler: TicketApprovalScheduler,
    private readonly slaMonitor: SlaMonitorScheduler,
  ) {}

  onModuleInit() {
    this.approvalScheduler.start();
    this.slaMonitor.start();
  }
}
