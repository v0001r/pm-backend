import { Module } from '@nestjs/common';
import { CustomersModule } from '../customers/customers.module';
import { PortalController } from './portal.controller';

@Module({
  imports: [CustomersModule],
  controllers: [PortalController],
})
export class PortalModule {}
