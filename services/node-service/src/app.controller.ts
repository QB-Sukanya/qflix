import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiOkResponse } from '@nestjs/swagger';
import { AppService } from './app.service';

@ApiTags('health')
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  @ApiOperation({ summary: 'Health check', description: 'Returns a simple hello message to verify the service is running' })
  @ApiOkResponse({ description: 'Service is healthy' })
  getHello(): string {
    return this.appService.getHello();
  }
}
