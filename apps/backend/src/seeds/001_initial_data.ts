/**
 * @file seeds/001_initial_data.ts
 * @description Seeds IITH's schools, programmes, and a default admin user.
 * Based on data from iithyenagoa.edu.ng.
 */

import type { Knex } from 'knex';
import bcrypt from 'bcryptjs';

export async function seed(knex: Knex): Promise<void> {
  // ── Truncate existing data (in correct FK order) ──────────────────────────
  await knex('invoice_items').del();
  await knex('invoices').del();
  await knex('fee_structures').del();
  await knex('students').del();
  await knex('refresh_tokens').del();
  await knex('users').del();
  await knex('programmes').del();
  await knex('schools').del();

  // ── Schools ────────────────────────────────────────────────────────────────
  const [ssmtt, sset] = await knex('schools')
    .insert([
      {
        name: 'School of Social Sciences, Management & Tourism Technology',
        code: 'SSMTT',
        description:
          'Offers programmes in Public Administration, Hospitality, Accountancy, Business Administration, and Tourism Management.',
        is_active: true,
      },
      {
        name: 'School of Science and Engineering Technology',
        code: 'SSET',
        description:
          'Offers programmes in Computer Science, Fashion Design & Clothing Technology, and Electrical & Electronics Engineering.',
        is_active: true,
      },
    ])
    .returning(['id', 'name', 'code']);

  // ── Programmes ─────────────────────────────────────────────────────────────
  await knex('programmes').insert([
    // ── ND Programmes (SSMTT) ──────────────────────────────────────────────
    {
      name: 'Business Administration and Management',
      level: 'nd',
      school_id: ssmtt.id,
      duration_years: 2,
      description: 'Equips students with managerial, leadership, and entrepreneurial skills.',
      is_active: true,
    },
    {
      name: 'Tourism Management Technology',
      level: 'nd',
      school_id: ssmtt.id,
      duration_years: 2,
      description: 'Prepares students for careers in the global tourism industry.',
      is_active: true,
    },
    {
      name: 'Public Administration',
      level: 'nd',
      school_id: ssmtt.id,
      duration_years: 2,
      description: 'Develops professionals for effective governance and public sector management.',
      is_active: true,
    },
    {
      name: 'Accountancy',
      level: 'nd',
      school_id: ssmtt.id,
      duration_years: 2,
      description: 'Equips students with accounting, financial management, and business skills.',
      is_active: true,
    },
    {
      name: 'Hospitality Management Technology',
      level: 'nd',
      school_id: ssmtt.id,
      duration_years: 2,
      description: 'Focuses on service excellence and operational management in the hospitality industry.',
      is_active: true,
    },
    // ── ND Programmes (SSET) ──────────────────────────────────────────────
    {
      name: 'Computer Science',
      level: 'nd',
      school_id: sset.id,
      duration_years: 2,
      description: 'Provides foundational and practical knowledge in computing and IT.',
      is_active: true,
    },
    {
      name: 'Fashion Design and Clothing Technology',
      level: 'nd',
      school_id: sset.id,
      duration_years: 2,
      description: 'Develops creative talent and technical mastery in fashion design.',
      is_active: true,
    },
    // ── HND Programmes (SSMTT) ────────────────────────────────────────────
    {
      name: 'Hospitality Management Technology',
      level: 'hnd',
      school_id: ssmtt.id,
      duration_years: 2,
      description: 'Advanced programme focusing on strategic management in the hospitality industry.',
      is_active: true,
    },
    {
      name: 'Tourism Management Technology',
      level: 'hnd',
      school_id: ssmtt.id,
      duration_years: 2,
      description: 'Advanced programme preparing students for strategic roles in global tourism.',
      is_active: true,
    },
    // ── CVES Programmes ───────────────────────────────────────────────────
    {
      name: 'Catering and Confectioneries',
      level: 'cves',
      school_id: ssmtt.id,
      duration_years: 0,
      description: 'Professional certification in catering and confectionery arts.',
      is_active: true,
    },
    {
      name: 'Fashion Design and Clothing',
      level: 'cves',
      school_id: sset.id,
      duration_years: 0,
      description: 'Certification in fashion design and garment construction.',
      is_active: true,
    },
    {
      name: 'Makeup and Artistry',
      level: 'cves',
      school_id: ssmtt.id,
      duration_years: 0,
      description: 'Professional certification in makeup artistry.',
      is_active: true,
    },
    {
      name: 'Event Planning and Decoration',
      level: 'cves',
      school_id: ssmtt.id,
      duration_years: 0,
      description: 'Certification in event management and decoration.',
      is_active: true,
    },
    {
      name: 'Digital Photography',
      level: 'cves',
      school_id: sset.id,
      duration_years: 0,
      description: 'Certification in digital photography and photo editing.',
      is_active: true,
    },
    {
      name: 'Entrepreneurship Development',
      level: 'cves',
      school_id: ssmtt.id,
      duration_years: 0,
      description: 'Certification in entrepreneurship and business development.',
      is_active: true,
    },
    {
      name: 'Computer Appreciation',
      level: 'cves',
      school_id: sset.id,
      duration_years: 0,
      description: 'Basic computer skills and digital literacy certification.',
      is_active: true,
    },
    {
      name: 'Tour Guide Operations',
      level: 'cves',
      school_id: ssmtt.id,
      duration_years: 0,
      description: 'Certification in professional tour guiding.',
      is_active: true,
    },
    {
      name: 'Food Safety and Sanitation',
      level: 'cves',
      school_id: ssmtt.id,
      duration_years: 0,
      description: 'Certification in food safety, hygiene, and sanitation practices.',
      is_active: true,
    },
    {
      name: 'Bead Making',
      level: 'cves',
      school_id: sset.id,
      duration_years: 0,
      description: 'Certification in bead crafting and jewellery making.',
      is_active: true,
    },
    {
      name: 'Ankara Bags and Shoes Production',
      level: 'cves',
      school_id: sset.id,
      duration_years: 0,
      description: 'Certification in Ankara fabric accessories production.',
      is_active: true,
    },
    {
      name: 'Tie & Dye Fabrics',
      level: 'cves',
      school_id: sset.id,
      duration_years: 0,
      description: 'Certification in tie-dye fabric production.',
      is_active: true,
    },
    {
      name: 'Modelling',
      level: 'cves',
      school_id: ssmtt.id,
      duration_years: 0,
      description: 'Professional modelling certification.',
      is_active: true,
    },
    {
      name: 'Hair Dressing, Pedicure and Manicure',
      level: 'cves',
      school_id: ssmtt.id,
      duration_years: 0,
      description: 'Certification in hairdressing and nail care.',
      is_active: true,
    },
    {
      name: 'Plumbing and Electrical Installation',
      level: 'cves',
      school_id: sset.id,
      duration_years: 0,
      description: 'Certification in plumbing and basic electrical installation.',
      is_active: true,
    },
    {
      name: 'Welding and Fabrication',
      level: 'cves',
      school_id: sset.id,
      duration_years: 0,
      description: 'Certification in welding and metal fabrication.',
      is_active: true,
    },
  ]);

  // ── Default Admin User ─────────────────────────────────────────────────────
  // ⚠️  CHANGE THIS PASSWORD IMMEDIATELY IN PRODUCTION
  const adminPasswordHash = await bcrypt.hash('Admin@IITH2025!', 12);

  await knex('users').insert({
    email: 'admin@iithyenagoa.edu.ng',
    password_hash: adminPasswordHash,
    role: 'super_admin',
    is_email_verified: true,
    is_active: true,
  });

  // ── Bursary User ───────────────────────────────────────────────────────────
  const bursaryPasswordHash = await bcrypt.hash('Bursary@IITH2025!', 12);

  await knex('users').insert({
    email: 'bursary@iithyenagoa.edu.ng',
    password_hash: bursaryPasswordHash,
    role: 'bursary',
    is_email_verified: true,
    is_active: true,
  });

  console.log('✅  Seed data inserted successfully');
  console.log('⚠️   Default admin: admin@iithyenagoa.edu.ng / Admin@IITH2025!');
  console.log('⚠️   Default bursary: bursary@iithyenagoa.edu.ng / Bursary@IITH2025!');
  console.log('⚠️   CHANGE THESE PASSWORDS IMMEDIATELY IN PRODUCTION!');
}
