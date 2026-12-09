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
  {
    key: 'lecture_exchanges',
    name: 'Mutual Lecture Exchange',
    description:
      'Tracks mutual lecture swaps with original/conducted modules, acting lecturers, department linkage, and user reports.',
    version: '1.0.0',
    enabledByDefault: true,
    entryPage: 'lecture_exchanges',
  },
  {
    key: 'lecture_cancellations',
    name: 'Lecture Cancellation & Rescheduling',
    description:
      'Tracks lecture cancellations and reschedules with database batch/module autocomplete and Admin-only monthly, comparison & annual cumulative reports.',
    version: '1.0.0',
    enabledByDefault: true,
    entryPage: 'lecture_cancellations',
  },
];
