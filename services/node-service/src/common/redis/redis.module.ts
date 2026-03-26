import { Module, Injectable, Logger } from '@nestjs/common';
import { createClient } from 'redis';
import { RedisStreamService } from './redis-stream.service';

/**
 * RedisClientProvider
 * Lazy-loads Redis client on first use
 * Prevents app startup failure if Redis is unavailable initially
 */
@Injectable()
class RedisClientProvider {
  private client: any = null;
  private connecting: Promise<any> | null = null;
  private readonly logger = new Logger(RedisClientProvider.name);

  async getClient() {
    // If already connected, return immediately
    if (this.client) {
      return this.client;
    }

    // If currently connecting, wait for that promise
    if (this.connecting) {
      return this.connecting;
    }

    // Otherwise, create the connection
    this.connecting = this.createConnection();
    this.client = await this.connecting;
    this.connecting = null;
    return this.client;
  }

  private async createConnection() {
    try {
      this.logger.log('Initializing Redis client...');
      const redisHost = process.env.REDIS_HOST || 'localhost';
      const redisPort = parseInt(process.env.REDIS_PORT || '6379', 10);
      
      this.logger.log(`Connecting to Redis at ${redisHost}:${redisPort}`);
      
      const client = createClient({
        socket: {
          host: redisHost,
          port: redisPort,
        },
      });

      client.on('error', (err) => {
        this.logger.error('Redis Client Error', err);
      });

      client.on('connect', () => {
        this.logger.log('Redis client connected successfully');
      });

      await client.connect();
      return client;
    } catch (error) {
      this.logger.error(`Failed to connect to Redis: ${error.message}`);
      throw error;
    }
  }
}

/**
 * RedisModule
 * Provides Redis client via lazy initialization
 */
@Module({
  providers: [
    RedisClientProvider,
    {
      provide: 'REDIS_CLIENT',
      useFactory: (provider: RedisClientProvider) => ({
        xAdd: async (...args: any[]) => (await provider.getClient()).xAdd(...args),
      }),
      inject: [RedisClientProvider],
    },
    RedisStreamService,
  ],
  exports: ['REDIS_CLIENT', RedisStreamService],
})
export class RedisModule {}
