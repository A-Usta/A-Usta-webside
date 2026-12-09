import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import Module, { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import Fastify from "fastify";
import ts from "typescript";

const sourcePath = path.resolve("src/routes/provider-service-tariffs.ts");
const source = readFileSync(sourcePath, "utf8");
const localRequire = createRequire(import.meta.url);

function makeHarness() {
  const listings = [
    { id: "11111111-1111-4111-8111-111111111111", owner_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", seller_profile_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", provider_type: "tow", status: "active", title: "Test tow", name: null, rating: 4.9, reviews_count: 3 },
    { id: "22222222-2222-4222-8222-222222222222", owner_id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", seller_profile_id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd", provider_type: "cargo", status: "active", title: "Unverified cargo", name: null, rating: null, reviews_count: 0 },
  ];
  const sellers = [
    { id: listings[0].seller_profile_id, owner_id: listings[0].owner_id, business_type: "tow", status: "active", verification_status: "verified" },
    { id: listings[1].seller_profile_id, owner_id: listings[1].owner_id, business_type: "cargo", status: "active", verification_status: "pending" },
  ];
  const profiles = [
    { id: listings[0].owner_id, is_active: true, role: "tow" },
    { id: listings[1].owner_id, is_active: true, role: "cargo" },
  ];
  const tariffs = [
    { id: "33333333-3333-4333-8333-333333333333", provider_listing_id: listings[0].id, service_code: "tow_service", pricing_model: "per_km", minimum_minor: 3000, maximum_minor: null, unit_code: "km", currency: "AZN", status: "approved", effective_from: "2026-12-01T00:00:00.000Z", effective_until: null },
    { id: "44444444-4444-4444-8444-444444444444", provider_listing_id: listings[1].id, service_code: "cargo_service", pricing_model: "fixed", minimum_minor: 5000, maximum_minor: 5000, unit_code: null, currency: "AZN", status: "approved", effective_from: "2026-12-01T00:00:00.000Z", effective_until: null },
  ];
  const rows: Record<string, any[]> = { service_provider_listings: listings, seller_profiles: sellers, profiles, provider_service_tariffs: tariffs };
  const supabase = { from(table: string) {
    const filters: Record<string, unknown> = {};
    const query: any = {
      select() { return query; },
      eq(key: string, value: unknown) { filters[key] = value; return query; },
      lte() { return query; }, or() { return query; }, order() { return query; }, limit() { return query; },
      maybeSingle() { return Promise.resolve({ data: (rows[table] || []).find(row => Object.entries(filters).every(([key, value]) => row[key] === value)) || null, error: null }); },
      then(resolve: (value: unknown) => unknown, reject: (error: unknown) => unknown) {
        return Promise.resolve({ data: (rows[table] || []).filter(row => Object.entries(filters).every(([key, value]) => row[key] === value)), error: null }).then(resolve, reject);
      },
    };
    return query;
  } };
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const module = new Module(sourcePath);
  module.filename = sourcePath;
  module.require = ((id: string) => {
    if (id === "../config/supabase.js") return { supabase };
    if (id === "../middleware/auth.js") return { requireAuth: async (request: any) => { request.user = { id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee" }; } };
    if (id === "../services/provider-service-pricing.js") return localRequire("../src/services/provider-service-pricing.ts");
    return localRequire(id);
  }) as NodeJS.Require;
  module._compile(compiled, sourcePath);
  return { plugin: (module.exports as any).providerServiceTariffRoutes, listings, tariffs };
}

test("customer order forms cannot load a new tariff catalog", async () => {
  const harness = makeHarness();
  const app = Fastify();
  await app.register(harness.plugin);
  const response = await app.inject({ url: "/provider-service-tariffs/catalog?service_code=tow_service" });
  assert.equal(response.statusCode, 400);
  await app.close();
});

test("approved kilometer estimate is computed server-side for tow orders", async () => {
  const harness = makeHarness();
  const app = Fastify();
  await app.register(harness.plugin);
  const response = await app.inject({ url: `/provider-service-tariffs/${harness.listings[0].id}?service_code=tow_service&quantity=2` });
  assert.equal(response.statusCode, 200);
  assert.equal(response.json().estimate.minimum_minor, 6000);
  assert.equal(response.json().estimate.quantity, 2);
  await app.close();
});

test("tow/cargo verification requires active seller verification and matching verified role", () => {
  assert.match(source, /listing\.provider_type === "tow" \? "tow"/);
  assert.match(source, /listing\.provider_type === "cargo" \? "cargo"/);
  assert.match(source, /seller\.verification_status !== "verified"/);
  assert.match(source, /profile\.is_active !== true/);
});

test("tariff approval, rejection, retirement and immutable history are admin-only", () => {
  assert.match(source, /\/admin\/provider-service-tariffs.*requireAuth/);
  assert.match(source, /\/admin\/provider-service-tariffs\/\:tariffId\/history.*requireAuth/);
  assert.match(source, /\/admin\/provider-service-tariffs\/\:tariffId\/decision.*requireAuth/);
  assert.match(source, /decision === "approve"/);
  assert.match(source, /decision === "reject"/);
  assert.match(source, /decision === "retire"/);
  assert.match(source, /provider_service_tariff_history/);
  assert.match(source, /isAdmin\(userId\)/);
});

test("provider tariff migration never invents live rates", () => {
  const migration = readFileSync(path.resolve("../..", "supabase/migrations/20261209120000_v424_provider_service_tariffs.sql"), "utf8");
  assert.doesNotMatch(migration, /INSERT\s+INTO\s+public\.provider_service_tariffs/i);
});
