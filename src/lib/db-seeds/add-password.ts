// scripts/add-password.ts
import bcrypt from "bcryptjs";

import { db } from "~/server/db";

async function main() {
  const email = process.env.SEED_USER_EMAIL;
  const password = process.env.SEED_USER_PASSWORD;

  if (!email || !password) {
    throw new Error(
      "SEED_USER_EMAIL and SEED_USER_PASSWORD must be set before running this script.",
    );
  }

  // Hash the password
  const hashedPassword = await bcrypt.hash(password, 12); // Use bcrypt.hash instead of hash

  // Update the user in the database
  const user = await db.user.update({
    where: { email },
    data: { password: hashedPassword },
  });

  console.log("Password updated for user:", user.email);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
