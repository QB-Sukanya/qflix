import { IsEnum, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { AssetStatus } from '../../../core/entities/asset.entity';

export class UpdateAssetStatusDto {
  @ApiProperty({
    description: 'The new status for the asset',
    enum: AssetStatus,
    example: AssetStatus.UPLOADED,
    type: String,
  })
  @IsEnum(AssetStatus, { message: 'Invalid asset status' })
  @IsNotEmpty({ message: 'Status is required' })
  status: AssetStatus;
}
