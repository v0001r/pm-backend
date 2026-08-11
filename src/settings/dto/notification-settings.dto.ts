import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsBoolean, IsIn, IsString, ValidateNested } from 'class-validator';
import { NOTIFICATION_EVENT_KEYS } from '../schemas/notification-settings.schema';

export class NotificationEventSettingDto {
  @ApiProperty({ enum: NOTIFICATION_EVENT_KEYS })
  @IsIn([...NOTIFICATION_EVENT_KEYS])
  key: (typeof NOTIFICATION_EVENT_KEYS)[number];

  @ApiProperty()
  @IsString()
  label: string;

  @ApiProperty()
  @IsBoolean()
  email: boolean;
}

export class UpdateNotificationSettingsDto {
  @ApiProperty({ type: [NotificationEventSettingDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => NotificationEventSettingDto)
  events: NotificationEventSettingDto[];
}
