import { prepareDatabase } from "./prepare-database";
import { loadTestEnv, TEST_DB_NAME } from "./test-env";

export default async function globalSetup(): Promise<void> {
  loadTestEnv(TEST_DB_NAME);
  await prepareDatabase();
}
