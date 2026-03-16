import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Asset } from '../../core/entities/asset.entity';
import { AssetFile } from '../../core/entities/assetFile.entity';
import { AssetService } from './asset.service';
import { AssetController } from './asset.controller';
import { MinioService } from './minio.service';

@Module({
  imports: [TypeOrmModule.forFeature([Asset, AssetFile])],
  controllers: [AssetController],
  providers: [AssetService, MinioService],
  exports: [AssetService],
})
export class AssetModule {}
