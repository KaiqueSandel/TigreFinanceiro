CREATE TABLE `accounts` (
	`owner` text PRIMARY KEY NOT NULL,
	`revision` integer NOT NULL,
	`ledger` text NOT NULL
);
