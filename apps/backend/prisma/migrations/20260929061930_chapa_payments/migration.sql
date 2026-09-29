-- AlterEnum
-- New enum values must be committed in their own migration before any
-- later statement (like a column default) can reference them.
ALTER TYPE "EscrowStatus" ADD VALUE 'pending';
ALTER TYPE "EscrowStatus" ADD VALUE 'failed';
