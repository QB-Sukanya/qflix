import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Matches } from 'class-validator';

export class UploadSubtitleDto {
  @ApiProperty({
    description: 'ISO 639-1 language code (e.g., en, es, fr)',
    example: 'en',
  })
  @IsString()
  @IsNotEmpty({ message: 'Language code is required' })
  @Matches(/^[a-z]{2}(-[A-Z]{2})?$/, {
    message: 'Language code must be ISO 639-1 format (e.g., en, zh-CN)',
  })
  language: string;
}
