import {
  Body,
  Delete,
  Get,
  HttpCode,
  HttpException,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { BaseService, PaginatedResult, QueryDTO } from './base.service';
import { validate, ValidationError } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { FindOptionsWhere, UpdateResult } from 'typeorm';
import { BaseEntity } from './base.entity';
import { ApiBody, ApiTags } from '@nestjs/swagger';

export abstract class BaseController<
  M extends BaseEntity,
  D,
  U extends object,
> {
  protected abstract dtoClassCreate(): new () => D;
  protected abstract dtoClassUpdate(): new () => U;

  constructor(protected service: BaseService<M, D, U>) {}

  @HttpCode(HttpStatus.CREATED)
  @Post()
  @ApiBody({ type: Object })
  async create(@Body() data: D) {
    const _data = plainToInstance(this.dtoClassCreate(), data);
    const errors = await validate(_data as any);

    if (errors.length > 0) {
      const validationErrors = errors.flatMap((error) =>
        this.mapValidationErrors(error),
      );
      throw new HttpException(
        {
          message: validationErrors,
        },
        HttpStatus.BAD_REQUEST,
      );
    }

    return this.service.create(_data);
  }

  @HttpCode(HttpStatus.OK)
  @Get()
  async findAll(@Query() where: FindOptionsWhere<M>): Promise<M[]> {
    return this.service.findAll(where);
  }

  @HttpCode(HttpStatus.OK)
  @Get('archive')
  async findAllArchive(@Query() where: FindOptionsWhere<M>): Promise<M[]> {
    return this.service.findAllArchive(where);
  }

  @HttpCode(HttpStatus.OK)
  @Get('pagination')
  async findAllPagination(
    @Query() where: QueryDTO & M,
  ): Promise<PaginatedResult<M>> {
    return this.service.findAllPagination(where);
  }

  @HttpCode(HttpStatus.OK)
  @Get(':id')
  async findOne(@Param('id') id: string): Promise<M | undefined> {
    return this.service.findOne(id);
  }

  @HttpCode(HttpStatus.OK)
  @Put(':id')
  @ApiBody({ type: Object })
  async update(@Param('id') id: string, @Body() data: U): Promise<M> {
    const _data = plainToInstance(this.dtoClassUpdate(), data);
    const errors = await validate(_data);

    if (errors.length > 0) {
      const validationErrors = errors.flatMap((error) =>
        this.mapValidationErrors(error),
      );
      throw new HttpException(
        {
          message: validationErrors,
        },
        HttpStatus.BAD_REQUEST,
      );
    }

    return this.service.update(id, _data);
  }

  @HttpCode(HttpStatus.OK)
  @Delete(':id')
  async delete(@Param('id') id: string): Promise<UpdateResult> {
    return this.service.delete(id);
  }

  @HttpCode(HttpStatus.OK)
  @Post('repair/:id')
  async repair(@Param('id') id: string): Promise<UpdateResult> {
    return this.service.repair(id);
  }

  public mapValidationErrors(error: ValidationError): string[] {
    const constraints = error.constraints
      ? Object.values(error.constraints)
      : [];
    if (error.children && error.children.length > 0) {
      return error.children.flatMap((childError) =>
        this.mapValidationErrors(childError),
      );
    }
    return constraints;
  }
}

