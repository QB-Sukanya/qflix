import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { Asset } from './core/entities/asset.entity';
import { AssetFile } from './core/entities/assetFile.entity';
import { Playback } from './core/entities/playback.entity';
import { AssetModule } from './modules/assets/asset.module';
import { RedisModule } from './common/redis/redis.module';

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'postgres',
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5434'),
      username: process.env.DB_USER || 'admin',
      password: process.env.DB_PASSWORD || 'password',
      database: process.env.DB_NAME || 'qflix_metadata',
      entities: [Asset, AssetFile, Playback],
      synchronize: true,
      logging: false,
    }),
    RedisModule,
    AssetModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
