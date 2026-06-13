import {
  IsArray,
  IsEnum,
  IsOptional,
  IsString,
  IsUrl,
  MinLength,
  IsUUID,
  IsBoolean,
  ValidateNested,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { TestCaseCoverageDepth, TestCaseType } from '@qaforge/shared';

export class GenerateTestCasesDto {
  @ApiProperty()
  @IsString()
  @MinLength(10)
  userStory!: string;

  @ApiProperty({ type: [String] })
  @IsArray()
  @IsString({ each: true })
  acceptanceCriteria!: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  businessRequirements?: string;

  @ApiPropertyOptional({ example: 'llama3' })
  @IsOptional()
  @IsString()
  model?: string;

  @ApiPropertyOptional({ enum: TestCaseType, isArray: true })
  @IsOptional()
  @IsArray()
  @IsEnum(TestCaseType, { each: true })
  includeTypes?: TestCaseType[];

  @ApiPropertyOptional({
    enum: TestCaseCoverageDepth,
    default: TestCaseCoverageDepth.COMPREHENSIVE,
    description: 'COMPREHENSIVE generates 30+ detailed test cases',
  })
  @IsOptional()
  @IsEnum(TestCaseCoverageDepth)
  coverageDepth?: TestCaseCoverageDepth;
}

export class PlaywrightOptionsDto {
  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  usePageObjectModel?: boolean;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  includeTestData?: boolean;

  @ApiPropertyOptional({ enum: ['chromium', 'firefox', 'webkit'] })
  @IsOptional()
  @IsString()
  browser?: 'chromium' | 'firefox' | 'webkit';
}

export class GeneratePlaywrightDto {
  @ApiProperty({ type: [String] })
  @IsArray()
  @IsUUID('4', { each: true })
  testCaseIds!: string[];

  @ApiProperty({ example: 'https://staging.example.com' })
  @IsUrl()
  baseUrl!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ example: 'qwen2.5-coder' })
  @IsOptional()
  @IsString()
  model?: string;

  @ApiPropertyOptional({ type: PlaywrightOptionsDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => PlaywrightOptionsDto)
  options?: PlaywrightOptionsDto;
}
