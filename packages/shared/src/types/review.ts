export interface Review {
  id: number;
  submissionId: number;
  userId: number;
  rating: number;
  comment: string | null;
  createdAt: Date;
}

export interface CreateReviewDto {
  submissionId: number;
  rating: number;
  comment?: string;
}

export interface UpdateReviewDto {
  rating?: number;
  comment?: string;
}

export interface ReviewWithUser extends Review {
  userEmail: string;
}

export interface ReviewStats {
  submissionId: number;
  totalReviews: number;
  averageRating: number;
  ratings: {
    1: number;
    2: number;
    3: number;
    4: number;
    5: number;
  };
}
