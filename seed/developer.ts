import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';
import { pool, query } from './db.ts';
import { seedPlatformModules } from './modules.ts';

export interface SystemRole {
  name: string;
  slug: string;
  description: string;
  is_system: boolean;
}

export const SYSTEM_ROLES: SystemRole[] = [
  {
    name: 'Super Admin',
    slug: 'super-admin',
    description: 'Unrestricted master platform developer access across all developer modules and permissions',
    is_system: true,
  },
  {
    name: 'Full Stack Developer',
    slug: 'developer',
    description: 'Platform core engineer with access to tasks, websites, modules, templates, themes, and releases',
    is_system: true,
  },
  {
    name: 'Support Specialist',
    slug: 'support-specialist',
    description: 'Customer help desk specialist handling live chats, tickets, contacts, and reports',
    is_system: true,
  },
  {
    name: 'Content Manager',
    slug: 'content-manager',
    description: 'Editorial manager for blogs, policies, FAQs, tutorials, updates, and notices',
    is_system: true,
  },
  {
    name: 'Finance Administrator',
    slug: 'finance-admin',
    description: 'Billing & equity administrator managing packages, purchases, payments, subscriptions, payroll, and accounting',
    is_system: true,
  },
];

export async function seedDeveloper(options: any = {}): Promise<{
  success: boolean;
  developer_id: number;
  email: string;
  role_id: number;
  roles_seeded: number;
  permissions_granted: number;
}> {
  console.log('\n======================================================');
  console.log('3. SEEDING DEVELOPER WITH FULL DEVELOPER MODULE ACCESS');
  console.log('======================================================');

  let allModulesRes = await query('SELECT id, slug, name FROM modules WHERE is_active = TRUE ORDER BY id ASC');
  if (!allModulesRes.rows || allModulesRes.rows.length === 0) {
    console.log('-> No active developer modules found in "modules"; seeding platform developer modules first...');
    await seedPlatformModules();
    allModulesRes = await query('SELECT id, slug, name FROM modules WHERE is_active = TRUE ORDER BY id ASC');
  }
  const allModules = allModulesRes.rows || [];

  console.log(`-> Upserting ${SYSTEM_ROLES.length} system developer roles into "developer_roles"...`);
  const roleMap: Record<string, number> = {};
  for (const r of SYSTEM_ROLES) {
    const res = await query(
      `INSERT INTO developer_roles (name, slug, description, is_system, is_active, updated_at)
       VALUES ($1, $2, $3, $4, TRUE, CURRENT_TIMESTAMP)
       ON CONFLICT (slug) DO UPDATE SET
         name = EXCLUDED.name,
         description = EXCLUDED.description,
         is_system = EXCLUDED.is_system,
         is_active = TRUE,
         updated_at = CURRENT_TIMESTAMP
       RETURNING id, slug`,
      [r.name, r.slug, r.description, r.is_system]
    );
    roleMap[res.rows[0].slug] = Number(res.rows[0].id);
  }

  const superAdminRoleId = roleMap['super-admin'];
  console.log(`-> Granting FULL CRUD (view/create/edit/delete) across all ${allModules.length} modules to Super Admin role (#${superAdminRoleId})...`);
  let permsCount = 0;
  for (const mod of allModules) {
    await query(
      `INSERT INTO developer_role_permissions (role_id, module_id, can_view, can_create, can_edit, can_delete, updated_at)
       VALUES ($1, $2, TRUE, TRUE, TRUE, TRUE, CURRENT_TIMESTAMP)
       ON CONFLICT (role_id, module_id) DO UPDATE SET
         can_view = TRUE,
         can_create = TRUE,
         can_edit = TRUE,
         can_delete = TRUE,
         updated_at = CURRENT_TIMESTAMP`,
      [superAdminRoleId, mod.id]
    );
    permsCount++;
  }
  console.log(`✓ Granted full permissions for ${permsCount} modules in "developer_role_permissions".`);

  const roleGrants: Record<string, string[]> = {
    developer: [
      'console', 'overview', 'notifications', 'developers', 'websites', 'creators',
      'blogs', 'themes', 'packages', 'features', 'modules', 'tasks', 'updates',
      'notices', 'notice-board', 'tutorials', 'templates', 'developer-id',
      'projects', 'apps', 'profile', 'settings',
    ],
    'support-specialist': [
      'console', 'overview', 'notifications', 'live-chats', 'chats', 'contacts',
      'support', 'reviews', 'reports', 'spams', 'leads', 'subscribers',
      'notice-board', 'facebook-messages', 'instagram-messages', 'whatsapp-messages', 'meta', 'profile',
    ],
    'content-manager': [
      'console', 'overview', 'notifications', 'blogs', 'faqs', 'notices',
      'notice-board', 'tutorials', 'policies', 'updates', 'careers', 'profile',
    ],
    'finance-admin': [
      'console', 'overview', 'notifications', 'packages', 'promos', 'purchases',
      'payments', 'subscriptions', 'payroll', 'my-salaries', 'expenses',
      'shareholders', 'investments', 'monthly-accounting', 'withdraws', 'cashflow', 'profile',
    ],
  };

  for (const [roleSlug, modSlugs] of Object.entries(roleGrants)) {
    const roleId = roleMap[roleSlug];
    if (!roleId) continue;
    for (const mod of allModules) {
      const isAllowed = modSlugs.includes(mod.slug);
      await query(
        `INSERT INTO developer_role_permissions (role_id, module_id, can_view, can_create, can_edit, can_delete, updated_at)
         VALUES ($1, $2, $3, $4, $4, $4, CURRENT_TIMESTAMP)
         ON CONFLICT (role_id, module_id) DO UPDATE SET
           can_view = EXCLUDED.can_view,
           can_create = EXCLUDED.can_create,
           can_edit = EXCLUDED.can_edit,
           can_delete = EXCLUDED.can_delete,
           updated_at = CURRENT_TIMESTAMP`,
        [roleId, mod.id, isAllowed, isAllowed]
      );
    }
  }
  console.log('✓ Synced secondary developer role permissions.');

  const name = String(options.name || process.env.DEV_NAME || 'Tanvir Ahmmed').trim();
  const email = String(options.email || process.env.DEV_EMAIL || 'tanvir004006@gmail.com').toLowerCase().trim();
  const rawPassword = String(options.password || process.env.DEV_PASSWORD || '12345678');
  const phone = String(options.phone || process.env.DEV_PHONE || '+8801700000000').trim();
  const bio = String(options.bio || options.designation || 'Platform Super Admin & Lead Architect').trim();

  console.log(`-> Ensuring developer account ${email} with Super Admin role (#${superAdminRoleId})...`);
  const existingDev = await query(
    'SELECT id, email, phone FROM developers WHERE LOWER(email) = LOWER($1) OR phone = $2 ORDER BY id ASC LIMIT 1',
    [email, phone]
  );

  let devId: number;
  if (existingDev.rows.length === 0) {
    const hashedPassword = await bcrypt.hash(rawPassword, 10);
    const insertRes = await query(
      `INSERT INTO developers (
         role_id, name, email, phone, password,
         is_active, email_verified, bio, created_at, updated_at
       ) VALUES ($1, $2, $3, $4, $5, TRUE, TRUE, $6, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
       RETURNING id`,
      [superAdminRoleId, name, email, phone, hashedPassword, bio]
    );
    devId = Number(insertRes.rows[0].id);
    console.log(`✓ Created developer account #${devId} (${email}) with full developer module access.`);
  } else {
    devId = Number(existingDev.rows[0].id);
    await query(
      `UPDATE developers
       SET role_id = $1,
           name = $2,
           email = $3,
           bio = COALESCE(NULLIF($4, ''), bio),
           is_active = TRUE,
           email_verified = TRUE,
           locked_until = NULL,
           failed_login_attempts = 0,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $5`,
      [superAdminRoleId, name, email, bio, devId]
    );
    console.log(`✓ Updated developer account #${devId} (${email}) with Super Admin full developer module access.`);
  }

  return {
    success: true,
    developer_id: devId,
    email,
    role_id: superAdminRoleId,
    roles_seeded: Object.keys(roleMap).length,
    permissions_granted: permsCount,
  };
}

const isMain =
  (typeof require !== 'undefined' && require.main === module) ||
  (typeof process !== 'undefined' &&
    Boolean(process.argv[1]) &&
    path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url)));

if (isMain) {
  seedDeveloper()
    .then((res) => {
      console.log('\nDeveloper account & full module permissions seeded successfully!', res);
      process.exit(0);
    })
    .catch((err) => {
      console.error('\n✗ Error seeding developer:', err);
      process.exit(1);
    })
    .finally(() => {
      pool.end();
    });
}
