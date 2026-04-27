import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getHello(): string {
    return 'Form server is running';
  }

  getHealth() {
    return {
      status: 'ok',
    };
  }
}
