import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core';
export const feedback = sqliteTable('feedback', {
  id:text('id').primaryKey(), created:text('created').notNull(),
  kind:text('kind').notNull(), summary:text('summary').notNull(), details:text('details').notNull(),
  contact:text('contact').notNull(), context:text('context').notNull(),
}, t => [index('feedback_created').on(t.created)]);
export const limits = sqliteTable('limits', { key:text('key').primaryKey(), count:integer('count').notNull(), expires:text('expires').notNull() });
