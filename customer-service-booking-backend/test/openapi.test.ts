import { before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { Router } from 'express';

// env.ts validates these at import time; no database connection is made.
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/test';
process.env.JWT_SECRET ??= 'test-secret-at-least-16-chars';

type Spec = {
  paths: Record<string, Record<string, unknown>>;
  components: Record<string, Record<string, unknown>>;
};

let routes: Record<string, Router>;
let spec: Spec;

before(async () => {
  ({ routes } = await import('../src/app'));
  spec = (await import('../src/openapi')).default as unknown as Spec;
});

interface RouteLayer {
  route?: { path: string; methods: Record<string, boolean> };
}

/** "METHOD /api/path/{param}" for every route registered on the API routers. */
function implementedOperations(): string[] {
  const operations: string[] = [];
  for (const [mount, router] of Object.entries(routes)) {
    for (const layer of router.stack as RouteLayer[]) {
      if (!layer.route) {
        continue;
      }
      const path = `${mount}${layer.route.path === '/' ? '' : layer.route.path}`.replace(
        /:(\w+)/g,
        '{$1}',
      );
      for (const method of Object.keys(layer.route.methods)) {
        operations.push(`${method.toUpperCase()} ${path}`);
      }
    }
  }
  return operations.sort();
}

function documentedApiOperations(): string[] {
  const operations: string[] = [];
  for (const [path, item] of Object.entries(spec.paths)) {
    if (!path.startsWith('/api/')) {
      continue;
    }
    for (const method of Object.keys(item)) {
      operations.push(`${method.toUpperCase()} ${path}`);
    }
  }
  return operations.sort();
}

function collectRefs(node: unknown, refs: Set<string>): Set<string> {
  if (Array.isArray(node)) {
    node.forEach((child) => collectRefs(child, refs));
  } else if (node && typeof node === 'object') {
    for (const [key, value] of Object.entries(node)) {
      if (key === '$ref' && typeof value === 'string') {
        refs.add(value);
      } else {
        collectRefs(value, refs);
      }
    }
  }
  return refs;
}

describe('OpenAPI spec', () => {
  test('documents exactly the routes the API implements', () => {
    assert.deepEqual(documentedApiOperations(), implementedOperations());
  });

  test('every $ref points at a defined component', () => {
    for (const ref of collectRefs(spec, new Set())) {
      const match = ref.match(/^#\/components\/(\w+)\/(\w+)$/);
      assert.ok(match, `Unsupported $ref format: ${ref}`);
      const [, section, name] = match;
      assert.ok(spec.components[section]?.[name], `Undefined $ref: ${ref}`);
    }
  });

  test('every operation has a unique operationId and a success response', () => {
    const ids = new Set<string>();
    for (const [path, item] of Object.entries(spec.paths)) {
      for (const [method, operation] of Object.entries(item)) {
        const { operationId, responses } = operation as {
          operationId?: string;
          responses: Record<string, unknown>;
        };
        assert.ok(operationId, `${method.toUpperCase()} ${path} has no operationId`);
        assert.ok(!ids.has(operationId), `Duplicate operationId ${operationId}`);
        ids.add(operationId);
        assert.ok(
          Object.keys(responses).some((code) => code.startsWith('2')),
          `${method.toUpperCase()} ${path} has no 2xx response`,
        );
      }
    }
  });
});
