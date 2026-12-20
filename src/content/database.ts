export const CONTENT_DATABASE_NAME = 'content.sqlite';

// Metro resolves bundled SQLite files through require().
// eslint-disable-next-line @typescript-eslint/no-require-imports
export const contentDatabaseAssetId = require('../../assets/content.sqlite') as number;
