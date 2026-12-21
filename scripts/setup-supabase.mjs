import { createClient } from "@supabase/supabase-js";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

function loadEnv() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) {
    throw new Error(".env.local not found. Please create it from .env.example first.");
  }
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const val = trimmed.slice(eqIndex + 1).trim();
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

async function main() {
  loadEnv();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
  }

  const supabase = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // 1. Ensure storage buckets exist
  const buckets = [
    {
      id: "qr-logos",
      public: true,
      fileSizeLimit: 5242880,
      allowedMimeTypes: ["image/png", "image/jpeg", "image/webp", "image/svg+xml"],
    },
    {
      id: "print-templates",
      public: true,
      fileSizeLimit: 20971520,
      allowedMimeTypes: ["image/png", "image/jpeg", "image/webp"],
    },
  ];

  for (const bucket of buckets) {
    const { error } = await supabase.storage.createBucket(bucket.id, {
      public: bucket.public,
      fileSizeLimit: bucket.fileSizeLimit,
      allowedMimeTypes: bucket.allowedMimeTypes,
    });
    if (error && !error.message.toLowerCase().includes("already exists")) {
      console.warn(`Bucket ${bucket.id} notice:`, error.message);
    } else {
      console.log(`✓ Storage bucket ready: ${bucket.id}`);
    }
  }

  // 2. Verify schema exists
  const { error: schemaError } = await supabase.from("admin_users").select("id").limit(1);
  if (schemaError) {
    console.error(
      "\n⚠ Database tables not created yet!\n" +
        "Open Supabase Dashboard -> SQL Editor -> New Query, paste contents of:\n" +
        "  supabase/migrations/0001_initial_schema.sql\n" +
        "and click Run. Then re-run: npm run setup:admin\n"
    );
    process.exit(1);
  }

  // 3. Create or promote first admin user
  const rl = readline.createInterface({ input, output });
  try {
    const emailArg = process.argv[2];
    const passwordArg = process.argv[3];
    const nameArg = process.argv[4];

    const email = (emailArg || (await rl.question("Admin Email: "))).trim().toLowerCase();
    const password = passwordArg || (await rl.question("Admin Password (min 8 chars): "));
    const fullName = (nameArg || (await rl.question("Admin Name (default: Admin): "))).trim() || "Admin";

    if (!email || !password || password.length < 8) {
      throw new Error("Please provide a valid email and a password of at least 8 characters.");
    }

    const { data: listData, error: listError } = await supabase.auth.admin.listUsers();
    if (listError) throw listError;

    let user = listData.users.find((u) => u.email?.toLowerCase() === email);

    if (!user) {
      const { data: created, error: createError } = await supabase.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName },
      });
      if (createError) throw createError;
      user = created.user;
      console.log(`✓ Created Supabase Auth user: ${email}`);
    } else {
      const { error: updateError } = await supabase.auth.admin.updateUserById(user.id, {
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName },
      });
      if (updateError) throw updateError;
      console.log(`✓ Updated existing Auth user password: ${email}`);
    }

    const { error: adminError } = await supabase.from("admin_users").upsert({
      id: user.id,
      email,
      full_name: fullName,
      role: "owner",
    });
    if (adminError) throw adminError;

    console.log(`\n✓ Admin account ready! Sign in at http://localhost:3000/login`);
    console.log(`  Email: ${email}`);
  } finally {
    rl.close();
  }
}

main().catch((err) => {
  console.error("Setup failed:", err.message || err);
  process.exit(1);
});
