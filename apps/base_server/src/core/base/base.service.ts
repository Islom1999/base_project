import { HttpException, HttpStatus } from '@nestjs/common';
import {
  DeepPartial,
  FindOptionsRelations,
  FindOptionsWhere,
  IsNull,
  Not,
  Repository,
  UpdateResult,
} from 'typeorm';
import { BaseEntity } from './base.entity';

export interface PaginatedResult<T> {
  data: T[];
  count: number;
}

export interface QueryDTO {
  page?: number;
  limit?: number;
}

export abstract class BaseService<M extends BaseEntity, D, U> {
  protected constructor(protected repository: Repository<M>) {}

  async create(data: any): Promise<M> {
    const _data = data as DeepPartial<M>;
    const new_model = this.repository.create(_data);
    const model = await this.repository.save(new_model);
    return model;
  }

  async findAll(
    where?: FindOptionsWhere<M>,
    relations?: FindOptionsRelations<M>,
  ): Promise<M[]> {
    const model = await this.repository.find({
      where,
      relations,
    });
    return model;
  }

  async findAllArchive(
    where?: FindOptionsWhere<M>,
    relations?: FindOptionsRelations<M>,
  ): Promise<M[]> {
    const model = await this.repository.find({
      withDeleted: true,
      where: { ...(where as any), deleted_at: Not(IsNull()) },
      relations,
    });
    return model;
  }

  async findAllPagination(
    query: QueryDTO & Record<string, any>,
    relations?: FindOptionsRelations<M>,
  ): Promise<PaginatedResult<M>> {
    const pageNumber = Number(query.page);
    const page = pageNumber > 0 ? pageNumber : 1;
    const limit = +(query.limit || 10);
    const skip = (page - 1) * limit;

    const { page: _, limit: __, ...filters } = query;

    const alias = 'entity';
    const qb = this.repository.createQueryBuilder(alias);

    if (relations) {
      Object.keys(relations).forEach((relation) => {
        qb.leftJoinAndSelect(`${alias}.${relation}`, relation);
      });
    }

    Object.entries(filters).forEach(([key, value]) => {
      if (key && value !== undefined && value !== null) {
        qb.andWhere(`CAST(${alias}.${key} AS TEXT) ILIKE :${key}`, {
          [key]: `%${value}%`,
        });
      }
    });

    const [data, count] = await qb.skip(skip).take(limit).getManyAndCount();

    return { data, count };
  }

  async findOne(
    id: string,
    relations?: FindOptionsRelations<M>,
  ): Promise<M | undefined> {
    const model = await this.repository.findOne({
      where: { id } as FindOptionsWhere<M>,
      relations,
    });
    if (!model)
      throw new HttpException("Couldn't find model", HttpStatus.NOT_FOUND);
    return model;
  }

  async update(id: string, data: U): Promise<M> {
    const existingModel = await this.repository.findOne({
      where: { id } as FindOptionsWhere<M>,
    });

    if (!existingModel) {
      throw new HttpException("Couldn't find model", HttpStatus.NOT_FOUND);
    }

    Object.assign(existingModel, data);

    const updatedModel = await this.repository.save(existingModel);

    if (!updatedModel)
      throw new HttpException("Couldn't find model", HttpStatus.NOT_FOUND);
    return updatedModel;
  }

  async delete(id: string): Promise<UpdateResult> {
    const model = await this.repository.softDelete(id);
    return model;
  }

  async repair(id: string): Promise<UpdateResult> {
    const model = await this.repository.restore(id);
    return model;
  }
}

