import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { existsSync } from 'fs';
import { join } from 'path';
import { AppModule } from './app/app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const http = app.getHttpAdapter().getInstance();

  // Global prefix
  const globalPrefix = 'api';
  app.setGlobalPrefix(globalPrefix);

  // Validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // CORS
  app.enableCors();

  const port = process.env.PORT || 3000;

  // Static admin/client apps (built with nx build)
  const resolveDist = (appName: 'base_admin' | 'base_web_app') => {
    const candidates = [
      join(__dirname, '..', appName, 'browser'),
      join(process.cwd(), 'dist', 'apps', appName, 'browser'),
    ];
    return candidates.find((p) => existsSync(p));
  };

  const adminDist = resolveDist('base_admin');
  if (adminDist) {
    app.useStaticAssets(adminDist, { prefix: '/admin' });
    http.get('/admin*', (_req, res) =>
      res.sendFile(join(adminDist, 'index.html')),
    );
    Logger.log(`🛠️  Admin UI: http://localhost:${port}/admin`);
  } else {
    Logger.warn('Admin UI dist not found. Build with: nx build base_admin');
  }

  const clientDist = resolveDist('base_web_app');
  if (clientDist) {
    app.useStaticAssets(clientDist, { prefix: '/client' });
    http.get('/client*', (_req, res) =>
      res.sendFile(join(clientDist, 'index.html')),
    );
    Logger.log(`🌐 Client UI: http://localhost:${port}/client`);
  } else {
    Logger.warn('Client UI dist not found. Build with: nx build base_web_app');
  }

  // Swagger
  const config = new DocumentBuilder()
    .setTitle('base API')
    .setDescription('base API Documentation')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);

  await app.listen(port);
  Logger.log(
    `🚀 Application is running on: http://localhost:${port}/${globalPrefix}`,
  );
  Logger.log(
    `📚 Swagger documentation: http://localhost:${port}/${globalPrefix}/docs`,
  );
}

bootstrap();
