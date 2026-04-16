export interface Staff {
  id: string;
  name: string;
  role: string;
  avatar: string;
}

export interface AuditRecord {
  id: string;
  staffId: string;
  date: string;
  score: number;
  status: 'pass' | 'fail';
  interviewNotes: string;
  metrics: {
    opening: number;
    discovery: number;
    proposal: number;
    closing: number;
  };
}
