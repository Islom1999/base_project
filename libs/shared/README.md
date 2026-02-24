# @base/shared

Shared library containing common types, interfaces, utilities, constants, and models used across all applications in the base monorepo.

## Structure

```
libs/shared/
  ├── src/
  │   ├── lib/
  │   │   ├── types/        # TypeScript types
  │   │   ├── interfaces/   # Common interfaces
  │   │   ├── utils/        # Utility functions
  │   │   ├── constants/    # Constants
  │   │   └── models/       # Data models
  │   └── index.ts          # Public API
```

## Usage

Import from `@base/shared`:

```typescript
// Types
import { Nullable, ID, PaginationParams } from '@base/shared';

// Interfaces
import { BaseEntity, ApiResponse } from '@base/shared';

// Utils
import { isEmpty, formatDate, debounce } from '@base/shared';

// Constants
import { HTTP_STATUS, PAGINATION } from '@base/shared';

// Models
import { User, PaginatedResponse } from '@base/shared';
```

## Building

Run `nx build shared` to build the library.

## Running unit tests

Run `nx test shared` to execute the unit tests via [Jest](https://jestjs.io).
