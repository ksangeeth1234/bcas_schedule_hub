import type { AppPageId } from '../core/types';

export interface ScheduleHubModuleDefinition {
  key: string;
  name: string;
  description: string;
  version: string;
  enabledByDefault: boolean;
  entryPage: AppPageId;
}

/**
 * Modular registry allowing future BCAS ScheduleHub modules (e.g., Timetable Allocation,
 * Exam Invigilation, Room Booking) to plug into the platform without altering core infrastructure.
 */
export const SCHEDULEHUB_MODULES: ScheduleHubModuleDefinition[] = [
  {
    key: 'late_arrivals',
    name: 'Lecturer Late Arrival Management',
    description:
      'Active phase-1 module for tracking lecture start delays, smart lecturer registration, and departmental analytics.',
    version: '1.0.0',
    enabledByDefault: true,
    entryPage: 'late_arrivals',
  },
];
