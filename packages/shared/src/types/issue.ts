export type IssueStatus = 'DRAFT' | 'ACTIVE' | 'CLOSED';

export interface Issue {
  id: number;
  tenantId: number;
  title: string;
  status: IssueStatus;
  coverImageKey: string | null;
  createdAt: Date;
}

export interface CreateIssueDto {
  title: string;
}

export interface UpdateIssueDto {
  title?: string;
  status?: IssueStatus;
  coverImageKey?: string | null;
}

export interface IssueWithSubmissionCount extends Issue {
  submissionCount: number;
}
