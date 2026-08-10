import { Type } from 'class-transformer';
import { IsInt, IsMongoId, IsNumber, IsOptional, IsString, Max, Min, MinLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AssignProjectMemberDto {
  @ApiProperty({ description: 'Employee user ID (Admin or Staff)' })
  @IsMongoId()
  employeeId: string;

  @ApiProperty({ minimum: 0, example: 40 })
  @IsNumber()
  @Min(0)
  internalHours: number;

  @ApiPropertyOptional({ minimum: 0, default: 0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  externalHours?: number;
}

export class UpdateProjectMemberDto {
  @IsOptional()
  @IsNumber()
  @Min(0)
  internalHours?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  externalHours?: number;
}

export class ProjectMemberQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}
