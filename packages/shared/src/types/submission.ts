export type SubmissionStatus = 'DRAFT' | 'IN_REVIEW' | 'ACCEPTED' | 'REJECTED';
export type PublicationType = 'PRINT' | 'WEBSITE';

export interface Submission {
  id: number;
  tenantId: number;
  issueId: number;
  title: string;
  authorName: string;
  contentHtml: string | null;
  originalFileKey: string | null;
  status: SubmissionStatus;
  publicationType: PublicationType | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateSubmissionDto {
  issueId: number;
  title: string;
  authorName: string;
  contentHtml?: string;
}

export interface UpdateSubmissionDto {
  title?: string;
  authorName?: string;
  contentHtml?: string;
  status?: SubmissionStatus;
  publicationType?: PublicationType | null;
}

export interface SubmissionWithReviewStats extends Submission {
  reviewCount: number;
  averageRating: number | null;
}

export interface BatchUploadResult {
  successful: Array<{
    filename: string;
    submissionId: number;
  }>;
  failed: Array<{
    filename: string;
    error: string;
  }>;
}
