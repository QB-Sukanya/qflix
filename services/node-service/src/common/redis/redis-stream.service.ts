import { Injectable, Logger, Inject, InternalServerErrorException } from '@nestjs/common';

/**
 * RedisStreamService
 * Handles publishing messages to Redis Streams
 * Used for async job queuing (e.g., asset processing jobs)
 * Uses lazy-loaded Redis client that connects on first use
 */
@Injectable()
export class RedisStreamService {
  private readonly logger = new Logger(RedisStreamService.name);

  constructor(
    @Inject('REDIS_CLIENT')
    private readonly redisClientProxy: any,
  ) {}

  /**
   * Publish a message to a Redis Stream
   * @param streamKey - The stream key/channel name
   * @param message - The message object to publish
   * @returns Promise that resolves when message is published
   * @throws InternalServerErrorException if publish fails
   */
  async publish(streamKey: string, message: Record<string, any>): Promise<void> {
    try {
      const messageStr = JSON.stringify(message);
      
      // XADD: Add message to stream with auto-generated ID
      // '*' = auto-generate ID based on current time
      // { payload: messageStr } = field/value pairs
      await this.redisClientProxy.xAdd(
        streamKey,
        '*',
        { payload: messageStr } as any,
      );

      this.logger.debug(
        `Message published to stream '${streamKey}': ${JSON.stringify(message)}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to publish message to stream '${streamKey}': ${error.message}`,
        error.stack,
      );
      throw new InternalServerErrorException(
        'Failed to queue processing job. Please retry later.',
      );
    }
  }
}
