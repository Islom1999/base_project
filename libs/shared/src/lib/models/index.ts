// Common data models

import { BaseEntity, PaginationMeta } from '../interfaces';
import { ID } from '../types';

// Example models - customize based on your domain
export interface User extends BaseEntity {
  email: string;
  firstName?: string;
  lastName?: string;
  isActive: boolean;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: PaginationMeta;
}

