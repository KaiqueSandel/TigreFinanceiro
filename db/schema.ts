import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core'
export const accounts = sqliteTable('accounts', {
  owner: text('owner').primaryKey(),
  revision: integer('revision').notNull(),
  ledger: text('ledger').notNull(),
})
