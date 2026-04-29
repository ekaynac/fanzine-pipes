export interface Tenant {
  id: number;
  name: string;
  slug: string;
  createdAt: Date;
}

export interface CreateTenantDto {
  name: string;
  slug: string;
}

export interface UpdateTenantDto {
  name?: string;
  slug?: string;
}
