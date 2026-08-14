import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { SlaPolicy, SlaPolicySchema } from './schemas/sla-policy.schema';
import { TicketSlaCycle, TicketSlaCycleSchema } from './schemas/ticket-sla-cycle.schema';
import { SlaEngineService } from './sla-engine.service';
import { SlaRepository } from './sla.repository';
import { SlaPoliciesController } from './sla-policies.controller';
import { SlaSettingsService } from './sla-settings.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: SlaPolicy.name, schema: SlaPolicySchema },
      { name: TicketSlaCycle.name, schema: TicketSlaCycleSchema },
    ]),
  ],
  controllers: [SlaPoliciesController],
  providers: [SlaRepository, SlaEngineService, SlaSettingsService],
  exports: [SlaRepository, SlaEngineService, SlaSettingsService, MongooseModule],
})
export class SlaModule {}
