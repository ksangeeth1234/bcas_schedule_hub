import type { FacultyType } from '../types';

export interface OfficialDepartmentSeed {
  id: string;
  code: string;
  name: string;
  shortName: string;
  hodName: string;
  hodCode: string;
  deputyHodNames: string;
}

export interface OfficialLecturerSeed {
  id: string;
  staffCode: string;
  name: string;
  departmentId: string;
  departmentName: string;
  designation: string;
  facultyType: FacultyType;
  normHours: number;
  email: string;
}

export const OFFICIAL_DEPARTMENTS: OfficialDepartmentSeed[] = [
  {
    id: 'dept_biomedical',
    code: 'BMS',
    name: 'Biomedical Science',
    shortName: 'Biomedical',
    hodName: '',
    hodCode: '',
    deputyHodNames: 'Dr. Anjali (LEC0027), Dr. Dulani (LEC0028)',
  },
  {
    id: 'dept_business',
    code: 'BM',
    name: 'Business Management',
    shortName: 'Business',
    hodName: 'Dr. Chethana',
    hodCode: 'LEC0104',
    deputyHodNames: '',
  },
  {
    id: 'dept_computing',
    code: 'CSD',
    name: 'Computing',
    shortName: 'Computing',
    hodName: 'Mr. Anis',
    hodCode: 'LEC0006',
    deputyHodNames: 'Mr. Ravindu (LEC0002), Mr. S. Moulana (LEC0069)',
  },
  {
    id: 'dept_construction',
    code: 'CBE',
    name: 'Construction & Built Environment',
    shortName: 'Construction',
    hodName: '',
    hodCode: '',
    deputyHodNames: 'Mr. Kithsiri (LEC0031)',
  },
  {
    id: 'dept_ecd',
    code: 'ECD',
    name: 'Early Childhood Development',
    shortName: 'Early Childhood',
    hodName: '',
    hodCode: '',
    deputyHodNames: '',
  },
  {
    id: 'dept_hotel',
    code: 'HM',
    name: 'Hotel Management',
    shortName: 'Hotel Mgmt',
    hodName: '',
    hodCode: '',
    deputyHodNames: 'Mr. Tashen (LEC0108)',
  },
  {
    id: 'dept_languages',
    code: 'LANG',
    name: 'Languages',
    shortName: 'Languages',
    hodName: '',
    hodCode: '',
    deputyHodNames: 'Mr. Chinthaka (LEC0047)',
  },
  {
    id: 'dept_law',
    code: 'LAW',
    name: 'Law',
    shortName: 'Law',
    hodName: '',
    hodCode: '',
    deputyHodNames: 'Ms. Rashmi (LEC0042)',
  },
  {
    id: 'dept_nursing',
    code: 'NUR',
    name: 'Nursing',
    shortName: 'Nursing',
    hodName: '',
    hodCode: '',
    deputyHodNames: '',
  },
  {
    id: 'dept_psychology',
    code: 'PSY',
    name: 'Psychology',
    shortName: 'Psychology',
    hodName: '',
    hodCode: '',
    deputyHodNames: '',
  },
  {
    id: 'dept_unassigned',
    code: 'UNASSIGNED',
    name: 'Unassigned / No Dept',
    shortName: 'Unassigned',
    hodName: '',
    hodCode: '',
    deputyHodNames: '',
  },
];

export const OFFICIAL_LECTURERS: OfficialLecturerSeed[] = [
  // Biomedical Science (3)
  { id: 'LEC0027', staffCode: 'LEC0027', name: 'Dr. Anjali', departmentId: 'dept_biomedical', departmentName: 'Biomedical Science', designation: 'Deputy HOD', facultyType: 'Internal', normHours: 48, email: 'email28@bcas.lk' },
  { id: 'LEC0028', staffCode: 'LEC0028', name: 'Dr. Dulani', departmentId: 'dept_biomedical', departmentName: 'Biomedical Science', designation: 'Deputy HOD', facultyType: 'Internal', normHours: 48, email: 'email29@bcas.lk' },
  { id: 'LEC0026', staffCode: 'LEC0026', name: 'Ms. Samitha', departmentId: 'dept_biomedical', departmentName: 'Biomedical Science', designation: 'Lecturer Cum Coordinator', facultyType: 'Internal', normHours: 64, email: 'email27@bcas.lk' },

  // Business Management (17)
  { id: 'LEC0104', staffCode: 'LEC0104', name: 'Dr. Chethana', departmentId: 'dept_business', departmentName: 'Business Management', designation: 'HOD', facultyType: 'Internal', normHours: 48, email: 'chathana@bcas.lk' },
  { id: 'LEC0017', staffCode: 'LEC0017', name: 'Ms. Jadharshani', departmentId: 'dept_business', departmentName: 'Business Management', designation: 'Senior Lecturer Cum Coordinator', facultyType: 'Internal', normHours: 64, email: 'email18@bcas.lk' },
  { id: 'LEC137', staffCode: 'LEC137', name: 'Mr.Dinesh', departmentId: 'dept_business', departmentName: 'Business Management', designation: 'Lecturer Cum Coordinator', facultyType: 'Internal', normHours: 64, email: 'email138@gmail.com' },
  { id: 'LEC0101', staffCode: 'LEC0101', name: 'Ms. Niluni', departmentId: 'dept_business', departmentName: 'Business Management', designation: 'Lecturer Cum Coordinator', facultyType: 'Internal', normHours: 64, email: 'niluni@bcas.lk' },
  { id: 'LEC0070', staffCode: 'LEC0070', name: 'Ms. Shazna', departmentId: 'dept_business', departmentName: 'Business Management', designation: 'Lecturer Cum Coordinator', facultyType: 'Internal', normHours: 64, email: 'email71@gmail.com' },
  { id: 'LEC0077', staffCode: 'LEC0077', name: 'Ms.Ayesha', departmentId: 'dept_business', departmentName: 'Business Management', designation: 'Lecturer Cum Coordinator', facultyType: 'Internal', normHours: 64, email: 'email78@bcas.lk' },
  { id: 'LEC134', staffCode: 'LEC134', name: 'Ms.Tharushika', departmentId: 'dept_business', departmentName: 'Business Management', designation: 'Lecturer Cum Coordinator', facultyType: 'Internal', normHours: 64, email: 'email136@bcas.lk' },
  { id: 'LEC0023', staffCode: 'LEC0023', name: 'Mr. Dilan', departmentId: 'dept_business', departmentName: 'Business Management', designation: 'Lecturer', facultyType: 'Visiting', normHours: 80, email: 'email24@bcas.lk' },
  { id: 'LEC0025', staffCode: 'LEC0025', name: 'Mr. Lasantha', departmentId: 'dept_business', departmentName: 'Business Management', designation: 'Lecturer', facultyType: 'Visiting', normHours: 80, email: 'email26@bcas.lk' },
  { id: 'LEC142', staffCode: 'LEC142', name: 'Mr. Sasanka', departmentId: 'dept_business', departmentName: 'Business Management', designation: 'Lecturer', facultyType: 'Visiting', normHours: 80, email: 'email143@bcas.lk' },
  { id: 'LEC0024', staffCode: 'LEC0024', name: 'Mr. Sudesh', departmentId: 'dept_business', departmentName: 'Business Management', designation: 'Lecturer', facultyType: 'Visiting', normHours: 80, email: 'email25@bcas.lk' },
  { id: 'LEC0080', staffCode: 'LEC0080', name: 'Mr. Tharaka', departmentId: 'dept_business', departmentName: 'Business Management', designation: 'Lecturer', facultyType: 'Visiting', normHours: 80, email: 'email80@bcas.lk' },
  { id: 'LEC0083', staffCode: 'LEC0083', name: 'Mr. Tharaka Soysa', departmentId: 'dept_business', departmentName: 'Business Management', designation: 'Lecturer', facultyType: 'Visiting', normHours: 80, email: 'email83@bcas.lk' },
  { id: 'LEC0082', staffCode: 'LEC0082', name: 'Mr. Vinod', departmentId: 'dept_business', departmentName: 'Business Management', designation: 'Lecturer', facultyType: 'Visiting', normHours: 80, email: 'email82@bcas.lk' },
  { id: 'LEC0021', staffCode: 'LEC0021', name: 'Mr.Harendra', departmentId: 'dept_business', departmentName: 'Business Management', designation: 'Lecturer', facultyType: 'Visiting', normHours: 80, email: 'email22@bcas.lk' },
  { id: 'LEC0084', staffCode: 'LEC0084', name: 'Ms. Nipunika', departmentId: 'dept_business', departmentName: 'Business Management', designation: 'Lecturer', facultyType: 'Visiting', normHours: 80, email: 'email84@bcas.lk' },
  { id: 'LEC0081', staffCode: 'LEC0081', name: 'Prof. Thakshila', departmentId: 'dept_business', departmentName: 'Business Management', designation: 'Lecturer', facultyType: 'Visiting', normHours: 80, email: 'email81@bcas.lk' },

  // Computing (16)
  { id: 'LEC0006', staffCode: 'LEC0006', name: 'Mr. Anis', departmentId: 'dept_computing', departmentName: 'Computing', designation: 'HOD', facultyType: 'Internal', normHours: 48, email: 'email5@bcas.lk' },
  { id: 'LEC0002', staffCode: 'LEC0002', name: 'Mr. Ravindu', departmentId: 'dept_computing', departmentName: 'Computing', designation: 'Deputy HOD', facultyType: 'Internal', normHours: 48, email: 'email1@bcas.lk' },
  { id: 'LEC0069', staffCode: 'LEC0069', name: 'Mr. S. Moulana', departmentId: 'dept_computing', departmentName: 'Computing', designation: 'Deputy HOD', facultyType: 'Internal', normHours: 48, email: 'email70@bcas.lk' },
  { id: 'LEC0009', staffCode: 'LEC0009', name: 'Ms. Ayeshwery Samarakoon', departmentId: 'dept_computing', departmentName: 'Computing', designation: 'Lecturer Cum Coordinator', facultyType: 'Internal', normHours: 64, email: 'email9@bcas.lk' },
  { id: 'LEC0013', staffCode: 'LEC0013', name: 'Ms. Maleesha', departmentId: 'dept_computing', departmentName: 'Computing', designation: 'Lecturer Cum Coordinator', facultyType: 'Internal', normHours: 64, email: 'email14@bcas.lk' },
  { id: 'LEC0008', staffCode: 'LEC0008', name: 'Ms. Menu', departmentId: 'dept_computing', departmentName: 'Computing', designation: 'Lecturer Cum Coordinator', facultyType: 'Internal', normHours: 64, email: 'email8@bcas.lk' },
  { id: 'LEC0007', staffCode: 'LEC0007', name: 'Ms. Pramodi Thilakarathne', departmentId: 'dept_computing', departmentName: 'Computing', designation: 'Assistant Lecturer Cum Coordinator', facultyType: 'Internal', normHours: 64, email: 'email7@bcas.lk' },
  { id: 'LEC0010', staffCode: 'LEC0010', name: 'Ms. Sandali Bhagya', departmentId: 'dept_computing', departmentName: 'Computing', designation: 'Assistant Lecturer Cum Coordinator', facultyType: 'Internal', normHours: 64, email: 'email10@bcas.lk' },
  { id: 'LEC0003', staffCode: 'LEC0003', name: 'Mr. Ramesh', departmentId: 'dept_computing', departmentName: 'Computing', designation: 'Lecturer', facultyType: 'Internal', normHours: 80, email: 'email2@bcas.lk' },
  { id: 'LEC0005', staffCode: 'LEC0005', name: 'Mr. Tharinda Kaushalya', departmentId: 'dept_computing', departmentName: 'Computing', designation: 'Lecturer', facultyType: 'Internal', normHours: 80, email: 'email4@bcas.lk' },
  { id: 'LEC145', staffCode: 'LEC145', name: 'Ms Kaushani', departmentId: 'dept_computing', departmentName: 'Computing', designation: 'Lecturer', facultyType: 'Internal', normHours: 80, email: 'email146@bcas.lk' },
  { id: 'LEC0103', staffCode: 'LEC0103', name: 'Ms. Bhagya', departmentId: 'dept_computing', departmentName: 'Computing', designation: 'Lecturer', facultyType: 'Internal', normHours: 80, email: 'bhagya.b@bcas.lk' },
  { id: 'LEC0012', staffCode: 'LEC0012', name: 'Ms. Nadeesha Hansani', departmentId: 'dept_computing', departmentName: 'Computing', designation: 'Lecturer', facultyType: 'Internal', normHours: 80, email: 'email13@bcas.lk' },
  { id: 'LEC0107', staffCode: 'LEC0107', name: 'Ms. Mohana', departmentId: 'dept_computing', departmentName: 'Computing', designation: 'Assistant Lecturer', facultyType: 'Internal', normHours: 80, email: 'mohana@bcas.lk' },
  { id: 'LEC0014', staffCode: 'LEC0014', name: 'Ms.Uvindya', departmentId: 'dept_computing', departmentName: 'Computing', designation: 'Assistant Lecturer', facultyType: 'Internal', normHours: 80, email: 'email15@bcas.lk' },
  { id: 'LEC130', staffCode: 'LEC130', name: 'Mr. Vinod', departmentId: 'dept_computing', departmentName: 'Computing', designation: 'Lecturer', facultyType: 'Visiting', normHours: 80, email: 'email131@bcas.lk' },

  // Construction & Built Environment (16)
  { id: 'LEC0031', staffCode: 'LEC0031', name: 'Mr. Kithsiri', departmentId: 'dept_construction', departmentName: 'Construction & Built Environment', designation: 'Deputy HOD', facultyType: 'Internal', normHours: 48, email: 'email32@bcas.lk' },
  { id: 'LEC0105', staffCode: 'LEC0105', name: 'Ms. Hasara', departmentId: 'dept_construction', departmentName: 'Construction & Built Environment', designation: 'Lecturer Cum Coordinator', facultyType: 'Internal', normHours: 64, email: 'hasara@bcas.lk' },
  { id: 'LEC0071', staffCode: 'LEC0071', name: 'Ms. Hiruni', departmentId: 'dept_construction', departmentName: 'Construction & Built Environment', designation: 'Lecturer Cum Coordinator', facultyType: 'Internal', normHours: 64, email: 'email72@bcas.lk' },
  { id: 'LEC0032', staffCode: 'LEC0032', name: 'Ms. Rushmika Ebenezer', departmentId: 'dept_construction', departmentName: 'Construction & Built Environment', designation: 'Lecturer Cum Coordinator', facultyType: 'Internal', normHours: 64, email: 'email33@bcas.lk' },
  { id: 'LEC133', staffCode: 'LEC133', name: 'Ms.Shafroon', departmentId: 'dept_construction', departmentName: 'Construction & Built Environment', designation: 'Assistant Lecturer Cum Coordinator', facultyType: 'Internal', normHours: 64, email: 'email135@bcas.lk' },
  { id: 'LEC0093', staffCode: 'LEC0093', name: 'Mr. Harsha', departmentId: 'dept_construction', departmentName: 'Construction & Built Environment', designation: 'Lecturer', facultyType: 'Internal', normHours: 80, email: 'email94@bcas.lk' },
  { id: 'LEC0041', staffCode: 'LEC0041', name: 'Mr. Chathuranga', departmentId: 'dept_construction', departmentName: 'Construction & Built Environment', designation: 'Lecturer', facultyType: 'Visiting', normHours: 80, email: 'email42@bcas.lk' },
  { id: 'LEC0040', staffCode: 'LEC0040', name: 'Mr. Hasni', departmentId: 'dept_construction', departmentName: 'Construction & Built Environment', designation: 'Lecturer', facultyType: 'Visiting', normHours: 80, email: 'email41@bcas.lk' },
  { id: 'LEC139', staffCode: 'LEC139', name: 'Mr. Kusal', departmentId: 'dept_construction', departmentName: 'Construction & Built Environment', designation: 'Lecturer', facultyType: 'Visiting', normHours: 80, email: 'email140@bcas.lk' },
  { id: 'LEC0034', staffCode: 'LEC0034', name: 'Mr. Mayuran', departmentId: 'dept_construction', departmentName: 'Construction & Built Environment', designation: 'Lecturer', facultyType: 'Visiting', normHours: 80, email: 'email35@bcas.lk' },
  { id: 'LEC0039', staffCode: 'LEC0039', name: 'Mr. Tharindu Dilshan', departmentId: 'dept_construction', departmentName: 'Construction & Built Environment', designation: 'Lecturer', facultyType: 'Visiting', normHours: 80, email: 'email40@bcas.lk' },
  { id: 'LEC0074', staffCode: 'LEC0074', name: 'Ms. Anupama Nipuni', departmentId: 'dept_construction', departmentName: 'Construction & Built Environment', designation: 'Lecturer', facultyType: 'Visiting', normHours: 80, email: 'email74@bcas.lk' },
  { id: 'LEC0037', staffCode: 'LEC0037', name: 'Ms. Ashcharya', departmentId: 'dept_construction', departmentName: 'Construction & Built Environment', designation: 'Lecturer', facultyType: 'Visiting', normHours: 80, email: 'email38@bcas.lk' },
  { id: 'LEC0038', staffCode: 'LEC0038', name: 'Ms. Chamini', departmentId: 'dept_construction', departmentName: 'Construction & Built Environment', designation: 'Lecturer', facultyType: 'Visiting', normHours: 80, email: 'email39@bcas.lk' },
  { id: 'LEC0035', staffCode: 'LEC0035', name: 'Ms. Nipuni', departmentId: 'dept_construction', departmentName: 'Construction & Built Environment', designation: 'Lecturer', facultyType: 'Visiting', normHours: 80, email: 'email36@bcas.lk' },
  { id: 'LEC0075', staffCode: 'LEC0075', name: 'Ms. Tharangani', departmentId: 'dept_construction', departmentName: 'Construction & Built Environment', designation: 'Lecturer', facultyType: 'Visiting', normHours: 80, email: 'email76@bcas.lk' },

  // Early Childhood Development (2)
  { id: 'LEC0048', staffCode: 'LEC0048', name: 'Ms. Nayomi', departmentId: 'dept_ecd', departmentName: 'Early Childhood Development', designation: 'Lecturer Cum Coordinator', facultyType: 'Internal', normHours: 64, email: 'email49@bcas.lk' },
  { id: 'LEC0092', staffCode: 'LEC0092', name: 'Ms. Shani', departmentId: 'dept_ecd', departmentName: 'Early Childhood Development', designation: 'Lecturer Cum Coordinator', facultyType: 'Internal', normHours: 64, email: 'email93@bcas.lk' },

  // Hotel Management (9)
  { id: 'LEC0108', staffCode: 'LEC0108', name: 'Mr. Tashen', departmentId: 'dept_hotel', departmentName: 'Hotel Management', designation: 'Deputy HOD', facultyType: 'Internal', normHours: 48, email: 'tashen@bcas.lk' },
  { id: 'LEC0058', staffCode: 'LEC0058', name: 'Ms. Alokani', departmentId: 'dept_hotel', departmentName: 'Hotel Management', designation: 'Lecturer Cum Coordinator', facultyType: 'Internal', normHours: 64, email: 'email59@bcas.lk' },
  { id: 'LEC0054', staffCode: 'LEC0054', name: 'Ms. Semini', departmentId: 'dept_hotel', departmentName: 'Hotel Management', designation: 'Lecturer Cum Coordinator', facultyType: 'Internal', normHours: 64, email: 'email55@bcas.lk' },
  { id: 'LEC0059', staffCode: 'LEC0059', name: 'Chef Nandasri', departmentId: 'dept_hotel', departmentName: 'Hotel Management', designation: 'Lecturer', facultyType: 'Visiting', normHours: 80, email: 'email60@bcas.lk' },
  { id: 'LEC0060', staffCode: 'LEC0060', name: 'Chef Piyadasa', departmentId: 'dept_hotel', departmentName: 'Hotel Management', designation: 'Lecturer', facultyType: 'Visiting', normHours: 80, email: 'email61@bcas.lk' },
  { id: 'LEC0061', staffCode: 'LEC0061', name: 'Chef Randeniya', departmentId: 'dept_hotel', departmentName: 'Hotel Management', designation: 'Lecturer', facultyType: 'Visiting', normHours: 80, email: 'email62@bcas.lk' },
  { id: 'LEC0022', staffCode: 'LEC0022', name: 'Mr. Amesh Neran', departmentId: 'dept_hotel', departmentName: 'Hotel Management', designation: 'Lecturer', facultyType: 'Visiting', normHours: 80, email: 'email23@bcas.lk' },
  { id: 'LEC0064', staffCode: 'LEC0064', name: 'Mr. Sujeewa', departmentId: 'dept_hotel', departmentName: 'Hotel Management', designation: 'Lecturer', facultyType: 'Visiting', normHours: 80, email: 'email65@bcas.lk' },
  { id: 'LEC0062', staffCode: 'LEC0062', name: 'Mr. Thilakasiri', departmentId: 'dept_hotel', departmentName: 'Hotel Management', designation: 'Lecturer', facultyType: 'Visiting', normHours: 80, email: 'email63@bcas.lk' },

  // Languages (7)
  { id: 'LEC0047', staffCode: 'LEC0047', name: 'Mr. Chinthaka', departmentId: 'dept_languages', departmentName: 'Languages', designation: 'Deputy HOD', facultyType: 'Internal', normHours: 48, email: 'email48@bcas.lk' },
  { id: 'LEC0046', staffCode: 'LEC0046', name: 'Ms. Disara', departmentId: 'dept_languages', departmentName: 'Languages', designation: 'Lecturer Cum Coordinator', facultyType: 'Internal', normHours: 64, email: 'email47@bcas.lk' },
  { id: 'LEC0049', staffCode: 'LEC0049', name: 'Ms. Chanuki Anjana', departmentId: 'dept_languages', departmentName: 'Languages', designation: 'Lecturer', facultyType: 'Internal', normHours: 80, email: 'email50@bcas.lk' },
  { id: 'LEC0050', staffCode: 'LEC0050', name: 'Mr. Akila', departmentId: 'dept_languages', departmentName: 'Languages', designation: 'Lecturer', facultyType: 'Visiting', normHours: 80, email: 'email51@bcas.lk' },
  { id: 'LEC0051', staffCode: 'LEC0051', name: 'Ms. Navithma', departmentId: 'dept_languages', departmentName: 'Languages', designation: 'Lecturer', facultyType: 'Visiting', normHours: 80, email: 'email52@bcas.lk' },
  { id: 'LEC0086', staffCode: 'LEC0086', name: 'Ms. Shobica', departmentId: 'dept_languages', departmentName: 'Languages', designation: 'Lecturer', facultyType: 'Visiting', normHours: 80, email: 'email87@bcas.lk' },
  { id: 'LEC0052', staffCode: 'LEC0052', name: 'Ms. Shobika', departmentId: 'dept_languages', departmentName: 'Languages', designation: 'Lecturer', facultyType: 'Visiting', normHours: 80, email: 'email53@bcas.lk' },

  // Law (7)
  { id: 'LEC0042', staffCode: 'LEC0042', name: 'Ms. Rashmi', departmentId: 'dept_law', departmentName: 'Law', designation: 'Deputy HOD', facultyType: 'Internal', normHours: 48, email: 'email43@bcas.lk' },
  { id: 'LEC0044', staffCode: 'LEC0044', name: 'Mr. Pranawan', departmentId: 'dept_law', departmentName: 'Law', designation: 'Lecturer Cum Coordinator', facultyType: 'Internal', normHours: 64, email: 'email45@bcas.lk' },
  { id: 'LEC0043', staffCode: 'LEC0043', name: 'Ms. Sajini', departmentId: 'dept_law', departmentName: 'Law', designation: 'Lecturer Cum Coordinator', facultyType: 'Internal', normHours: 64, email: 'email44@bcas.lk' },
  { id: 'EXM001', staffCode: 'EXM001', name: 'Examiner 01', departmentId: 'dept_law', departmentName: 'Law', designation: 'Lecturer', facultyType: 'Internal', normHours: 80, email: 'examiner01@bcas.lk' },
  { id: 'EXM002', staffCode: 'EXM002', name: 'Examiner 02', departmentId: 'dept_law', departmentName: 'Law', designation: 'Lecturer', facultyType: 'Internal', normHours: 80, email: 'examiner02@bcas.lk' },
  { id: 'LEC0045', staffCode: 'LEC0045', name: 'Mr. Melwin', departmentId: 'dept_law', departmentName: 'Law', designation: 'Lecturer', facultyType: 'Visiting', normHours: 80, email: 'email46@bcas.lk' },
  { id: 'LEC0076', staffCode: 'LEC0076', name: 'Ms. Chathurya', departmentId: 'dept_law', departmentName: 'Law', designation: 'Lecturer', facultyType: 'Visiting', normHours: 80, email: 'email77@bcas.lk' },

  // Nursing (1)
  { id: 'LEC0068', staffCode: 'LEC0068', name: 'Ms. Chavika', departmentId: 'dept_nursing', departmentName: 'Nursing', designation: 'Lecturer Cum Coordinator', facultyType: 'Internal', normHours: 64, email: 'email69@bcas.lk' },

  // Psychology (4)
  { id: 'LEC0065', staffCode: 'LEC0065', name: 'Ms. Indrachapa', departmentId: 'dept_psychology', departmentName: 'Psychology', designation: 'Lecturer Cum Coordinator', facultyType: 'Internal', normHours: 64, email: 'email66@bcas.lk' },
  { id: 'LEC140', staffCode: 'LEC140', name: 'Mr. Sandev', departmentId: 'dept_psychology', departmentName: 'Psychology', designation: 'Lecturer', facultyType: 'Visiting', normHours: 80, email: 'email141@bcas.lk' },
  { id: 'LEC0067', staffCode: 'LEC0067', name: 'Ms. Nethmi', departmentId: 'dept_psychology', departmentName: 'Psychology', designation: 'Lecturer', facultyType: 'Visiting', normHours: 80, email: 'email68@bcas.lk' },
  { id: 'LEC141', staffCode: 'LEC141', name: 'Ms.Radshwary', departmentId: 'dept_psychology', departmentName: 'Psychology', designation: 'Lecturer', facultyType: 'Visiting', normHours: 80, email: 'email142@bcas.lk' },

  // Unassigned / No Department (1)
  { id: 'LEC136', staffCode: 'LEC136', name: 'Prof. Ruvan', departmentId: 'dept_unassigned', departmentName: 'Unassigned / No Dept', designation: 'Professor', facultyType: 'Internal', normHours: 48, email: 'email137@bcas.lk' },
];
