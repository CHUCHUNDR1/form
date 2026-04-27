import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { logger } from './common/middleware/logger.middleware';
import { ValidationExceptionFilter } from './common/filters/validation-exception.filter';

const defaultCorsOrigins = [
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:3300',
  'http://127.0.0.1:3300',
];

function getCorsOrigins() {
  const rawOrigins = process.env.CORS_ORIGIN;

  if (!rawOrigins) {
    return defaultCorsOrigins;
  }

  const origins = rawOrigins
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return origins.length > 0 ? origins : defaultCorsOrigins;
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    cors: {
      origin: getCorsOrigins(),
      credentials: true,
    },
  });

  app.setGlobalPrefix('api');

  app.useGlobalFilters(new ValidationExceptionFilter());

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: false,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  app.use(logger);

  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
