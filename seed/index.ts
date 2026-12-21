import path from 'path';
import { fileURLToPath } from 'url';
import { uploadTables } from './tables.ts';
import { seedModules } from './modules.ts';
import { seedDeveloper } from './developer.ts';
import { seedThemes } from './themes.ts';
import { seedModularThemes } from './modularThemes.ts';
import { seedAddonPackages } from './addons.ts';
import { pool } from './db.ts';

export async function runAllSeeds(options: any = {}): Promise<{
  success: boolean;
  duration_seconds: number;
  results: Record<string, any>;
}> {
  const startTime = Date.now();
  console.log('\n================================================================');
  console.log('🚀 STARTING DATABASE TABLES, MODULES & DEVELOPER SETUP');
  console.log('================================================================');

  const results: Record<string, any> = {};

  try {
    results.tables = await uploadTables();
    results.modules = await seedModules();
    results.addons = await seedAddonPackages();
    results.themes = await seedThemes();
    results.modularThemes = await seedModularThemes();
    results.developer = await seedDeveloper(options);

    const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);
    console.log('\n================================================================');
    console.log(`🎉 SYSTEM SETUP COMPLETED SUCCESSFULLY in ${elapsed}s!`);
    console.log('================================================================');
    console.log(`- Database Tables Verified:     ${results.tables.total_tables}`);
    console.log(`- Platform Developer Modules:   ${results.modules.platform_modules_seeded} (Total: ${results.modules.platform_modules_total})`);
    console.log(`- Website Control Modules:      ${results.modules.control_modules_seeded} (Total: ${results.modules.control_modules_total})`);
    console.log(`- Starter Themes & Pages:       ${results.themes.themes_seeded} themes, ${results.themes.pages_seeded} pages`);
    console.log(`- Modular Starter Theme:        theme #${results.modularThemes.theme_id} (${results.modularThemes.files_seeded} template files)`);
    console.log(`- Developer Admin Account:      ${results.developer.email} (${results.developer.roles_seeded} roles, ${results.developer.permissions_granted} full module perms)`);
    console.log('================================================================\n');

    return {
      success: true,
      duration_seconds: parseFloat(elapsed),
      results,
    };
  } catch (error) {
    console.error('\n❌ SYSTEM SETUP FAILED:', error);
    throw error;
  }
}

const isMain =
  (typeof require !== 'undefined' && require.main === module) ||
  (typeof process !== 'undefined' &&
    Boolean(process.argv[1]) &&
    path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url)));

if (isMain) {
  runAllSeeds()
    .then(() => {
      process.exit(0);
    })
    .catch((err) => {
      console.error('Fatal setup error:', err);
      process.exit(1);
    })
    .finally(() => {
      pool.end();
    });
}
