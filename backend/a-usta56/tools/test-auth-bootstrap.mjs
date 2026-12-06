import { randomBytes, randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { chmod, mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

export const TEST_PROJECT_REF = "xnhxneziasqthkhhntkv";
export const TEST_PROJECT_URL = `https://${TEST_PROJECT_REF}.supabase.co`;
const TEST_EMAIL_DOMAIN = "example.invalid";
export const ACTORS = ["customer", "mechanic", "renter", "rental_owner"];

function checkWindowsAcl(target) {
  const command = [
    "$ErrorActionPreference='Stop'",
    "$sid=[Security.Principal.WindowsIdentity]::GetCurrent().User.Value",
    "$acl=Get-Acl -LiteralPath $env:AUSTA_ACL_TARGET",
    "if (-not $acl.AreAccessRulesProtected) { throw 'ACL inheritance enabled' }",
    "$rules=@($acl.GetAccessRules($true,$true,[Security.Principal.SecurityIdentifier]))",
    "if ($rules.Count -ne 1) { throw 'Unexpected ACL entries' }",
    "$r=$rules[0]",
    "if ($r.IdentityReference.Value -ne $sid -or $r.AccessControlType -ne 'Allow' -or $r.IsInherited) { throw 'Non-owner ACL' }",
    "$full=[Security.AccessControl.FileSystemRights]::FullControl",
    "if (($r.FileSystemRights -band $full) -ne $full) { throw 'Owner lacks full control' }",
  ].join('; ');
  execFileSync('powershell.exe', ['-NoProfile','-NonInteractive','-Command',command], {
    env: {...process.env, AUSTA_ACL_TARGET:target}, stdio:'pipe', windowsHide:true,
  });
}

function protectWindowsAcl(target) {
  execFileSync('icacls.exe', [target, '/inheritance:r'], {stdio:'pipe',windowsHide:true});
  // Remove all explicit access entries, including DENY entries.
  const command = [
    "$ErrorActionPreference='Stop'",
    "$acl=Get-Acl -LiteralPath $env:AUSTA_ACL_TARGET",
    "$acl.SetAccessRuleProtection($true,$false)",
    "foreach ($r in @($acl.Access)) { [void]$acl.RemoveAccessRuleSpecific($r) }",
    "$owner=[Security.Principal.WindowsIdentity]::GetCurrent().User",
    "$acl.SetOwner($owner)",
    "$rule=New-Object System.Security.AccessControl.FileSystemAccessRule($owner,'FullControl','Allow')",
    "$acl.AddAccessRule($rule)",
    "Set-Acl -LiteralPath $env:AUSTA_ACL_TARGET -AclObject $acl",
  ].join('; ');
  execFileSync('powershell.exe', ['-NoProfile','-NonInteractive','-Command',command], {
    env: {...process.env, AUSTA_ACL_TARGET:target}, stdio:'pipe', windowsHide:true,
  });
  checkWindowsAcl(target);
}


export function validateTestEnvironment(env) {
  const url = env.AUSTA_TEST_SUPABASE_URL;
  const key = env.AUSTA_TEST_SUPABASE_SERVICE_ROLE_KEY;

  if (url !== TEST_PROJECT_URL) {
    throw new Error("AUSTA_TEST_SUPABASE_URL must exactly match the approved TEST project.");
  }
  if (typeof key !== "string" || key.length === 0) {
    throw new Error("AUSTA_TEST_SUPABASE_SERVICE_ROLE_KEY is required in the trusted server environment.");
  }

  const parts = key.split(".");
  let claims;
  try {
    if (parts.length !== 3) throw new Error();
    claims = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
  } catch {
    throw new Error("TEST service-role key must be a valid Supabase JWT for the approved project.");
  }

  if (
    claims.iss !== "supabase" ||
    claims.ref !== TEST_PROJECT_REF ||
    claims.role !== "service_role"
  ) {
    throw new Error("TEST service-role key claims do not match the approved TEST project.");
  }
  if (!Number.isFinite(claims.exp) || claims.exp <= Math.floor(Date.now() / 1000)) {
    throw new Error("TEST service-role key is expired.");
  }

  return { url, key };
}

async function removeCreatedUsers(admin, users) {
  let allRemoved = true;
  for (const user of [...users].reverse()) {
    try {
      const { error } = await admin.deleteUser(user.id);
      if (error) allRemoved = false;
    } catch {
      allRemoved = false;
    }
  }
  return allRemoved;
}

export async function bootstrapTestUsers({
  env = process.env,
  createClientFactory,
  credentialRoot = tmpdir(),
} = {}) {
  const { url, key } = validateTestEnvironment(env);
  if (typeof createClientFactory !== "function") {
    throw new Error("A Supabase client factory is required.");
  }

  const client = createClientFactory(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
  const admin = client?.auth?.admin;
  if (
    typeof admin?.createUser !== "function" ||
    typeof admin?.deleteUser !== "function"
  ) {
    throw new Error("Supabase Auth Admin API is unavailable.");
  }

  const directory = path.join(credentialRoot, `austa-v4222-${TEST_PROJECT_REF}`);
  const credentialsFile = path.join(directory, "actors.json");
  const runId = randomUUID();
  const created = [];
  let wroteCredentials = false;

  try {
    if (process.platform === 'win32') {
      if (!env.AUSTA_TEST_CREDENTIAL_ROOT || path.resolve(credentialRoot) !== path.resolve(env.AUSTA_TEST_CREDENTIAL_ROOT)) {
        throw new Error('Explicit TEST credential root required on Windows.');
      }
      checkWindowsAcl(credentialRoot);
    }
    await mkdir(directory, { recursive: true, mode: 0o700 });
    if (process.platform === 'win32') protectWindowsAcl(directory);
    else {
      await chmod(directory, 0o700);
      if ((await stat(directory)).mode & 0o077) throw new Error('Private TEST credential directory permissions are too broad.');
    }

    // Reuse only this runner's privately stored actor set on repeat invocations.
    try {
      const saved = JSON.parse(await readFile(credentialsFile, 'utf8'));
      if (saved.project_ref !== TEST_PROJECT_REF || !Array.isArray(saved.users) || saved.users.length !== ACTORS.length || ACTORS.some(actor => !saved.users.some(user => user.actor === actor && typeof user.password === 'string' && user.id))) throw new Error('Existing TEST actor manifest is invalid.');
      if (typeof admin.getUserById !== 'function') throw new Error('Supabase Auth Admin getUserById API is unavailable.');
      for (const user of saved.users) {
        const lookup = await admin.getUserById(user.id);
        if (lookup.error || lookup.data?.user?.user_metadata?.austa_v4222_test_actor !== user.actor || lookup.data?.user?.user_metadata?.austa_v4222_run_id !== saved.run_id) throw new Error('Existing TEST actor ownership could not be verified.');
      }
      if (process.platform === 'win32') checkWindowsAcl(credentialsFile);
      else if ((await stat(credentialsFile)).mode & 0o077) throw new Error('TEST credential file permissions are too broad.');
      return { runId: saved.run_id, credentialsFile, users: saved.users.map(({ id, actor }) => ({ id, actor })) };
    } catch (error) {
      if (error?.code !== 'ENOENT') throw error;
    }

    for (const actor of ACTORS) {
      const email = `v4222.${runId}.${actor}@${TEST_EMAIL_DOMAIN}`;
      const password = randomBytes(32).toString("base64url");
      const { data, error } = await admin.createUser({
        email,
        password,
        email_confirm: true,
        // User metadata is only a test label. No app_metadata or role claim is set.
        user_metadata: {
          austa_v4222_run_id: runId,
          austa_v4222_test_actor: actor,
        },
      });

      if (error || !data?.user?.id) {
        throw new Error("Auth Admin did not create the expected TEST user.");
      }

      created.push({ id: data.user.id, email, password, actor });
    }

    const credentialDocument = {
      version: 2,
      project_ref: TEST_PROJECT_REF,
      run_id: runId,
      users: created,
    };

    await writeFile(credentialsFile, JSON.stringify(credentialDocument, null, 2), {
      encoding: "utf8",
      flag: "wx",
      mode: 0o600,
    });
    wroteCredentials = true;
    if (process.platform === 'win32') {
      // The file must inherit ONLY the protected directory's owner ACE.
      checkWindowsAcl(directory);
      // Inherited ACEs are rejected; protect and verify the file explicitly.
      protectWindowsAcl(credentialsFile);
    } else {
      await chmod(credentialsFile, 0o600);
      const directoryMode = (await stat(directory)).mode;
      const fileMode = (await stat(credentialsFile)).mode;
      if ((directoryMode & 0o077) !== 0 || (fileMode & 0o077) !== 0) {
        throw new Error('Temporary credential storage permissions are too broad.');
      }
    }

    return {
      runId,
      credentialsFile,
      users: created.map(({ id, actor }) => ({ id, actor })),
    };
  } catch {
    const allRemoved = await removeCreatedUsers(admin, created);
    if (wroteCredentials) await rm(credentialsFile, { force: true }).catch(() => {});
    throw new Error(
      allRemoved
        ? "TEST Auth bootstrap failed; newly created users were removed."
        : "TEST Auth bootstrap failed; cleanup was attempted. Inspect TEST Auth Users before retrying.",
    );
  }
}

async function main() {
  try {
    const { createClient } = await import("@supabase/supabase-js");
    const options = { createClientFactory: createClient };
    if (process.platform === 'win32') {
      if (!process.env.AUSTA_TEST_CREDENTIAL_ROOT) throw new Error('AUSTA_TEST_CREDENTIAL_ROOT required');
      options.credentialRoot = process.env.AUSTA_TEST_CREDENTIAL_ROOT;
    }
    const result = await bootstrapTestUsers(options);
    console.log(
      `V4.22 TEST actors are ready (created or reused); no application roles were assigned. Private local credential file: ${result.credentialsFile}`,
    );
  } catch (error) {
    const message =
      error instanceof Error &&
      error.message.startsWith("AUSTA_TEST_") ||
      error instanceof Error &&
      error.message.startsWith("TEST service-role key")
        ? error.message
        : "V4.22 TEST Auth bootstrap failed. No credentials, tokens, or keys were logged.";
    console.error(message);
    process.exitCode = 1;
  }
}

const entryUrl = process.argv[1] ? pathToFileURL(path.resolve(process.argv[1])).href : "";
if (import.meta.url === entryUrl) {
  void main();
}
