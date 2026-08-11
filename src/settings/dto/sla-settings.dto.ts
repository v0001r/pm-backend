import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsEnum, IsInt, Min, ValidateNested } from 'class-validator';
import { Priority } from '../../common/enums';

export class SlaPolicyItemDto {
  @ApiProperty({ enum: Priority, example: Priority.P1 })
  @IsEnum(Priority)
  priority: Priority;

  @ApiProperty({ example: 15, description: 'Assignment (response) SLA in minutes' })
  @IsInt()
  @Min(1)
  assignmentSlaMinutes: number;

  @ApiProperty({ example: 240, description: 'Resolution SLA in minutes' })
  @IsInt()
  @Min(1)
  resolutionSlaMinutes: number;
}

export class UpdateSlaSettingsDto {
  @ApiProperty({ type: [SlaPolicyItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => SlaPolicyItemDto)
  policies: SlaPolicyItemDto[];
}
