/**
 * School Type Presets Engine
 * Configures dynamic feature flags, terminologies, and modules for 8 school institutional types.
 */

export type SchoolType =
  | 'k12'
  | 'playschool'
  | 'senior_secondary'
  | 'residential'
  | 'coaching'
  | 'special_needs'
  | 'vocational'
  | 'trust_group';

export interface SchoolPresetConfig {
  schoolType: SchoolType;
  displayName: string;
  description: string;
  activeModules: string[];
  terminology: {
    studentLabel: string;
    studentsLabel: string;
    classLabel: string;
    teacherLabel: string;
    feeCycleLabel: string;
    evaluationLabel: string;
  };
  features: {
    hasHostel: boolean;
    hasTransport: boolean;
    hasCbtTests: boolean;
    hasHolisticReportCard: boolean;
    hasStreamSelection: boolean;
    hasTherapyTracking: boolean;
    hasPlacementTracking: boolean;
    hasMultiBranchConsolidation: boolean;
  };
}

export const SCHOOL_PRESETS: Record<SchoolType, SchoolPresetConfig> = {
  k12: {
    schoolType: 'k12',
    displayName: 'K-12 Day School (CBSE / ICSE / State)',
    description: 'Comprehensive K-12 schooling with scholastic & co-scholastic assessments, transport, and board compliance.',
    activeModules: [
      'academics',
      'students',
      'attendance',
      'timetable',
      'exams',
      'results',
      'fees',
      'transport',
      'library',
      'cbt',
      'teacher_workspace',
      'safety',
    ],
    terminology: {
      studentLabel: 'Student',
      studentsLabel: 'Students',
      classLabel: 'Class',
      teacherLabel: 'Teacher',
      feeCycleLabel: 'Quarterly',
      evaluationLabel: 'Term Assessment',
    },
    features: {
      hasHostel: false,
      hasTransport: true,
      hasCbtTests: true,
      hasHolisticReportCard: true,
      hasStreamSelection: true,
      hasTherapyTracking: false,
      hasPlacementTracking: false,
      hasMultiBranchConsolidation: false,
    },
  },
  playschool: {
    schoolType: 'playschool',
    displayName: 'Pre-Primary / Playschool / Daycare',
    description: 'Developmental milestones, daily observation journals, no formal marks, parent moments feed.',
    activeModules: ['students', 'attendance', 'health', 'parent_portal', 'fees', 'safety'],
    terminology: {
      studentLabel: 'Child',
      studentsLabel: 'Children',
      classLabel: 'Toddler Group',
      teacherLabel: 'Educator',
      feeCycleLabel: 'Monthly',
      evaluationLabel: 'Milestone Observation',
    },
    features: {
      hasHostel: false,
      hasTransport: true,
      hasCbtTests: false,
      hasHolisticReportCard: true,
      hasStreamSelection: false,
      hasTherapyTracking: false,
      hasPlacementTracking: false,
      hasMultiBranchConsolidation: false,
    },
  },
  senior_secondary: {
    schoolType: 'senior_secondary',
    displayName: 'Senior Secondary / Junior College (Grades 11-12)',
    description: 'Stream-focused (Science/Commerce/Arts), practical lab marks, board pre-exams, and competitive prep.',
    activeModules: [
      'academics',
      'students',
      'exams',
      'results',
      'cbt',
      'timetable',
      'fees',
      'teacher_workspace',
      'library',
    ],
    terminology: {
      studentLabel: 'Pupil / Scholar',
      studentsLabel: 'Scholars',
      classLabel: 'Stream & Grade',
      teacherLabel: 'Lecturer / Professor',
      feeCycleLabel: 'Semester',
      evaluationLabel: 'Pre-Board / Practical Examination',
    },
    features: {
      hasHostel: false,
      hasTransport: true,
      hasCbtTests: true,
      hasHolisticReportCard: false,
      hasStreamSelection: true,
      hasTherapyTracking: false,
      hasPlacementTracking: false,
      hasMultiBranchConsolidation: false,
    },
  },
  residential: {
    schoolType: 'residential',
    displayName: 'Residential / Boarding School',
    description: 'Hostel dormitories, mess menu, night roll-call attendance, outing gate passes, and house parents.',
    activeModules: [
      'academics',
      'students',
      'hostel',
      'mess',
      'health',
      'safety',
      'fees',
      'attendance',
      'exams',
    ],
    terminology: {
      studentLabel: 'Boarder',
      studentsLabel: 'Boarders',
      classLabel: 'Form / Class',
      teacherLabel: 'House Master / Tutor',
      feeCycleLabel: 'Annual / Term',
      evaluationLabel: 'Academic & House Review',
    },
    features: {
      hasHostel: true,
      hasTransport: false,
      hasCbtTests: true,
      hasHolisticReportCard: true,
      hasStreamSelection: true,
      hasTherapyTracking: false,
      hasPlacementTracking: false,
      hasMultiBranchConsolidation: false,
    },
  },
  coaching: {
    schoolType: 'coaching',
    displayName: 'Coaching / Test-Prep Institute',
    description: 'Batch-wise test series, rank lists, faculty payout calculation, instalment fees, and study lockers.',
    activeModules: ['academics', 'students', 'cbt', 'exams', 'fees', 'marketing_crm'],
    terminology: {
      studentLabel: 'Aspirant',
      studentsLabel: 'Aspirants',
      classLabel: 'Batch',
      teacherLabel: 'Faculty',
      feeCycleLabel: 'Instalment',
      evaluationLabel: 'Mock Test / All-India Rank',
    },
    features: {
      hasHostel: false,
      hasTransport: false,
      hasCbtTests: true,
      hasHolisticReportCard: false,
      hasStreamSelection: true,
      hasTherapyTracking: false,
      hasPlacementTracking: false,
      hasMultiBranchConsolidation: false,
    },
  },
  special_needs: {
    schoolType: 'special_needs',
    displayName: 'Special Needs / Inclusive Education School',
    description: 'IEP-centred curriculum, multi-disciplinary review meetings, and clinical therapy logs (speech, OT, physio).',
    activeModules: ['students', 'health', 'parent_portal', 'safety', 'teacher_workspace'],
    terminology: {
      studentLabel: 'Learner',
      studentsLabel: 'Learners',
      classLabel: 'Developmental Group',
      teacherLabel: 'Special Educator / Therapist',
      feeCycleLabel: 'Monthly',
      evaluationLabel: 'Quarterly IEP Review',
    },
    features: {
      hasHostel: false,
      hasTransport: true,
      hasCbtTests: false,
      hasHolisticReportCard: true,
      hasStreamSelection: false,
      hasTherapyTracking: true,
      hasPlacementTracking: false,
      hasMultiBranchConsolidation: false,
    },
  },
  vocational: {
    schoolType: 'vocational',
    displayName: 'Vocational / Skill Development Institute',
    description: 'Skill certifications, modular trade assessments, training hours, and employer placement tracking.',
    activeModules: ['academics', 'students', 'fees', 'exams', 'cbt'],
    terminology: {
      studentLabel: 'Trainee',
      studentsLabel: 'Trainees',
      classLabel: 'Trade / Course',
      teacherLabel: 'Instructor',
      feeCycleLabel: 'Per-Course',
      evaluationLabel: 'Skill Assessment / Practical Trade Test',
    },
    features: {
      hasHostel: false,
      hasTransport: false,
      hasCbtTests: true,
      hasHolisticReportCard: false,
      hasStreamSelection: false,
      hasTherapyTracking: false,
      hasPlacementTracking: true,
      hasMultiBranchConsolidation: false,
    },
  },
  trust_group: {
    schoolType: 'trust_group',
    displayName: 'Multi-Branch Trust / Educational Society',
    description: 'Consolidated reporting across branches, inter-branch student transfers, and central approvals.',
    activeModules: ['academics', 'students', 'fees', 'accounts', 'hr_lifecycle', 'management'],
    terminology: {
      studentLabel: 'Student',
      studentsLabel: 'Students',
      classLabel: 'Class',
      teacherLabel: 'Faculty',
      feeCycleLabel: 'Quarterly',
      evaluationLabel: 'Central Assessment',
    },
    features: {
      hasHostel: true,
      hasTransport: true,
      hasCbtTests: true,
      hasHolisticReportCard: true,
      hasStreamSelection: true,
      hasTherapyTracking: false,
      hasPlacementTracking: false,
      hasMultiBranchConsolidation: true,
    },
  },
};

export function getSchoolTypePreset(schoolType: SchoolType): SchoolPresetConfig {
  return SCHOOL_PRESETS[schoolType] || SCHOOL_PRESETS.k12;
}

