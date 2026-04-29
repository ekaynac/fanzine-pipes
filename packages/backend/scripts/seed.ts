import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import 'dotenv/config';

// Create database connection
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '3312', 10),
  database: process.env.DB_NAME || 'mevzular_fms',
  user: process.env.DB_USER || 'mevzular',
  password: process.env.DB_PASSWORD || 'mevzular123',
  waitForConnections: true,
  connectionLimit: 10,
});

interface Tenant {
  id?: number;
  name: string;
  slug: string;
}

interface User {
  email: string;
  password: string;
  role: 'FANZINE_ADMIN' | 'EDITOR';
}

interface Issue {
  title: string;
  status: 'DRAFT' | 'ACTIVE' | 'CLOSED';
}

interface Submission {
  title: string;
  authorName: string;
  contentHtml: string;
  status: 'DRAFT' | 'IN_REVIEW' | 'ACCEPTED' | 'REJECTED';
}

// Sample tenants data (Turkish fanzine magazines)
const tenants: Tenant[] = [
  { name: 'Edebiyat Dergisi', slug: 'edebiyat-dergisi' },
  { name: 'Bilim Kurgu Fanzin', slug: 'bilim-kurgu' },
  { name: 'Şiir Atölyesi', slug: 'siir-atolyesi' },
  { name: 'Kültür Sanat', slug: 'kultur-sanat' },
  { name: 'Genç Kalemler', slug: 'genc-kalemler' },
];

// Sample users per tenant (will be created for each tenant)
const usersTemplate: User[] = [
  { email: 'admin@{slug}.com', password: 'admin123', role: 'FANZINE_ADMIN' },
  { email: 'editor1@{slug}.com', password: 'editor123', role: 'EDITOR' },
  { email: 'editor2@{slug}.com', password: 'editor123', role: 'EDITOR' },
];

// Sample issues per tenant
const issuesTemplate: Issue[] = [
  { title: 'Sayı 1 - Bahar 2024', status: 'CLOSED' },
  { title: 'Sayı 2 - Yaz 2024', status: 'ACTIVE' },
];

// Sample submissions
const submissionsTemplate: Submission[] = [
  {
    title: 'Gece Yarısı Rüyaları',
    authorName: 'Ahmet Yılmaz',
    contentHtml: '<h1>Gece Yarısı Rüyaları</h1><p>Karanlık bir gecede, yıldızlar altında yürüyordum...</p><p>Rüzgar hafifçe esiyordu ve yapraklar dans ediyordu...</p>',
    status: 'ACCEPTED',
  },
  {
    title: 'Mavi Denizin Şarkısı',
    authorName: 'Zeynep Kaya',
    contentHtml: '<h1>Mavi Denizin Şarkısı</h1><p>Dalgalar kıyıya vuruyor, köpükler dans ediyor...</p><p>Martılar gökyüzünde süzülüyor...</p>',
    status: 'IN_REVIEW',
  },
  {
    title: 'Sonbahar Yaprakları',
    authorName: 'Mehmet Demir',
    contentHtml: '<h1>Sonbahar Yaprakları</h1><p>Sarı, kırmızı, turuncu... Yapraklar yere düşüyor...</p>',
    status: 'DRAFT',
  },
  {
    title: 'Uzak Galaksiler',
    authorName: 'Elif Özcan',
    contentHtml: '<h1>Uzak Galaksiler</h1><p>Uzayın derinliklerinde, bilinmeyen dünyalar var...</p><p>Yıldızlar arası yolculuk başlıyor...</p>',
    status: 'REJECTED',
  },
];

async function checkExists(table: string, column: string, value: string): Promise<number | null> {
  const [rows] = await pool.execute<mysql.RowDataPacket[]>(
    `SELECT id FROM ${table} WHERE ${column} = ?`,
    [value]
  );
  return rows.length > 0 ? rows[0].id : null;
}

async function seedTenants(): Promise<Map<string, number>> {
  const tenantIds = new Map<string, number>();

  for (const tenant of tenants) {
    let tenantId = await checkExists('tenants', 'slug', tenant.slug);

    if (!tenantId) {
      const [result] = await pool.execute<mysql.ResultSetHeader>(
        'INSERT INTO tenants (name, slug) VALUES (?, ?)',
        [tenant.name, tenant.slug]
      );
      tenantId = result.insertId;
      console.log(`✓ Created tenant: ${tenant.name} (ID: ${tenantId})`);
    } else {
      console.log(`- Tenant already exists: ${tenant.name} (ID: ${tenantId})`);
    }

    tenantIds.set(tenant.slug, tenantId);
  }

  return tenantIds;
}

async function seedUsers(tenantIds: Map<string, number>): Promise<void> {
  const passwordHash = await bcrypt.hash('admin123', 10);
  const editorPasswordHash = await bcrypt.hash('editor123', 10);

  for (const [slug, tenantId] of tenantIds) {
    for (const userTemplate of usersTemplate) {
      const email = userTemplate.email.replace('{slug}', slug.replace(/-/g, ''));
      const hash = userTemplate.role === 'FANZINE_ADMIN' ? passwordHash : editorPasswordHash;

      const existingId = await checkExists('users', 'email', email);

      if (!existingId) {
        await pool.execute(
          'INSERT INTO users (tenant_id, email, password_hash, role, invitation_accepted_at) VALUES (?, ?, ?, ?, NOW())',
          [tenantId, email, hash, userTemplate.role]
        );
        console.log(`  ✓ Created user: ${email} (${userTemplate.role})`);
      } else {
        console.log(`  - User already exists: ${email}`);
      }
    }
  }
}

async function seedIssues(tenantIds: Map<string, number>): Promise<Map<string, number[]>> {
  const issueIds = new Map<string, number[]>();

  for (const [slug, tenantId] of tenantIds) {
    const ids: number[] = [];

    for (const issueTemplate of issuesTemplate) {
      const title = `${issueTemplate.title}`;

      // Check if issue exists by title and tenant
      const [existing] = await pool.execute<mysql.RowDataPacket[]>(
        'SELECT id FROM issues WHERE tenant_id = ? AND title = ?',
        [tenantId, title]
      );

      if (existing.length === 0) {
        const [result] = await pool.execute<mysql.ResultSetHeader>(
          'INSERT INTO issues (tenant_id, title, status) VALUES (?, ?, ?)',
          [tenantId, title, issueTemplate.status]
        );
        ids.push(result.insertId);
        console.log(`  ✓ Created issue: ${title} (${issueTemplate.status})`);
      } else {
        ids.push(existing[0].id);
        console.log(`  - Issue already exists: ${title}`);
      }
    }

    issueIds.set(slug, ids);
  }

  return issueIds;
}

async function seedSubmissions(tenantIds: Map<string, number>, issueIds: Map<string, number[]>): Promise<void> {
  for (const [slug, tenantId] of tenantIds) {
    const issues = issueIds.get(slug) || [];
    if (issues.length === 0) continue;

    // Add submissions to the first (closed) issue
    const closedIssueId = issues[0];

    for (const submission of submissionsTemplate) {
      // Check if submission exists by title and issue
      const [existing] = await pool.execute<mysql.RowDataPacket[]>(
        'SELECT id FROM submissions WHERE issue_id = ? AND title = ?',
        [closedIssueId, submission.title]
      );

      if (existing.length === 0) {
        await pool.execute(
          'INSERT INTO submissions (tenant_id, issue_id, title, author_name, content_html, status) VALUES (?, ?, ?, ?, ?, ?)',
          [tenantId, closedIssueId, submission.title, submission.authorName, submission.contentHtml, submission.status]
        );
        console.log(`    ✓ Created submission: ${submission.title}`);
      } else {
        console.log(`    - Submission already exists: ${submission.title}`);
      }
    }

    // Add a couple of submissions to the active issue
    if (issues.length > 1) {
      const activeIssueId = issues[1];
      const activeSubmissions = [
        {
          title: 'Yeni Ufuklar',
          authorName: 'Can Yücel',
          contentHtml: '<h1>Yeni Ufuklar</h1><p>Geleceğe doğru adımlar atıyoruz...</p>',
          status: 'IN_REVIEW' as const,
        },
        {
          title: 'Sabah Güneşi',
          authorName: 'Ayşe Türk',
          contentHtml: '<h1>Sabah Güneşi</h1><p>Her yeni gün bir umuttur...</p>',
          status: 'DRAFT' as const,
        },
      ];

      for (const submission of activeSubmissions) {
        const [existing] = await pool.execute<mysql.RowDataPacket[]>(
          'SELECT id FROM submissions WHERE issue_id = ? AND title = ?',
          [activeIssueId, submission.title]
        );

        if (existing.length === 0) {
          await pool.execute(
            'INSERT INTO submissions (tenant_id, issue_id, title, author_name, content_html, status) VALUES (?, ?, ?, ?, ?, ?)',
            [tenantId, activeIssueId, submission.title, submission.authorName, submission.contentHtml, submission.status]
          );
          console.log(`    ✓ Created submission: ${submission.title}`);
        } else {
          console.log(`    - Submission already exists: ${submission.title}`);
        }
      }
    }
  }
}

async function main(): Promise<void> {
  console.log('='.repeat(50));
  console.log('Mevzular FMS - Database Seed Script');
  console.log('='.repeat(50));
  console.log('');

  try {
    // Test connection
    const connection = await pool.getConnection();
    console.log('✓ Connected to database');
    connection.release();

    // Seed tenants
    console.log('\n[1/4] Seeding tenants...');
    const tenantIds = await seedTenants();

    // Seed users
    console.log('\n[2/4] Seeding users...');
    await seedUsers(tenantIds);

    // Seed issues
    console.log('\n[3/4] Seeding issues...');
    const issueIds = await seedIssues(tenantIds);

    // Seed submissions
    console.log('\n[4/4] Seeding submissions...');
    await seedSubmissions(tenantIds, issueIds);

    console.log('\n' + '='.repeat(50));
    console.log('✓ Seed completed successfully!');
    console.log('='.repeat(50));
    console.log('\nSummary:');
    console.log(`  - ${tenants.length} tenants`);
    console.log(`  - ${tenants.length * usersTemplate.length} users`);
    console.log(`  - ${tenants.length * issuesTemplate.length} issues`);
    console.log(`  - ${tenants.length * (submissionsTemplate.length + 2)} submissions`);
    console.log('');

  } catch (error) {
    console.error('Error seeding database:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

main();
