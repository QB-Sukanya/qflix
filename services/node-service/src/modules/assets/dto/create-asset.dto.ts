import { IsEnum, IsNotEmpty, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { AssetType } from '../../../core/entities/asset.entity';

export class CreateAssetDto {
  @ApiProperty({
    description: 'Title of the media asset',
    example: 'Breaking Bad Episode 1',
    type: String,
  })
  @IsString()
  @IsNotEmpty({ message: 'Title is required' })
  title: string;

  @ApiProperty({
    description: 'Type of the media asset',
    enum: AssetType,
    example: AssetType.EPISODE,
    type: String,
  })
  @IsEnum(AssetType, { message: 'Asset type must be either EPISODE or TRAILER' })
  @IsNotEmpty({ message: 'Asset type is required' })
  type: AssetType;
}
