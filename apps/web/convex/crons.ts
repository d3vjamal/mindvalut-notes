import { cronJobs } from 'convex/server';
import { internal } from './_generated/api';

const crons = cronJobs();

// Auto-sync all eligible users every 15 minutes
crons.interval('notion-auto-sync', { minutes: 15 }, internal.sync.autoSyncAll);

export default crons;
